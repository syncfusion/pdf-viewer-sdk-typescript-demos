import { loadCultureFiles } from '../common/culture-loader';
import {
    PdfViewer, Toolbar, Magnification, Navigation, LinkAnnotation, BookmarkView,
    ThumbnailView, Print, TextSelection, TextSearch, Annotation, FormFields, FormDesigner, PageOrganizer
} from '@syncfusion/ej2-pdfviewer';
import { PdfDocument, PdfBitmap } from '@syncfusion/ej2-pdf';
import { Dialog } from '@syncfusion/ej2-popups';
import { MultiSelect, CheckBoxSelection, DropDownList } from '@syncfusion/ej2-dropdowns';
import { Button } from '@syncfusion/ej2-buttons';
import { TextBox, NumericTextBox, ColorPicker } from '@syncfusion/ej2-inputs';

/* eslint-disable @typescript-eslint/no-explicit-any */

let primaryToolbarViewer: any;

const defaultSelectedToolbarItems: string[] = [
    'OpenOption', 'PageNavigationTool', 'MagnificationTool',
    'AnnotationEditTool', 'SearchOption', 'PrintOption', 'DownloadOption'
];

const apiLabels: { [key: string]: string } = {
    lockPdf: 'Lock Annotation',
    flattenPdf: 'Flatten PDF',
    addWatermark: 'Add Watermark'
};

let customToolItems: any[] = [];
let customButtonMappings: { [id: string]: string } = {};

const availableIcons: string[] = [
    'e-export-pdf', 'e-header', 'e-protect-sheet', 'e-paste-text-only',
    'e-show-hide-panel', 'e-filter-clear', 'e-edit', 'e-comment-show',
    'e-print-layout', 'e-link-remove', 'e-break-page', 'e-bookmark',
    'e-password', 'e-timeline-today', 'e-text-alternative', 'e-more-vertical-1'
];

// Pending state
let pendingButton: any = null;
let pendingApi: string = '';
let pendingItemType: string = '';
let selectedIcon: string = 'e-edit';

// EJ2 component instances for text dialog
let textTextBox: TextBox;
let textNumeric: NumericTextBox;
let textFontColorPicker: ColorPicker;
let textBgColorPicker: ColorPicker;
let textBorderColorPicker: ColorPicker;

// Modal dialog instances
let textDialogObj: Dialog;
let iconDialogObj: Dialog;

// EJ2 toolbar items MultiSelect + dropdowns
let toolbarItemsMultiSelect: MultiSelect;
let customItemTypeDropdown: DropDownList;
let apiActionDropdown: DropDownList;

const toolbarItemOptions = [
    { id: 'OpenOption', text: 'Open' },
    { id: 'PageNavigationTool', text: 'Previous Page / Next Page / Page Number' },
    { id: 'MagnificationTool', text: 'Zoom In / Zoom Out' },
    { id: 'AnnotationEditTool', text: 'Edit Annotation' },
    { id: 'SearchOption', text: 'Text Search' },
    { id: 'PrintOption', text: 'Print' },
    { id: 'DownloadOption', text: 'Download' }
];

const itemTypeOptions = [
    { value: 'text', text: 'Add Text Button' },
    { value: 'icon', text: 'Select Icon Button' }
];

const apiActionOptions = [
    { value: 'lockPdf', text: 'Lock Annotation' },
    { value: 'flattenPdf', text: 'Flatten PDF' },
    { value: 'addWatermark', text: 'Add Watermark' }
];

// ============================================================================
// API Implementations
// ============================================================================

function lockPdf(): void {
    const viewer = primaryToolbarViewer;
    if (!viewer) { return; }
    
    viewer.annotationSettings = {
        isLock: true,
        allowedInteractions: ['None']
    };
    
    const annotations = viewer.annotationCollection;
    if (annotations && typeof annotations.forEach === 'function') {
        annotations.forEach((annotation: any) => {
            annotation.annotationSettings = { isLock: true };
            if (viewer.annotation && typeof viewer.annotation.editAnnotation === 'function') {
                viewer.annotation.editAnnotation(annotation);
            }
        });
    }
    
    if (viewer.formFieldCollections && typeof viewer.formFieldCollections.forEach === 'function') {
        viewer.formFieldCollections.forEach((field: any) => {
            if (viewer.formDesignerModule && typeof viewer.formDesignerModule.updateFormField === 'function') {
                viewer.formDesignerModule.updateFormField(field, { isReadOnly: true });
            }
        });
    }
    
    viewer.isFormDesignerToolbarVisible = false;
    if (viewer.toolbarModule && typeof viewer.toolbarModule.showAnnotationToolbar === 'function') {
        viewer.toolbarModule.showAnnotationToolbar(false);
    }
}

function flattenPdf(): void {
    const viewer = primaryToolbarViewer;
    if (!viewer || typeof viewer.saveAsBlob !== 'function') { return; }
    
    viewer.saveAsBlob().then((value: Blob) => {
        const reader = new FileReader();
        reader.readAsDataURL(value);
        reader.onload = () => {
            const base64data = reader.result as string;
            const document = new PdfDocument(base64data.split(',')[1] as any);
            (document as any).flatten = true;
            const flattened = document.save();
            document.destroy();
            viewer.load(flattened);
        };
    });
}

function addWatermark(): void {
    const viewer = primaryToolbarViewer;
    if (!viewer || typeof viewer.saveAsBlob !== 'function') { return; }
    
    viewer.saveAsBlob().then((value: Blob) => {
        const reader = new FileReader();
        reader.readAsDataURL(value);
        reader.onload = () => {
            try {
                const base64data = reader.result as string;
                const loadedDocument = new PdfDocument(base64data.split(',')[1] as any);
                const watermarkLabel = (viewer && viewer.fileName)
                    ? viewer.fileName.replace(/\.pdf$/i, '')
                    : 'CONFIDENTIAL';

                const firstPage: any = loadedDocument.getPage(0);
                if (!firstPage || !firstPage.size) {
                    loadedDocument.destroy();
                    return;
                }
                
                const imageDataUrl = createTileImageDataUrl(watermarkLabel, {
                    width: firstPage.size.width,
                    height: firstPage.size.height
                });
                
                const base64Image = imageDataUrl.split(',')[1];
                if (!base64Image) {
                    loadedDocument.destroy();
                    return;
                }
                
                const bitmap = new PdfBitmap(base64Image);
                for (let i = 0; i < loadedDocument.pageCount; i++) {
                    const page: any = loadedDocument.getPage(i);
                    const pageGraphics: any = page.graphics;
                    if (pageGraphics && typeof pageGraphics.setTransparency === 'function') {
                        const state = pageGraphics.save();
                        pageGraphics.setTransparency(0.3);
                        pageGraphics.drawImage(bitmap, {
                            x: 0, y: 0,
                            width: page.size.width, height: page.size.height
                        });
                        pageGraphics.restore(state);
                    }
                }
                
                const watermarked = loadedDocument.save();
                loadedDocument.destroy();
                viewer.load(watermarked);
            } catch (err) {
                // Fail silently if watermark API issues occur
            }
        };
    });
}

const apiMap: { [key: string]: () => void } = {
    lockPdf,
    flattenPdf,
    addWatermark
};

function createTileImageDataUrl(label: string, pageSize: { width: number; height: number }): string {
    const canvas: HTMLCanvasElement = document.createElement('canvas');
    canvas.width = pageSize.width;
    canvas.height = pageSize.height;
    const ctx: CanvasRenderingContext2D | null = canvas.getContext('2d');
    if (!ctx) {
        return canvas.toDataURL();
    }
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const text: string = label || 'CONFIDENTIAL';
    const fontSize: number = Math.min(canvas.width, canvas.height) * 0.06;
    ctx.font = 'bold ' + fontSize + 'px Arial';
    ctx.fillStyle = 'rgba(255, 0, 0, 1)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = 0.3;
    
    const textWidth: number = ctx.measureText(text).width;
    const textHeight: number = fontSize;
    const padding: number = Math.min(canvas.width, canvas.height) * 0.1;
    const spacingX: number = textWidth + padding;
    const spacingY: number = textHeight + padding;
    
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(-Math.PI / 4);
    ctx.translate(-canvas.width / 2, -canvas.height / 2);
    
    for (let y = -canvas.height; y < canvas.height * 2; y += spacingY) {
        for (let x = -canvas.width; x < canvas.width * 2; x += spacingX) {
            ctx.fillText(text, x, y);
        }
    }
    return canvas.toDataURL();
}

// ============================================================================
// Utility Functions
// ============================================================================

function showNotification(message: string): void {
    if (primaryToolbarViewer && typeof primaryToolbarViewer.showNotificationPopup === 'function') {
        primaryToolbarViewer.showNotificationPopup(message);
    } else {
        alert(message);
    }
}

function generateUniqueId(prefix: string): string {
    return `${prefix}_${customToolItems.length + 1}_${Date.now()}`;
}

function injectStyleTag(css: string): void {
    const styleTag = document.createElement('style');
    styleTag.innerHTML = css;
    document.head.appendChild(styleTag);
}

function getSelectedToolbarItems(): string[] {
    if (toolbarItemsMultiSelect && Array.isArray(toolbarItemsMultiSelect.value)) {
        return (toolbarItemsMultiSelect.value as any).slice();
    }
    return defaultSelectedToolbarItems.slice();
}

function updateToolbar(): void {
    if (!primaryToolbarViewer) { return; }
    const selectedBuiltInItems = getSelectedToolbarItems();
    primaryToolbarViewer.toolbarSettings = {
        showTooltip: true,
        toolbarItems: customToolItems.concat(selectedBuiltInItems) as any
    };
    try { primaryToolbarViewer.dataBind(); } catch (e) { /* no-op */ }
    
    try {
        if (typeof primaryToolbarViewer.refreshToolbar === 'function') {
            primaryToolbarViewer.refreshToolbar();
        } else if (primaryToolbarViewer.toolbarModule && typeof primaryToolbarViewer.toolbarModule.refreshToolbar === 'function') {
            primaryToolbarViewer.toolbarModule.refreshToolbar();
        } else if (primaryToolbarViewer.toolbar && typeof primaryToolbarViewer.toolbar.refresh === 'function') {
            primaryToolbarViewer.toolbar.refresh();
        }
    } catch (e) { /* no-op */ }
}

function executeMappedApi(args: any): void {
    if (!args || !args.item || !args.item.id) { return; }
    const mapped: string | undefined = customButtonMappings[args.item.id];
    if (mapped && typeof apiMap[mapped] === 'function') {
        try {
            apiMap[mapped]();
        } catch (err) {
            // Silently fail to prevent unmapped items from breaking the viewer
        }
    }
}

function resetDropDownCtl(ctl: any, selector: string): void {
    if (!ctl) { return; }
    try {
        if ('value' in ctl) { ctl.value = null; }
        ctl.index = null;
        if (typeof ctl.dataBind === 'function') { ctl.dataBind(); }
        if (typeof ctl.refresh === 'function') {
            try { ctl.refresh(); } catch (e) { /* no-op */ }
        }
    } catch (e) { /* no-op */ }
    
    const native = document.querySelector(selector) as HTMLInputElement | null;
    if (native) {
        try { native.value = ''; } catch (e) { /* no-op */ }
        const wrap = native.parentNode;
        if (wrap) {
            const visible = wrap.querySelector('input.e-dropdownlist, input.e-multiselect') as HTMLInputElement | null;
            if (visible && visible !== native) { try { visible.value = ''; } catch (e) { /* no-op */ } }
        }
    }
}

// ============================================================================
// EJ2 Component Builders
// ============================================================================

function buildToolbarItemsMultiSelect(): void {
    MultiSelect.Inject(CheckBoxSelection);
    toolbarItemsMultiSelect = new MultiSelect({
        dataSource: toolbarItemOptions,
        fields: { text: 'text', value: 'id' },
        value: defaultSelectedToolbarItems.slice() as any,
        mode: 'CheckBox',
        showSelectAll: true,
        selectAllText: 'Select All',
        unSelectAllText: 'Select All',
        showDropDownIcon: true,
        placeholder: 'Select toolbar items'
    });
    toolbarItemsMultiSelect.appendTo('#toolbarItemsMultiSelect');
}

function buildCustomItemTypeDropdown(): void {
    customItemTypeDropdown = new DropDownList({
        dataSource: itemTypeOptions,
        fields: { text: 'text', value: 'value' },
        placeholder: '-- Select Item Type --',
        change: handleCustomItemTypeChange,
        index: null,
        value: null
    });
    customItemTypeDropdown.appendTo('#customItemType');
}

function handleCustomItemTypeChange(args: any): void {
    const value = (args && args.value !== undefined && args.value !== null) ? String(args.value) : '';
    const textSection = document.getElementById('textSection');
    const iconSection = document.getElementById('iconSection');
    
    if (textSection) { textSection.style.display = (value === 'text') ? '' : 'none'; }
    if (iconSection) { iconSection.style.display = (value === 'icon') ? '' : 'none'; }
    
    if (value !== pendingItemType) {
        pendingButton = null;
        pendingItemType = value;
        updateTextSummary();
        updateIconSummary();
    }
    updateCreateTriggerVisibility();
}

function buildApiActionDropdown(): void {
    apiActionDropdown = new DropDownList({
        dataSource: apiActionOptions,
        fields: { text: 'text', value: 'value' },
        placeholder: '-- Select API Action --',
        change: handleApiActionChange,
        index: null,
        value: null
    });
    apiActionDropdown.appendTo('#apiDropdown');
}

function handleApiActionChange(args: any): void {
    pendingApi = (args && args.value) ? String(args.value) : '';
}

function buildActionButtons(): void {
    // Customize button
    new Button({ content: 'Customize', isPrimary: true }).appendTo('#customizeToolbar');
    const customizeEl = document.getElementById('customizeToolbar');
    if (customizeEl && !(customizeEl as any).__ptcCustomizeWired) {
        (customizeEl as any).__ptcCustomizeWired = true;
        customizeEl.addEventListener('click', (e) => {
            if (e && e.stopPropagation) { e.stopPropagation(); }
            try { updateToolbar(); } catch (err) { /* no-op */ }
        });
    }

    // Clear button
    new Button({ content: 'Clear', isPrimary: true }).appendTo('#clearFormButton');
    const clearFormEl = document.getElementById('clearFormButton');
    if (clearFormEl && !(clearFormEl as any).__ptcClearWired) {
        (clearFormEl as any).__ptcClearWired = true;
        clearFormEl.addEventListener('click', (e) => {
            if (e && e.stopPropagation) { e.stopPropagation(); }
            try { clearForm(); } catch (err) { /* no-op */ }
        });
    }

    // Add Item button
    new Button({ content: 'ADD Item', isPrimary: true }).appendTo('#addToolbarButton');
    const addToolbarEl = document.getElementById('addToolbarButton');
    if (addToolbarEl && !(addToolbarEl as any).__ptcAddWired) {
        (addToolbarEl as any).__ptcAddWired = true;
        addToolbarEl.addEventListener('click', (e) => {
            if (e && e.stopPropagation) { e.stopPropagation(); }
            try { addToolbarButton(); } catch (err) { /* no-op */ }
        });
    }

    // Create Text Button
    new Button({ content: 'Create Text Button', isPrimary: true }).appendTo('#createTextButtonBtn');
    const createTextEl = document.getElementById('createTextButtonBtn');
    if (createTextEl && !(createTextEl as any).__ptcCreateTextWired) {
        (createTextEl as any).__ptcCreateTextWired = true;
        createTextEl.addEventListener('click', (e) => {
            if (e && e.stopPropagation) { e.stopPropagation(); }
            try { openTextModal(); } catch (err) { /* no-op */ }
        });
    }

    // Create Icon Button
    new Button({ content: 'Create Icon Button', isPrimary: true }).appendTo('#createIconButtonBtn');
    const createIconEl = document.getElementById('createIconButtonBtn');
    if (createIconEl && !(createIconEl as any).__ptcCreateIconWired) {
        (createIconEl as any).__ptcCreateIconWired = true;
        createIconEl.addEventListener('click', (e) => {
            if (e && e.stopPropagation) { e.stopPropagation(); }
            try { openIconModal(); } catch (err) { /* no-op */ }
        });
    }
}

function updateCreateTriggerVisibility(): void {
    const textTrigger = document.getElementById('createTextButtonBtn');
    const iconTrigger = document.getElementById('createIconButtonBtn');
    if (!textTrigger || !iconTrigger) { return; }
    
    const activeType = pendingItemType || '';
    const textDone = pendingButton && pendingButton.type === 'text';
    const iconDone = pendingButton && pendingButton.type === 'icon';

    textTrigger.classList.toggle('ptc-trigger-hidden', activeType !== 'text' || textDone);
    iconTrigger.classList.toggle('ptc-trigger-hidden', activeType !== 'icon' || iconDone);
}

// ============================================================================
// Form Actions
// ============================================================================

function addToolbarButton(): void {
    // Guard against double-invocation
    if ((addToolbarButton as any).__ptcBusy) { return; }
    (addToolbarButton as any).__ptcBusy = true;
    const release = () => { (addToolbarButton as any).__ptcBusy = false; };
    if (typeof window !== 'undefined' && window.requestAnimationFrame) {
        window.requestAnimationFrame(release);
    } else {
        setTimeout(release, 50);
    }

    const type = (customItemTypeDropdown && customItemTypeDropdown.value) ?
        String(customItemTypeDropdown.value) : '';
    const apiDropdownValue = pendingApi;

    let workingButton = pendingButton;
    if (type === 'icon') {
        if (!workingButton || workingButton.type !== 'icon') {
            workingButton = { type: 'icon', icon: selectedIcon };
        } else {
            workingButton.icon = selectedIcon;
        }
        pendingButton = workingButton;
    }

    const noButton = !workingButton;
    const noApi = !apiDropdownValue;

    if (noButton && noApi) {
        showNotification('Please complete the following:\n\n• Create or Select a Button\n• Select an API Action');
        return;
    }
    if (noButton) {
        showNotification('Please create a button before adding.');
        return;
    }
    if (type === 'icon' && (!workingButton || !workingButton.icon)) {
        showNotification('Please select an icon.');
        return;
    }
    if (type === 'text' && (!workingButton || !workingButton.text)) {
        showNotification('Please create a text button.');
        return;
    }
    if (noApi) {
        showNotification('Please select an API Action.');
        return;
    }

    const button = workingButton;
    const apiLabel = apiLabels[apiDropdownValue] || '';
    const newMappings: { [key: string]: string } = { ...customButtonMappings };
    let newItem: any;

    if (button.type === 'text') {
        const styles = button.styles || {};
        const uniqueId = generateUniqueId('customButton');
        newItem = {
            id: uniqueId,
            type: 'text',
            text: button.text,
            tooltipText: apiLabel,
            cssClass: uniqueId,
            align: 'right'
        };
        const css = `.${uniqueId}{` +
            `background:${styles.backgroundColor || '#0d6efd'};` +
            `color:${styles.fontColor || '#ffffff'};` +
            `font-size:${styles.fontSize || 14}px;` +
            `border:1px solid ${styles.borderColor || '#000000'};` +
            `}`;
        injectStyleTag(css);
    } else {
        const uniqueId = generateUniqueId('iconButton');
        const iconClass = button.icon || '';
        const prefixIcon = iconClass.indexOf('e-icons ') === 0 ? iconClass : `e-icons ${iconClass}`;
        newItem = {
            id: uniqueId,
            prefixIcon,
            tooltipText: apiLabel,
            align: 'right'
        };
    }

    customToolItems.push(newItem);
    newMappings[newItem.id] = apiDropdownValue;
    customButtonMappings = newMappings;

    pendingButton = null;
    pendingApi = '';
    pendingItemType = '';
    
    resetDropDownCtl(apiActionDropdown, '#apiDropdown');
    resetDropDownCtl(customItemTypeDropdown, '#customItemType');
    
    const textSection = document.getElementById('textSection');
    const iconSection = document.getElementById('iconSection');
    if (textSection) { textSection.style.display = 'none'; }
    if (iconSection) { iconSection.style.display = 'none'; }
    
    updateTextSummary();
    updateIconSummary();
    updateCreateTriggerVisibility();
    updateToolbar();
    showNotification('Custom toolbar button added successfully.');
}

function clearForm(): void {
    pendingButton = null;
    pendingApi = '';
    pendingItemType = '';

    resetDropDownCtl(apiActionDropdown, '#apiDropdown');
    resetDropDownCtl(customItemTypeDropdown, '#customItemType');

    const textSection = document.getElementById('textSection');
    const iconSection = document.getElementById('iconSection');
    if (textSection) { textSection.style.display = 'none'; }
    if (iconSection) { iconSection.style.display = 'none'; }
    
    updateTextSummary();
    updateIconSummary();

    selectedIcon = 'e-edit';

    if (textTextBox) { try { textTextBox.value = ''; } catch (e) { /* no-op */ } }
    if (textNumeric) { try { textNumeric.value = 14; } catch (e) { /* no-op */ } }
    if (textFontColorPicker) { try { textFontColorPicker.value = '#ffffff'; } catch (e) { /* no-op */ } }
    if (textBgColorPicker) { try { textBgColorPicker.value = '#0d6efd'; } catch (e) { /* no-op */ } }
    if (textBorderColorPicker) { try { textBorderColorPicker.value = '#000000'; } catch (e) { /* no-op */ } }
    
    ['#textColorInput', '#bgColorInput', '#borderColorInput'].forEach((sel) => {
        const n = document.querySelector(sel) as HTMLInputElement | null;
        if (n && 'value' in n) {
            n.value = sel === '#textColorInput' ? '#ffffff'
                : sel === '#bgColorInput' ? '#0d6efd'
                : '#000000';
        }
    });
    
    updateColorHex('#textColorInput', '#textColorHex');
    updateColorHex('#bgColorInput', '#bgColorHex');
    updateColorHex('#borderColorInput', '#borderColorHex');
    clearPopupError();
    updateTextPreview();

    const iconErr = document.getElementById('iconModalError');
    if (iconErr) {
        iconErr.textContent = '';
        iconErr.style.display = 'none';
    }
    populateDialogIconGrid();

    if (textDialogObj && typeof textDialogObj.hide === 'function') {
        try {
            if ((textDialogObj as any).visible && typeof (textDialogObj as any).visible === 'function' && (textDialogObj as any).visible()) {
                textDialogObj.hide();
            }
        } catch (e) { /* no-op */ }
    }
    if (iconDialogObj && typeof iconDialogObj.hide === 'function') {
        try {
            if ((iconDialogObj as any).visible && typeof (iconDialogObj as any).visible === 'function' && (iconDialogObj as any).visible()) {
                iconDialogObj.hide();
            }
        } catch (e) { /* no-op */ }
    }

    updateCreateTriggerVisibility();
}

// ============================================================================
// Text Dialog
// ============================================================================

function buildTextDialog(): void {
    const body = document.createElement('div');
    body.className = 'ptc-modal-body';
    body.innerHTML = '' +
        '<div id="textModalError" class="modal-error-message" style="display:none;"></div>' +
        '<div class="ptc-modal-preview">' +
            '<button id="textPreviewBtn" type="button" class="ptc-preview-btn"' +
                ' style="padding:10px 22px; font-weight:600; cursor:default;' +
                    ' font-size:14px; color:#ffffff; background-color:#0d6efd;' +
                    ' border:2px solid #000000; border-radius:4px;">' +
                'Button' +
            '</button>' +
        '</div>' +
        '<div class="ptc-row two-col">' +
            '<div class="ptc-col">' +
                '<label class="dropdown-label" for="buttonNameInput">' +
                    'Button Name <span style="color:#dc2626;">*</span>' +
                '</label>' +
                '<input id="buttonNameInput" type="text" />' +
            '</div>' +
            '<div class="ptc-col">' +
                '<label class="dropdown-label" for="fontSizeInput">Font Size</label>' +
                '<input id="fontSizeInput" type="text" />' +
            '</div>' +
        '</div>' +
        '<div class="ptc-properties-header">Properties</div>' +
        '<div class="ptc-row three-col">' +
            '<div class="ptc-col">' +
                '<div class="ptc-color-cell">' +
                    '<label class="dropdown-label" for="textColorInput">Text Color</label>' +
                    '<input id="textColorInput" type="color" value="#ffffff" />' +
                    '<span id="textColorHex" class="ptc-color-hex">#FFFFFF</span>' +
                '</div>' +
            '</div>' +
            '<div class="ptc-col">' +
                '<div class="ptc-color-cell">' +
                    '<label class="dropdown-label" for="bgColorInput">Background Color</label>' +
                    '<input id="bgColorInput" type="color" value="#0d6efd" />' +
                    '<span id="bgColorHex" class="ptc-color-hex">#0D6EFD</span>' +
                '</div>' +
            '</div>' +
            '<div class="ptc-col">' +
                '<div class="ptc-color-cell">' +
                    '<label class="dropdown-label" for="borderColorInput">Border Color</label>' +
                    '<input id="borderColorInput" type="color" value="#000000" />' +
                    '<span id="borderColorHex" class="ptc-color-hex">#000000</span>' +
                '</div>' +
            '</div>' +
        '</div>';

    textDialogObj = new Dialog({
        header: 'Create Text Button',
        showCloseIcon: true,
        isModal: true,
        width: '440px',
        cssClass: 'ptc-text-dialog',
        closeOnEscape: true,
        visible: false,
        animationSettings: { effect: 'Fade', duration: 200, delay: 0 },
        content: body,
        buttons: [
            {
                click: () => { createPendingTextButton(); },
                buttonModel: { content: 'Create', isPrimary: true, cssClass: 'e-primary' }
            },
            {
                click: () => { textDialogObj.hide(); },
                buttonModel: { content: 'Cancel', cssClass: 'e-flat' }
            }
        ]
    });
    textDialogObj.appendTo('#textButtonModal');

    // Wire EJ2 controls after dialog is in DOM
    textTextBox = new TextBox({ placeholder: 'eg: Export' });
    textTextBox.appendTo('#buttonNameInput');

    textNumeric = new NumericTextBox({
        value: 14,
        min: 8,
        max: 32,
        format: 'n0',
        change: () => { updateTextPreview(); }
    });
    textNumeric.appendTo('#fontSizeInput');

    textFontColorPicker = new ColorPicker({
        value: '#ffffff',
        mode: 'Palette',
        change: () => {
            updateColorHex('#textColorInput', '#textColorHex');
            updateTextPreview();
        }
    });
    textFontColorPicker.appendTo('#textColorInput');

    textBgColorPicker = new ColorPicker({
        value: '#0d6efd',
        mode: 'Palette',
        change: () => {
            updateColorHex('#bgColorInput', '#bgColorHex');
            updateTextPreview();
        }
    });
    textBgColorPicker.appendTo('#bgColorInput');

    textBorderColorPicker = new ColorPicker({
        value: '#000000',
        mode: 'Palette',
        change: () => {
            updateColorHex('#borderColorInput', '#borderColorHex');
            updateTextPreview();
        }
    });
    textBorderColorPicker.appendTo('#borderColorInput');

    // Sync native color input changes
    ['#textColorInput', '#bgColorInput', '#borderColorInput'].forEach((selector) => {
        const native = document.querySelector(selector) as HTMLInputElement | null;
        if (native) {
            native.addEventListener('input', () => {
                if (selector === '#textColorInput') { updateColorHex('#textColorInput', '#textColorHex'); }
                if (selector === '#bgColorInput') { updateColorHex('#bgColorInput', '#bgColorHex'); }
                if (selector === '#borderColorInput') { updateColorHex('#borderColorInput', '#borderColorHex'); }
                updateTextPreview();
            });
        }
    });

    const nameInput = document.getElementById('buttonNameInput');
    if (nameInput) {
        nameInput.addEventListener('input', () => {
            updateTextPreview();
            clearPopupError();
        });
    }
}

function openTextModal(): void {
    if (textTextBox) { textTextBox.value = ''; }
    if (textNumeric) { textNumeric.value = 14; }
    if (textFontColorPicker) { textFontColorPicker.value = '#ffffff'; }
    if (textBgColorPicker) { textBgColorPicker.value = '#0d6efd'; }
    if (textBorderColorPicker) { textBorderColorPicker.value = '#000000'; }
    
    updateColorHex('#textColorInput', '#textColorHex');
    updateColorHex('#bgColorInput', '#bgColorHex');
    updateColorHex('#borderColorInput', '#borderColorHex');
    clearPopupError();
    updateTextPreview();
    
    if (textDialogObj) { textDialogObj.show(); }
}

function updateTextPreview(): void {
    const preview = document.getElementById('textPreviewBtn') as HTMLButtonElement | null;
    if (!preview) { return; }
    
    const labelInput = document.getElementById('buttonNameInput') as HTMLInputElement | null;
    const fontSizeInput = document.getElementById('fontSizeInput') as HTMLInputElement | null;
    const fontColorInput = document.getElementById('textColorInput') as HTMLInputElement | null;
    const bgColorInput = document.getElementById('bgColorInput') as HTMLInputElement | null;

    const label = labelInput?.value || 'Button';
    const fontSize = fontSizeInput?.value || '14';
    const fontColor = fontColorInput?.value || '#ffffff';
    const bgColor = bgColorInput?.value || '#0d6efd';

    preview.textContent = label || 'Button';
    preview.style.fontSize = fontSize + 'px';
    preview.style.color = fontColor;
    preview.style.backgroundColor = bgColor;
    preview.style.borderRadius = '4px';
}

function readColorValue(selector: string, picker: any, fallback: string): string {
    const native = document.querySelector(selector) as HTMLInputElement | null;
    if (native && native.value) {
        return native.value;
    }
    if (picker && picker.value) {
        return picker.value;
    }
    return fallback;
}

function updateColorHex(inputSelector: string, hexSelector: string): void {
    const input = document.querySelector(inputSelector) as HTMLInputElement | null;
    const hex = document.querySelector(hexSelector) as HTMLElement | null;
    if (input && hex) {
        hex.textContent = (input.value || '').toUpperCase();
    }
}

function showPopupError(message: string): void {
    const err = document.getElementById('textModalError');
    if (!err) { return; }
    err.textContent = '⚠️ ' + message;
    err.style.display = 'block';
}

function clearPopupError(): void {
    const err = document.getElementById('textModalError');
    if (!err) { return; }
    err.textContent = '';
    err.style.display = 'none';
}

function createPendingTextButton(): void {
    const liveInput = document.getElementById('buttonNameInput') as HTMLInputElement | null;
    const liveLabel = ((liveInput && liveInput.value) || (textTextBox ? textTextBox.value : '') || '').trim();
    
    if (!liveLabel) {
        showPopupError('Please enter Button Name.');
        return;
    }
    
    let fontSize = 14;
    if (textNumeric && textNumeric.value !== undefined && textNumeric.value !== null) {
        fontSize = Math.max(8, Number(textNumeric.value) || 14);
    }
    
    const fontColor = readColorValue('#textColorInput', textFontColorPicker, '#ffffff');
    const bgColor = readColorValue('#bgColorInput', textBgColorPicker, '#0d6efd');
    const borderColor = readColorValue('#borderColorInput', textBorderColorPicker, '#000000');

    pendingButton = {
        type: 'text',
        text: liveLabel,
        styles: {
            fontSize: fontSize,
            fontColor: fontColor,
            backgroundColor: bgColor,
            borderColor: borderColor
        }
    };
    
    updateTextSummary();
    if (textDialogObj) { textDialogObj.hide(); }
}

function updateTextSummary(): void {
    const wrap = document.getElementById('textSelectedSummary');
    const name = document.getElementById('textSelectedName') as HTMLElement | null;
    
    if (pendingButton && pendingButton.type === 'text' && name) {
        name.textContent = pendingButton.text;
        const styles = pendingButton.styles || {};
        name.style.fontSize = `${styles.fontSize || 14}px`;
        name.style.color = styles.fontColor || '#0d6efd';
        name.style.backgroundColor = styles.backgroundColor || '#ffffff';
        name.style.border = `1px solid ${styles.borderColor || '#c8d3e0'}`;
        name.style.padding = '6px 12px';
        name.style.borderRadius = '4px';
        if (wrap) { wrap.style.display = ''; }
    } else {
        if (name) { name.removeAttribute('style'); }
        if (wrap) { wrap.style.display = 'none'; }
        if (name) { name.textContent = ''; }
    }
    updateCreateTriggerVisibility();
}

// ============================================================================
// Icon Dialog
// ============================================================================

function buildIconDialog(): void {
    const body = document.createElement('div');
    body.className = 'ptc-modal-body';
    body.innerHTML = '' +
        '<div id="iconModalError" class="modal-error-message" style="display:none;"></div>' +
        '<div class="ptc-modal-preview ptc-icon-preview">' +
            `<span id="iconPreviewGlyph" class="e-icons ${selectedIcon}"></span>` +
        '</div>' +
        '<div class="ptc-icon-section-label">Select Icon</div>' +
        '<div class="ptc-icon-grid-wrap">' +
            '<div id="iconDialogGrid" class="ptc-icon-grid"></div>' +
        '</div>';

    iconDialogObj = new Dialog({
        header: 'Create Icon Button',
        showCloseIcon: true,
        isModal: true,
        width: '440px',
        cssClass: 'ptc-text-dialog ptc-icon-dialog',
        closeOnEscape: true,
        visible: false,
        animationSettings: { effect: 'Fade', duration: 200, delay: 0 },
        content: body,
        buttons: [
            {
                click: () => { createPendingIconButton(); },
                buttonModel: { content: 'Create', isPrimary: true, cssClass: 'e-primary' }
            },
            {
                click: () => { iconDialogObj.hide(); },
                buttonModel: { content: 'Cancel', cssClass: 'e-flat' }
            }
        ]
    });
    iconDialogObj.appendTo('#iconButtonModal');
    populateDialogIconGrid();
}

function populateDialogIconGrid(): void {
    const grid = document.getElementById('iconDialogGrid');
    if (!grid) { return; }
    
    grid.innerHTML = '';
    
    if (!(grid as any).__ptcIconGridWired) {
        (grid as any).__ptcIconGridWired = true;
        grid.addEventListener('click', (e) => {
            let tile = e.target as HTMLElement;
            while (tile && tile !== grid && !tile.hasAttribute('data-icon')) {
                tile = tile.parentNode as HTMLElement;
            }
            if (tile && tile !== grid && tile.hasAttribute('data-icon')) {
                handleIconSelection(tile.getAttribute('data-icon') || '');
            }
        });
    }
    
    for (let i = 0; i < availableIcons.length; i++) {
        const iconClass = availableIcons[i];
        const tile = document.createElement('div');
        tile.className = `ptc-icon-grid-item${iconClass === selectedIcon ? ' selected' : ''}`;
        tile.setAttribute('data-icon', iconClass);
        tile.title = iconClass;
        tile.innerHTML = `<span class="e-icons ${iconClass}" style="pointer-events:none;"></span>`;
        grid.appendChild(tile);
    }
    refreshIconDialogPreview();
}

function openIconModal(): void {
    const err = document.getElementById('iconModalError');
    if (err) { err.style.display = 'none'; }
    populateDialogIconGrid();
    if (iconDialogObj) { iconDialogObj.show(); }
}

function handleIconSelection(iconClass: string): void {
    selectedIcon = iconClass;
    populateDialogIconGrid();
}

function refreshIconDialogPreview(): void {
    const preview = document.getElementById('iconPreviewGlyph');
    if (preview) {
        preview.className = `e-icons ${selectedIcon}`;
    }
}

function createPendingIconButton(): void {
    if (!selectedIcon) {
        const err = document.getElementById('iconModalError');
        if (err) {
            err.textContent = '⚠️ Please select an icon.';
            err.style.display = 'block';
        }
        return;
    }
    
    pendingButton = { type: 'icon', icon: selectedIcon };
    updateIconSummary();
    if (iconDialogObj) { iconDialogObj.hide(); }
}

function updateIconSummary(): void {
    const wrap = document.getElementById('iconSelectedSummary');
    const display = document.getElementById('selectedIconDisplay');
    
    if (pendingButton && pendingButton.type === 'icon' && pendingButton.icon) {
        if (display) {
            display.innerHTML = `<span class="e-icons ${pendingButton.icon}"></span>`;
        }
        if (wrap) { wrap.style.display = ''; }
    } else {
        if (wrap) { wrap.style.display = 'none'; }
        if (display) { display.innerHTML = ''; }
    }
    updateCreateTriggerVisibility();
}

// ============================================================================
// File Upload
// ============================================================================

function onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) { return; }

    const uploadedFile: File = input.files[0];
    const reader = new FileReader();
    reader.readAsDataURL(uploadedFile);
    reader.onload = (e: ProgressEvent<FileReader>) => {
        const result = e.target?.result as string;
        primaryToolbarViewer.load(result, null);
        primaryToolbarViewer.downloadFileName = uploadedFile.name;
    };
}

// ============================================================================
// Initialization
// ============================================================================

function initializeSample(): void {
    buildToolbarItemsMultiSelect();
    buildCustomItemTypeDropdown();
    buildApiActionDropdown();
    buildActionButtons();
    buildTextDialog();
    buildIconDialog();
    
    document.getElementById('fileUpload')?.addEventListener('change', onFileChange, false);
}

function initializePdfViewer(): void {
    PdfViewer.Inject(
        Toolbar,
        Magnification,
        Navigation,
        TextSearch,
        Print,
        Annotation,
        TextSelection,
        LinkAnnotation,
        BookmarkView,
        ThumbnailView,
        FormFields,
        FormDesigner,
		PageOrganizer
    );

    primaryToolbarViewer = new PdfViewer({
        documentPath: 'https://cdn.syncfusion.com/content/pdf/pdf-succinctly.pdf',
        resourceUrl: 'https://cdn.syncfusion.com/ej2/27.2.2/dist/ej2-pdfviewer-lib',
        showNotificationDialog: false,
		enablePageOrganizer: true,
        toolbarSettings: {
            showTooltip: true,
            toolbarItems: defaultSelectedToolbarItems.slice() as any
        }
    });

    primaryToolbarViewer.toolbarClick = (args: any): void => {
        executeMappedApi(args);
    };

    primaryToolbarViewer.appendTo('#pdfViewer');
    initializeSample();
}

// ============================================================================
// Public API & Export
// ============================================================================

(window as any).refreshPrimaryToolbarSample = (): void => {
    customToolItems = [];
    customButtonMappings = {};
    pendingButton = null;
    pendingApi = '';
    pendingItemType = '';
    updateTextSummary();
    updateIconSummary();
    updateToolbar();
};

(window as any).default = (): void => {
    loadCultureFiles();
    initializePdfViewer();
};
