/// <reference path='./sampleList.ts' />
/**
 * default script manupulation for sample browser
 */

import { Popup, Tooltip } from '@syncfusion/ej2-popups';
import { runAxeReport} from './accessibility/axe-integration';
import { Toast, Message } from '@syncfusion/ej2-notifications';
import { Animation, Browser, extend, setCulture, enableRipple, Ajax, closest, createElement, detach, L10n } from '@syncfusion/ej2-base';
import { select, setCurrencyCode, loadCldr, selectAll, registerLicense, getComponent } from '@syncfusion/ej2-base';
import { DataManager, Query } from '@syncfusion/ej2-data';
import { DropDownList, AutoComplete } from '@syncfusion/ej2-dropdowns';
import { Button } from '@syncfusion/ej2-buttons';
import { Tab, TreeView, Sidebar, EventArgs } from '@syncfusion/ej2-navigations';
import { ListView } from '@syncfusion/ej2-lists';
import { ImageEditor } from '@syncfusion/ej2-image-editor';
import { create } from 'crossroads';
import { renderPropertyPane, renderDescription, renderActionDescription } from './propertypane';
import { Locale } from './locale-string';
import * as samplesJSON from './sampleList';
import * as elasticlunr from './lib/elasticlunr';
import * as searchJson from './search-index.json';
import * as hljs from './lib/highlightjs';
import * as hasher from 'hasher';
import * as numberingSystems from '../common/cldr-data/supplemental/numberingSystems.json';
import * as currencyData from '../common/cldr-data/supplemental/currencyData.json';
import * as deCultureData from '../common/cldr-data/main/de/all.json';
import * as arCultureData from '../common/cldr-data/main/ar/all.json';
import * as swissCultureDate from '../common/cldr-data/main/fr-CH/all.json';
import * as enCultureData from '../common/cldr-data/main/en/all.json';
import * as chinaCultureData from '../common/cldr-data/main/zh/all.json';
import * as packageJson from '../common/pack.json';
let packages: string = JSON.stringify((<any>packageJson).dependencies);
let cBlock: string[] = ['ts-src-tab', 'html-src-tab'];
let crossRoads: any = create();
const matchedCurrency: { [key: string]: string } = {
    'en': 'USD',
    'de': 'EUR',
    'ar': 'AED',
    'zh': 'CNY',
    'fr-CH': 'CHF'
};

/**
 * interfaces
 */
interface Controls {
    directory: string;
    category?: string;
    name: string;
    uid: string;
    type: string;
    hideOnDevice: boolean;
    samples: Samples[];
}

interface Samples {
    url: string;
    uid: string;
    type: string;
    name: string;
    category: string;
}

interface DestroyMethod extends HTMLElement {
    destroy: Function;
    ej2_instances: Object[];
    enableRtl: Boolean;
    setProperties: Function;
    getModuleName: Function;
    model: Object[];
}

interface HighlightJS {
    registerLanguage?: (type: string, req: Object) => void;
    highlightBlock?: (ele: Element | HTMLElement | Node) => void;
}

interface MyWindow extends Window {
    default: () => void;
    navigateSample: () => void;
    loadCultureFiles: () => void;
    apiList: any;
    syncfusionLicenseKey: any;
    hashString: string;
}
loadCldr(numberingSystems, chinaCultureData, enCultureData, swissCultureDate, currencyData, deCultureData, arCultureData);
L10n.load(Locale);
setCulture('en');
let licenseText: string = '{SyncfusionJSLicensekey}';
window.syncfusionLicenseKey = licenseText;
registerLicense(licenseText);
let switcherPopup: Popup;
let preventToggle: boolean;
let themeSwitherPopup: Popup;
let openedPopup: any;
let searchPopup: AutoComplete;
let settingsPopup: Popup;
let prevAction: string;
let sidebar: Sidebar;
let settingsidebar: Sidebar;
let searchInstance: any;
let headerThemeSwitch: HTMLElement = document.getElementById('header-theme-switcher');
let settingElement: HTMLElement = <HTMLElement>select('.sb-setting-btn');
let themeList: HTMLElement = document.getElementById('themelist');
var themeCollection = ['material3', 'bootstrap5', 'fluent2', 'tailwind3', 'fluent2-highcontrast', 'highcontrast', 'tailwind', 'fluent', 'material3-dark',  'bootstrap5-dark', 'fluent2-dark', 'tailwind3-dark', 'tailwind-dark', 'fluent-dark'];

/**
 * Route identifier for the PDF Viewer collaborative-editing sample.
 * The sample appends ?id=<roomId> to the hash query so the URL can be shared.
 * Other samples must not carry that query — see getCleanHash / buildHashWithQuery.
 */
const COLLAB_ROUTE_KEY: string = 'pdfviewer/collaborative-editing.html';

/**
 * Strips any trailing query string from window.location.hash.
 * Use this whenever the routing/selection code needs the canonical route.
 */
function getCleanHash(): string {
    const h: string = window.location.hash || '';
    const q: number = h.indexOf('?');
    return q > -1 ? h.substring(0, q) : h;
}

/**
 * Returns the raw query string (without leading '?') currently embedded in the hash.
 */
function getHashQuery(): string {
    const h: string = window.location.hash || '';
    const q: number = h.indexOf('?');
    return q > -1 ? h.substring(q + 1) : '';
}

/**
 * Joins a clean hash with the given query string. Returns the clean hash untouched
 * when query is empty.
 */
function buildHashWithQuery(cleanHash: string, query: string): string {
    if (!query) { return cleanHash; }
    return cleanHash + (cleanHash.indexOf('?') > -1 ? '&' : '?') + query;
}

/**
 * Returns true if the clean (query-stripped) hash points at the collaborative-editing sample.
 */
function isCollaborativeTarget(cleanHash: string): boolean {
    return cleanHash.indexOf('/' + COLLAB_ROUTE_KEY) > -1;
}

/**
 * Clears the collaborative-editing room id that PdfViewerAdapter stashes in
 * sessionStorage. The collab sample uses this as a fallback when the URL has no
 * ?id= query. Without this clear, navigating away from collab and back would
 * silently re-use the previous room id (and the URL would carry the stale id).
 *
 * Mirrors the storage key constant defined in
 * samples/pdfviewer/collaborative-editing/index.ts
 * (PdfViewerAdapter.activeSessionRoomIdStorageKey = 'PdfViewerAdapter.activeSessionRoomId').
 */
function clearCollaborativeRoomId(): void {
    try {
        window.sessionStorage.removeItem('PdfViewerAdapter.activeSessionRoomId');
    } catch (error) {
        // sessionStorage unavailable (private mode, sandboxed iframes); ignore.
    }
}

/**
 * Convenience: when navigating AWAY from the collaborative-editing sample
 * (i.e. cleanTargetHash no longer contains COLLAB_ROUTE_KEY), drop the
 * stashed room id so a fresh one is generated on the next visit.
 */
function clearCollabRoomIdIfLeaving(cleanTargetHash: string): void {
    if (!isCollaborativeTarget(cleanTargetHash)) {
        clearCollaborativeRoomId();
    }
}
var themesToRedirect: string[] = ['material', 'material-dark', 'bootstrap4', 'bootstrap', 'bootstrap-dark', 'fabric', 'fabric-dark'];
var darkIgnore = ['highcontrast', 'fluent2-highcontrast'];
let themeDarkButton: HTMLElement = document.getElementById('sb-dark-theme');
let darkButton: HTMLElement = document.getElementById('sb-dark-span');
let themeModeDropDown: DropDownList;
let themeDropDown: DropDownList;
let cultureDropDown: DropDownList;
let currencyDropDown: DropDownList;
let contentTab: Tab;
let sourceTab: Tab;
let sourceTabItems: object[] = [];
let isExternalNavigation: boolean = true;
let defaultTree: boolean = false;
let intialLoadCompleted: boolean = false;
let resizeManualTrigger: boolean = false;
let reloadPageForRedirection: boolean =false;
let leftToggle: Element = select('#sb-toggle-left');
let sbRightPane: HTMLElement = <any>select('.sb-right-pane');
let sbContentOverlay: HTMLElement = <any>select('.sb-content-overlay');
let sbBodyOverlay: HTMLElement = <any>select('.sb-body-overlay');
let sbHeader: HTMLElement = <HTMLElement>select('#sample-header');
let resetSearch: Element = select('.sb-reset-icon');
let newYear: number = new Date().getFullYear();
let copyRight: HTMLElement= document.querySelector('.sb-footer-copyright');
copyRight.innerHTML = "Copyright © 2001 - " + newYear + " Syncfusion<sup>®</sup> Inc.";

/**
 * constant to process the sample url
 */
const urlRegex: RegExp = /(npmci\.syncfusion\.com|ej2\.syncfusion\.com)(\/)(development|production)*/;
const sampleRegex: RegExp = /#\/(([^\/]+\/)+[^\/\.]+)/;
// Regex for removal of hidden codes 
const reg: RegExp = /.*custom code start([\S\s]*?)custom code end.*/g;
const sbArray: string[] = ['angular', 'nextjs', 'react', 'javascript', 'aspnetcore', 'aspnetmvc', 'vue', 'blazor'];
/**
 * constant for search operations
 */
let inputele: any = select('#search-input');
let searchOverlay: Element = select('.e-search-overlay');
let searchButton: Element = document.getElementById('sb-trigger-search');
let setResponsiveElement: Element = select('.setting-responsive');
/**
 * Mobile View
 */
let isMobile: boolean = window.matchMedia('(max-width:550px)').matches;
/**
 * tablet mode
 */
let isTablet: boolean = window.matchMedia('(min-width:600px) and (max-width: 850px)').matches;
/**
 * PC mode
 */
let isPc: boolean = window.matchMedia('(min-width:850px)').matches;
/**
 * default theme on sample loaded
 */
let selectedTheme:string=getThemeDefault();
/**
 * Toggle Pane Animation
 */
let toggleAnim: Animation = new Animation({ duration: 500, timingFunction: 'ease' });
/**
 * Left pane sample browser  constant
 */
let controlSampleData: any = {};
const documentLibraryControls: string[] = ['pdf', 'excel','word', 'powerpoint'];
let samplesList: Controls[] | { [key: string]: Object }[] = getSampleList();
let samplesTreeList: any = [];
let execFunction: { [key: string]: Object } = {};
isMobile = window.matchMedia('(max-width:550px)').matches;
if (Browser.isDevice || isMobile) {
    if (sidebar) {
        sidebar.destroy();
    }
    sidebar = new Sidebar({ width: '280px', showBackdrop: true, closeOnDocumentClick: true, enableGestures: false,change: resizeFunction });
    sidebar.appendTo('#left-sidebar');
} else {
    sidebar = new Sidebar({
        width: '282px', target: <HTMLElement>document.querySelector('.sb-content '),
        showBackdrop: false,
        closeOnDocumentClick: false,
        enableGestures: false,
        change:resizeFunction
    });
    sidebar.appendTo('#left-sidebar');
}
settingsidebar = new Sidebar({
    position: 'Right', width: '282', zIndex: '1003', showBackdrop: true, type: 'Over', enableGestures: false,
    closeOnDocumentClick: true, close: closeRightSidebar
});
settingsidebar.appendTo('#right-sidebar');
function closeRightSidebar(args: EventArgs): void {
    let targetEle: HTMLElement | null = args.event ? args.event.target as HTMLElement : null;
    if (targetEle && targetEle.closest('.e-popup')) args.cancel = true;
}
/**
 * Right pane
 */
window.apiList = (samplesJSON as any).apiList;
let sampleNameElement: HTMLElement = document.querySelector('#component-name>.sb-sample-text') as HTMLElement;
let hsplitter: string = '<div class="sb-toolbar-splitter sb-custom-item"></div>';
let wcagTemplate: string = '<button id="wcag-btn" role="tab" aria-label="Open accessibility report" tabindex="0" class="sb-custom-item sb-plnr-section">WCAG 2.2</button>';
// tslint:disable-next-line:no-multiline-string
let openNewTemplate: string = `<div class="sb-custom-item sb-open-new-wrapper"><a id="openNew" target="_blank" aria-label="Open new sample">
 <div class="sb-icons sb-icon-Popout"></div></a></div>`;
let plnrTemplate: string = '<span class="sb-icons sb-icons-plnkr" role="presentation"></span><span class="sb-plnkr-text">Edit in StackBlitz</span>';
// tslint:disable-next-line:no-multiple-var-decl
let contentToolbarTemplate: string = '<div class="sb-desktop-setting">' + wcagTemplate + hsplitter +
    '<button id="open-plnkr" role="tab" aria-label="Open Edit in StackBlitz" tabindex="0" class="sb-custom-item sb-plnr-section">' +
    plnrTemplate + '</button>' + hsplitter + openNewTemplate +
    '</div><div class="sb-icons sb-mobile-setting sb-hide"></div>';

let tabContentToolbar: Element = createElement('div', { className: 'sb-content-toolbar', innerHTML: contentToolbarTemplate });
let apiGridHost: HTMLElement;
let demoSection: Element = select('.sb-demo-section');
if (Browser.isDevice || isMobile) {
    leftToggle.setAttribute('aria-expanded', 'false');
} else {
    leftToggle.setAttribute('aria-expanded', 'true');
}
/**
 * Routing variables
 */
window.navigateSample = (window.navigateSample !== undefined) ? window.navigateSample : (): void => { return; };
let isInitRedirected: boolean;
let samplePath: string[] = [];
let defaultSamples: any = [];
let samplesAr: string[] = [];
let currentControlID: string;
let currentSampleID: string;
let currentControl: string;
declare let window: MyWindow;

let accessibilityButton: Button = new Button({ content: 'WCAG 2.2', cssClass: 'e-link' });
accessibilityButton.appendTo('#wcag-btn');

let msgTemplate: Message = new Message({
        severity: 'Info',
        cssClass: 'sf-axe-msg'
});
msgTemplate.appendTo('#sb-action-description-message');

/**
 * Popups intitalize
 */
function preventTabSwipe(e: any): void {
    if (e.isSwiped) {
        e.cancel = true;
    }
}
function dynamicTab(e: any): void {
    let blockEle: Element = this.element.querySelector('#e-content' + this.tabId + '_' + e.selectedIndex).children[0];
    blockEle.innerHTML = this.items[e.selectedIndex].data;
    blockEle.innerHTML = blockEle.innerHTML.replace(reg,'');
    blockEle.classList.add('sb-src-code');
    if (blockEle) {
        hljs.highlightBlock(blockEle);
    }
}
function dynamicTabCreation(obj: any): void {
    let tabObj: any;
    if (obj) {
        tabObj = obj;
    } else { tabObj = this; }
    let contentEle: Element = tabObj.element.querySelector('#e-content' + tabObj.tabId + '_' + tabObj.selectedItem);
    if (!contentEle) {
        return;
    }
    let blockEle: Element = tabObj.element.querySelector('#e-content' + tabObj.tabId + '_' + tabObj.selectedItem).children[0];
    blockEle.innerHTML = tabObj.items[tabObj.selectedItem].data;
    blockEle.innerHTML = blockEle.innerHTML.replace(reg,'');
    blockEle.classList.add('sb-src-code');
    if (blockEle) {
        hljs.highlightBlock(blockEle);
    }
}
// tslint:disable-next-line:max-func-body-length
function renderSbPopups(): void {
    switcherPopup = new Popup(document.getElementById('sb-switcher-popup'), {
        relateTo: <HTMLElement>document.querySelector('.sb-header-text-right'), position: { X: 'left' },
        collision: { X: 'flip', Y: 'flip' },
        offsetX: 0,
        offsetY: -15,
    });
    themeSwitherPopup = new Popup(document.getElementById('theme-switcher-popup'), {
        offsetY: 2,
        relateTo: <HTMLElement>document.querySelector('.theme-wrapper'), position: { X: 'left', Y: 'bottom' },
        collision: { X: 'flip', Y: 'flip' }
    });
    searchPopup = new AutoComplete(
        {
            dataSource: [],
            filtering: function (e: any): void {
                if (e.text && e.text.length < 3) {
                    return;
                }
                let val: any = searchInstance.search(e.text, {
                    fields: {
                        component: { boost: 1 },
                        name: { boost: 2 }
                    },
                    expand: true,
                    boolean: 'AND'
                });
                let value: any = [];
                if (Browser.isDevice) {
                    for (let file of val) {
                        if (file.doc.hideOnDevice !== true) {
                            value = value.concat(file);
                        }
                    }
                }
                let query: Query = new Query().take(10).select('doc');
                let fields: any = this.fields;
                let searchValue: any = Browser.isDevice ? value : val;
                e.updateData(searchValue, query, fields)

            },
            placeholder: 'Search here...',
            noRecordsTemplate: '<div class="search-no-record">We’re sorry. We cannot find any matches for your search term.</div>',
            fields: { groupBy: 'doc.component', value: 'doc.uid', text: 'doc.name' },
            highlight: true,
            select: (e: any) => {
                let data: any = e.itemData.doc;
                let cleanHash: string = '#/' + getCleanHash().split('/')[1] + '/' + data.dir + '/' + data.url + '.html';
                const preserveQuery: string = isCollaborativeTarget(cleanHash) ? getHashQuery() : '';
                const hashval: string = buildHashWithQuery(cleanHash, preserveQuery);
                // Leaving the collab sample (or staying elsewhere) must drop the cached room id
                // so the next visit to collab generates and surfaces a fresh ?id= in the URL.
                clearCollabRoomIdIfLeaving(cleanHash);
                searchPopup.hidePopup();
                searchOverlay.classList.add('e-search-hidden');
                if (location.hash !== hashval) {
                    sampleOverlay();
                    location.hash = hashval;
                    window.hashString = location.hash;
                    setSelectList();
                }
            }
        },
        inputele
    );
    settingsPopup = new Popup(document.getElementById('settings-popup'), {
        offsetY: 5,
        zIndex: 1001,
        relateTo: <any>settingElement,
        position: { X: 'right', Y: 'bottom' }
        , collision: { X: 'flip', Y: 'flip' }
    });
    if (!isMobile) {
        settingsPopup.hide();
        settingsidebar.hide();
    } else {
        select('.sb-mobile-preference').appendChild(select('#settings-popup'));
    }
    searchPopup.hidePopup();
    switcherPopup.hide();
    themeSwitherPopup.hide();
    themeDropDown = new DropDownList({
        index: themeCollection.indexOf(selectedTheme.split('-')[0]),
        change: (e: any) => { switchTheme(e.value); }
    });
    themeModeDropDown = new DropDownList({
        index: (getCleanHash().split('/')[1] && getCleanHash().split('/')[1].includes('-dark')) ? 1 : 0,
        change: (e: any) => { darkSwitch(); }
    });
    themeModeDropDown.appendTo('#sb-theme-mode');
    cultureDropDown = new DropDownList({
        index: 0,
        change: (e: any) => {
            let value: string = e.value;
            currencyDropDown.value = matchedCurrency[value];
            loadCulture(value);
            changeRtl({
                locale: value, currencyCode: matchedCurrency[value],
                enableRtl: value === 'ar'
            });   
        }
    });
    function loadCulture(cul: string) {
        let inputElement = document.getElementById('cultureID') as HTMLInputElement;
        inputElement.value = cul;
        if ('oninput' in inputElement) {
            inputElement.dispatchEvent(new Event('input'));
        }
    }
    currencyDropDown = new DropDownList({
        index: 0,
        change: (e: any) => {
            // setCurrencyCode(e.value);
            loadCurrency(e.value);
            currencyDropDown.value = matchedCurrency[e.value];
             changeRtl({
                locale: cultureDropDown.value, currencyCode: e.value,
                enableRtl: cultureDropDown.value === 'ar'
            });     
        }
    });
    function loadCurrency(cul: string) {
        let inputElement = document.getElementById('currencyID') as HTMLInputElement;
        inputElement.value = cul;
        if ('oninput' in inputElement) {
            inputElement.dispatchEvent(new Event('input'));
        }
    }
    cultureDropDown.appendTo('#sb-setting-culture');
    currencyDropDown.appendTo('#sb-setting-currency');
    themeDropDown.appendTo('#sb-setting-theme');
    /**
     * Render tab for content
     */
    contentTab = new Tab({
        selected: changeTab, selecting: preventTabSwipe
    },
        // tslint:disable-next-line:align
        '#sb-content');
    // enableRipple(false);
    sourceTab = new Tab({
        items: [],
        headerPlacement: 'Bottom', cssClass: 'sb-source-code-section',
        created: dynamicTabCreation,
        selected: dynamicTab,
        // headerPlacement: 'Bottom', cssClass: 'sb-source-code-section', 
        selecting: preventTabSwipe
    },
        // tslint:disable-next-line:align
        '#sb-source-tab');
    enableRipple(selectedTheme.indexOf('material') !== -1|| !selectedTheme);
    /**
     * api grid
     */
    apiGridHost = document.getElementById('#api-grid');
    /**
     * add header to element
     */
    let prevbutton: Button = new Button({ iconCss: 'sb-icons sb-icon-Previous', cssClass: 'e-flat' }, '#mobile-prev-sample');
    let nextbutton: Button = new Button(
        {
            iconCss: 'sb-icons sb-icon-Next',
            cssClass: 'e-flat', iconPosition: 'Right'
        },
        // tslint:disable-next-line:align
        '#mobile-next-sample');
    let tabHeader: Element = document.getElementById('sb-content-header');
    tabHeader.appendChild(tabContentToolbar);
    processDeviceDependables();
    let openNew: Tooltip = new Tooltip({
        content: 'Open in New Window'
    });

    openNew.appendTo('.sb-open-new-wrapper');
    let wcagTooltip: Tooltip = new Tooltip({
        content: 'Supports WCAG and Section 508 standards. View the accessibility report for this demo\'s compliance details.',
        position: 'BottomCenter'
    });
    wcagTooltip.appendTo('#wcag-btn');
    select('#right-pane').addEventListener('scroll', (event: any) => {
        openNew.close();
        wcagTooltip.close();
    });
}

/**
 * api grid functions
 */
function checkApiTableDataSource(): void {
}
function changeTab(args: any): void {
    if (args.selectedIndex === 2) {
        sourceTab.items = sourceTabItems;
        sourceTab.refresh();
        renderCopyCode();
        dynamicTabCreation(sourceTab);
    }
    if (args.selectedItem && args.selectedItem.innerText === 'DEMO') {
        let demoSection = document.getElementsByClassName('sb-demo-section')[0];
        const componentToIgnore: string[] = ['tab'];
        if (demoSection) {
            let elementList = demoSection.getElementsByClassName('e-control e-lib');
            for (let i = 0; i < elementList.length; i++) {
                let instance = (elementList[i] as any).ej2_instances;
                if (instance && instance[0] && typeof instance[0].refresh === 'function' && componentToIgnore.indexOf(instance[0].getModuleName()) === -1 && ['rich-text-editor', 'ai-assistview', 'chat-ui'].indexOf(currentControl) === -1) {
                    instance[0].refresh();
                }
                if (instance && instance[0] && instance[0].getModuleName() !== 'DashboardLayout')
                    break;
            }
        }
    }
}
function changeRtl(args: any): void {
    var elementList = selectAll('.e-control', document.getElementById('control-content'));
    elementList.forEach((control: any) => {
        if (control.ej2_instances) {
            control.ej2_instances.forEach((instance: any) => {
                instance.setProperties(args);
            });
        }
    });
}
function postProcessApiTable(): void {
    const gridHost = document.getElementById('api-grid');
    if (!gridHost) { return; }
    const blocks = Array.from(gridHost.querySelectorAll('.sb-sample-description')) as HTMLElement[];
    for (const block of blocks) {
        let inner = block.querySelector('.sb-api-content') as HTMLElement;
        if (!inner) {
            const wrap = createElement('div', { className: 'sb-api-content' }) as HTMLElement;
            wrap.innerHTML = block.innerHTML;
            block.innerHTML = '';
            block.appendChild(wrap);
            inner = wrap;
        }
        block.classList.add('e-custDesription');
        if (block.querySelector('#showtag') || block.querySelector('#hidetag')) { continue; }
        const showTag = createElement('a', { id: 'showtag', innerHTML: ' show more...' }) as HTMLElement;
        const hideTag = createElement('a', { id: 'hidetag', innerHTML: ' hide less..' }) as HTMLElement;
        hideTag.classList.add('e-display');
        showTag.addEventListener('click', () => tagShowmore(block));
        hideTag.addEventListener('click', () => taghideless(block));
        block.appendChild(showTag);
        block.appendChild(hideTag);
        requestAnimationFrame(() => {
            const isOverflowing = inner.scrollHeight > inner.clientHeight + 2;
            if (!isOverflowing) {
                showTag.remove();
                hideTag.remove();
                block.classList.remove('e-custDesription');
            }
        });
    }
}

function renderApiTable(data: any[]): void {
    if (!apiGridHost) { apiGridHost = document.getElementById('api-grid'); }
    if (!apiGridHost) { return; }
    apiGridHost.innerHTML = '';
    const grid = createElement('div', { className: 'e-grid e-gridhover e-responsive e-default' });
    const header = createElement('div', { className: 'e-gridheader' });
    const headerContent = createElement('div', { className: 'e-headercontent' });
    const hTable = createElement('table', { className: 'e-table', attrs: { role: 'grid' } });
    const hColGroup = createElement('colgroup');
    hColGroup.appendChild(createElement('col', { attrs: { style: 'width: 180px' } }));
    hColGroup.appendChild(createElement('col', { attrs: { style: 'width: 180px' } }));
    hColGroup.appendChild(createElement('col', { attrs: { style: 'width: 200px' } }));
    const thead = createElement('thead', { className: 'e-columnheader' });
    const htr = createElement('tr', { className: 'e-columnheader' });
    const th1 = createElement('th', { className: 'e-headercell', attrs: { style: 'text-align: center;' } }); th1.textContent = 'Name';
    const th2 = createElement('th', { className: 'e-headercell' }); th2.textContent = 'Type';
    const th3 = createElement('th', { className: 'e-headercell' }); th3.textContent = 'Description';
    htr.appendChild(th1); htr.appendChild(th2); htr.appendChild(th3);
    thead.appendChild(htr);
    hTable.appendChild(hColGroup);
    hTable.appendChild(thead);
    headerContent.appendChild(hTable);
    header.appendChild(headerContent);
    const content = createElement('div', { className: 'e-gridcontent' });
    const contentInner = createElement('div', { className: 'e-content' });
    const cTable = createElement('table', { className: 'e-table', attrs: { role: 'grid' } });
    const cColGroup = hColGroup.cloneNode(true);
    const tbody = createElement('tbody');
    const rows: any[] = data || [];
    for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const tr = createElement('tr', { className: 'e-row' });
        const td1 = createElement('td', { className: 'e-rowcell e-centeralign', attrs: { 'data-col': 'name' } });
        const a = createElement('a', { attrs: { href: r.link || '#', target: '_blank', rel: 'noopener noreferrer' } });
        a.textContent = r.name || '';
        td1.appendChild(a);
        const td2 = createElement('td', { className: 'e-rowcell', attrs: { 'data-col': 'type' } });
        td2.textContent = r.type || '';
        const td3 = createElement('td', { className: 'e-rowcell', attrs: { 'data-col': 'description' } });
        const descWrap = createElement('div', { className: 'sb-sample-description' });
        const descInner = createElement('div', { className: 'sb-api-content' });
        descInner.innerHTML = (r.description || '').toString();
        descWrap.appendChild(descInner);
        td3.appendChild(descWrap);
        tr.appendChild(td1); tr.appendChild(td2); tr.appendChild(td3);
        tbody.appendChild(tr);
    }
    cTable.appendChild(cColGroup);
    cTable.appendChild(tbody);
    contentInner.appendChild(cTable);
    content.appendChild(contentInner);
    grid.appendChild(header);
    grid.appendChild(content);
    apiGridHost.appendChild(grid);
    tbody.addEventListener('mouseover', (e: any) => {
        const tr = (e.target as HTMLElement).closest('tr');
        if (tr) { tr.classList.add('e-hover'); }
    });
    tbody.addEventListener('mouseout', (e: any) => {
        const tr = (e.target as HTMLElement).closest('tr');
        if (tr) { tr.classList.remove('e-hover'); }
    });
    postProcessApiTable();
}

function tagShowmore(target: HTMLElement): void {
    target.classList.remove('e-custDesription');
    target.querySelector('#showtag').classList.add('e-display');
    let hideEle: Element = target.querySelector('#hidetag');
    if (!hideEle) {
        let tag: Element = createElement('a', { id: 'hidetag', attrs: {}, innerHTML: ' hide less..' });
        target.appendChild(tag);
        tag.addEventListener('click', taghideless.bind(this, target));
    } else {
        hideEle.classList.remove('e-display');
    }
}

function taghideless(target: HTMLElement): void {
    target.querySelector('#hidetag').classList.add('e-display');
    target.querySelector('#showtag').classList.remove('e-display');
    target.classList.add('e-custDesription');
}

function setPressedAttribute(ele: HTMLElement): void {
    let status: boolean = ele.classList.contains('active');
    ele.setAttribute('aria-pressed', status ? 'true' : 'false');
}

// tslint:disable-next-line:max-func-body-length
function sbHeaderClick(action: string, preventSearch?: boolean | any): void {
    if (openedPopup) {
        openedPopup.hide(new Animation({ name: 'FadeOut', duration: 300, delay: 0 }));
    }
    if (preventSearch !== true && !searchOverlay.classList.contains('sb-hide')) {
        searchOverlay.classList.add('sb-hide');
        searchButton.classList.remove('active');
        setPressedAttribute(<HTMLElement>searchButton);
    }
    let curPopup: Popup;
    switch (action) {
        case 'changeSampleBrowser':
            curPopup = switcherPopup;
            break;
        case 'changeTheme':
            headerThemeSwitch.classList.toggle('active');
            setPressedAttribute(headerThemeSwitch);
            curPopup = themeSwitherPopup;
            break;
        case 'toggleSettings':
            settingElement.classList.toggle('active');
            setPressedAttribute(settingElement);
            themeDropDown.index = themeCollection.indexOf(selectedTheme);
            curPopup = settingsPopup;
            break;
    }
    if (action === 'closePopup') {
        headerThemeSwitch.classList.remove('active');
        settingElement.classList.remove('active');
        setPressedAttribute(headerThemeSwitch);
        setPressedAttribute(settingElement);
        if (settingsidebar.isOpen && preventSearch && preventSearch.target && preventSearch.target.closest !== undefined &&
            (preventSearch.target.closest('#sb-setting-theme_popup') || preventSearch.target.closest('#sb-setting-culture_popup') ||
                preventSearch.target.closest('#sb-setting-currency_popup') || preventSearch.target.closest('.e-sidebar-overlay'))) {
            settingsidebar.hide();
        }
    }
    if (curPopup && curPopup !== openedPopup) {
        curPopup.show(new Animation({ name: 'FadeIn', duration: 400, delay: 0 }));
        openedPopup = curPopup;
    } else {
        openedPopup = null;
    }
    prevAction = action;
}
/**
 * toggle search overlay
 */
function toggleSearchOverlay(): void {
    sbHeaderClick('closePopup', true);
    inputele.value = '';
    searchPopup.hidePopup();
    searchButton.classList.toggle('active');
    setPressedAttribute(<HTMLElement>searchButton);
    searchOverlay.classList.toggle('sb-hide');
    if (!searchOverlay.classList.contains('sb-hide')) {
        inputele.focus();
    }
}
/**
 * Theme change function
 */

function changeTheme(e: MouseEvent): void {
    let target: Element = <HTMLElement>e.target;
    target = closest(target, 'li');
    let themeName: string = target.id;
    switchTheme(themeName);
    let imageEditorElem = document.querySelector(".e-image-editor") as HTMLElement;
    if (imageEditorElem != null) {
        let imageEditor: ImageEditor = getComponent(document.getElementById(imageEditorElem.id), 'image-editor') as ImageEditor;
        imageEditor.theme = themeName;
    }
}

/**
 * when theme changes it update the url and store it in the localstorage
 */

function switchTheme(str: string): void {
    let hash: string[] = getCleanHash().split('/');
    if (hash[1] !== str) {
        if (hash[1].includes('-dark') && darkIgnore.indexOf(str) === -1) {
            str = str + '-dark';
        }
        hash[1] = str;
        const newHash: string = buildHashWithQuery(hash.join('/'), isCollaborativeTarget(getCleanHash()) ? getHashQuery() : '');
        location.hash = newHash;
}
}

themeDarkButton.addEventListener('click', darkSwitch);
let themeSwitched: boolean = false;
function darkSwitch(): void {
    let hash: string[] = getCleanHash().split('/');
    let darkTheme = hash[1].replace('bootstrap5.3', 'bootstrap5');
    darkTheme = darkTheme.includes("dark") ? darkTheme.replace("-dark", "") : darkIgnore.indexOf(darkTheme) === 0 ? darkTheme : darkTheme + '-dark';
    hash[1] = darkTheme;
    document.body.classList.replace(document.body.classList[2], darkTheme.replace('bootstrap5', 'bootstrap5.3'));
    const newHash: string = buildHashWithQuery(hash.join('/'), isCollaborativeTarget(getCleanHash()) ? getHashQuery() : '');
    location.hash = newHash;
    themeSwitched = true;
}

/**
 * It changes the css file in the html element
 */
function loadThemeLinkCss(theme: string) {
    let doc: HTMLLinkElement = <HTMLLinkElement>document.getElementById('themelink');
    doc.setAttribute('href', './styles/' + theme + '.css');
}
function changeBodyClass(darkTheme:string){
    darkTheme = darkTheme.includes('bootstrap5') ? darkTheme.replace('bootstrap5', 'bootstrap5.3') : darkTheme;
    loadThemeLinkCss(darkTheme);
        if (darkTheme.includes('-dark')) {
            document.body.classList.replace(document.body.classList[1], darkTheme);
            document.body.classList.add("e-dark-mode");
            darkButton.innerHTML = "LIGHT";
            document.getElementById("light-icon").style.display = "inline-block";
            document.getElementById("dark-icon").style.display = "none";
            darkTheme = darkTheme.includes('bootstrap5.3') ? 'bootstrap5-dark' : darkTheme;
        }
        else {
            document.body.classList.remove('e-dark-mode');
            document.body.classList.replace(document.body.classList[1], darkTheme);
            darkButton.innerHTML = "DARK";
            document.getElementById("light-icon").style.display = "none";
            document.getElementById("dark-icon").style.display = "inline-block";
            darkTheme = darkTheme.includes('bootstrap5.3') ? 'bootstrap5' : darkTheme;
        }
        selectedTheme=darkTheme;
        setThemeDefault(darkTheme);
        
    }
function onsearchInputChange(e: any) {
    if (e.keyCode === 27 || e.keyCode === 13) {
        toggleSearchOverlay();
    }
    var searchString = e.target.value;
    if (searchString.length <= 2) {
        searchPopup.hidePopup();
        return;
    }
    var val = [];
    val = searchInstance.search(searchString, {
        fields: {
            component: { boost: 1 },
            name: { boost: 2 }
        },
        expand: true,
        boolean: 'AND'
    });
    var value: any = [];
    if (Browser.isDevice) {
        for (var j = 0; j < val.length; j++) {
            if (val[j].doc.hideOnDevice !== true) {
                value = value.concat(val);
            }
        }
    }
}

function highlight(searchString: string, listElement: any): void {
    let regex: RegExp = new RegExp(searchString.split(' ').join('|'), 'gi');
    let contentElements: any[] = selectAll('.e-list-item .e-text-content .e-list-text', listElement);
    for (let i: number = 0; i < contentElements.length; i++) {
        let spanText: any = select('.sb-highlight');
        if (spanText) {
            contentElements[i].innerHTML = contentElements[i].text;
        }
        contentElements[i].innerHTML = contentElements[i].innerHTML.replace(regex, (matched: string) => {
            return '<span class="sb-highlight">' + matched + '</span>';
        });
    }
}
/**
 * Storing the mouse action
 */
function setMouseOrTouch(e: MouseEvent): void {
    let ele: HTMLElement = <any>closest(<any>e.target, '.sb-responsive-items');
    let switchType: string = ele.id;
    changeMouseOrTouch(switchType);
    sbHeaderClick('closePopup');
    localStorage.setItem('ej2-switch', switchType);
    location.reload();
}
/**
 * button cick handlers
 */
function onNextButtonClick(arg: MouseEvent): void {
    addSampleList(<Controls[]>samplesList);
    sampleOverlay();
    let curSampleUrl: string = getCleanHash();
    let inx: number = samplesAr.indexOf(curSampleUrl);
    if (inx !== -1) {
        let prevhref: string = samplesAr[inx];
        let curhref: string = samplesAr[inx + 1];
        const preserveQuery: string = isCollaborativeTarget(curhref) ? getHashQuery() : '';
        clearCollabRoomIdIfLeaving(curhref);
        location.href = buildHashWithQuery(curhref, preserveQuery);
    }
    window.hashString = location.hash;
    setSelectList();
}

function onPrevButtonClick(arg: MouseEvent): void {
    addSampleList(<Controls[]>samplesList);
    sampleOverlay();
    let curSampleUrl: string = getCleanHash();
    let inx: number = samplesAr.indexOf(curSampleUrl);
    if (inx !== -1) {
        let prevhref: string = samplesAr[inx];
        let curhref: string = samplesAr[inx - 1];
        const preserveQuery: string = isCollaborativeTarget(curhref) ? getHashQuery() : '';
        clearCollabRoomIdIfLeaving(curhref);
        location.href = buildHashWithQuery(curhref, preserveQuery);
    }
    window.hashString = location.hash;
    setSelectList();
}
/**
 * Resize event processing
 */
// tslint:disable-next-line:max-func-body-length
function processResize(e: any): void {
    let toggle: boolean = sidebar.isOpen;
    isMobile = window.matchMedia('(max-width:550px)').matches;
    isTablet = window.matchMedia('(min-width:550px) and (max-width: 850px)').matches;
    if (isTablet) {
        resizeManualTrigger = false;
    }
    if (resizeManualTrigger || (isMobile && select('#right-sidebar').classList.contains('sb-hide'))) {
        return;
    }
    isPc = window.matchMedia('(min-width:850px)').matches;
    processDeviceDependables();
    setLeftPaneHeight();
    let leftPane: Element = select('.sb-left-pane');
    let rightPane: Element = select('.sb-right-pane');
    let footer: Element = select('.sb-footer-left');
    let pref: Element = select('#settings-popup');
    if (toggle && !isPc) {
        toggleLeftPane();
    }
    if (isMobile || isTablet) {
        sidebar.target = null;
        sidebar.showBackdrop = true;
        sidebar.closeOnDocumentClick = true;
        select('.sb-left-footer-links').appendChild(footer);
        if (isTablet) {
            select('.sb-footer').appendChild(footer);
        }
        if (isVisible('.sb-mobile-overlay')) {
            removeMobileOverlay();
        }
        if (!pref.parentElement.classList.contains('sb-mobile-preference')) {
            select('.sb-mobile-preference').appendChild(pref);
            settingsPopup.show();
        }
        let propPanel: Element = select('#control-content .property-section');
        if (propPanel) {
            select('.sb-mobile-prop-pane').appendChild(propPanel);
            select('.sb-mobile-setting').classList.remove('sb-hide');
        }
        if (isVisible('.sb-mobile-overlay')) {
            removeMobileOverlay();
        }
    }
    if (isPc) {
        sidebar.target = <HTMLElement>document.querySelector('.sb-content ');
        sidebar.showBackdrop = false;
        sidebar.closeOnDocumentClick = false;
        if (isVisible('.sb-mobile-overlay')) {
            removeMobileOverlay();
        }
        if (isPc && !Browser.isDevice && isVisible('.sb-left-pane')) {
            rightPane.classList.remove('control-fullview');
        }
        if (pref.parentElement.classList.contains('sb-mobile-preference')) {
            select('#sb-popup-section').appendChild(pref);
            settingsidebar.hide();
            settingsPopup.hide();
        }
        let mobilePropPane: Element = select('.sb-mobile-prop-pane .property-section');
        if (mobilePropPane) {
            select('#control-content').appendChild(mobilePropPane);
        }
        if (!select('.sb-mobile-right-pane').classList.contains('sb-hide')) {
            toggleRightPane();
        }
    }
    if (switcherPopup) {
        switcherPopup.refreshPosition();
    }
}

function resizeFunction(): void {
    if (!isMobile && !isTablet) {
        resizeManualTrigger = true;
        setTimeout(() => cusResize(), 400);
    }
}

function resetInput(arg: MouseEvent): void {
    arg.preventDefault();
    arg.stopPropagation();
    (<HTMLInputElement>document.getElementById('search-input')).value = '';
    document.getElementById('search-input-wrapper').setAttribute('data-value', '');
    searchPopup.hidePopup();
}
/**
 * Binding events for sample browser operations
 */
function bindEvents(): void {
    document.getElementById('sb-switcher').addEventListener('click', (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        sbHeaderClick('changeSampleBrowser');
    });
    select('.sb-header-text-right').addEventListener('click', (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        sbHeaderClick('changeSampleBrowser');
    });
    document.getElementById('sb-switcher').addEventListener('keydown', (e: any) => {
        if (e.keyCode === 'Enter' || e.keyCode === ' ') {
            sbHeaderClick('changeSampleBrowser');
        }
    });
    headerThemeSwitch.addEventListener('click', (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        sbHeaderClick('changeTheme');
    });
    headerThemeSwitch.addEventListener('keydown', (e: any) => {
        if (e.keyCode === 'Enter' || e.keyCode === ' ') {
            sbHeaderClick('changeTheme');
        }
    });
    themeList.addEventListener('click', changeTheme);
    // tslint:disable
    document.addEventListener('click', sbHeaderClick.bind(this, 'closePopup'));
    settingElement.addEventListener('click', (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        sbHeaderClick('toggleSettings');
    });
    settingElement.addEventListener('keydown', (e: any) => {
        if (e.keyCode === 'Enter' || e.keyCode === ' ') {
            sbHeaderClick('toggleSettings');
        }
    });
    searchButton.addEventListener('click', (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        toggleSearchOverlay();
    });
    searchButton.addEventListener('keydown', (e: any) => {
        if (e.keyCode === 'Enter' || e.keyCode === ' ') {
            toggleSearchOverlay();
        }
    });
    document.getElementById('settings-popup').addEventListener('click', (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
    });
    inputele.addEventListener('click', (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
    });
    inputele.addEventListener('keyup', onsearchInputChange);
    setResponsiveElement.addEventListener('click', setMouseOrTouch);
    select('#sb-left-back').addEventListener('click', showAllControls);
    select('#sb-left-back').addEventListener('keydown', (e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            showAllControls();
        }
    });
    leftToggle.addEventListener('click', toggleLeftPane);
    leftToggle.addEventListener('keydown', (e: any) => {
        if (e.keyCode === 'Enter' || e.keyCode === ' ') {
            toggleLeftPane();
        }
    });
    select('.sb-header-settings').addEventListener('click', viewMobilePrefPane);
    select('.sb-mobile-setting').addEventListener('click', viewMobilePropPane);
    resetSearch.addEventListener('click', resetInput);
    /**
     * plnkr trigger
     */
    document.getElementById('open-plnkr').addEventListener('click', () => {
        let plnkrForm: HTMLFormElement = select('#stack-form') as HTMLFormElement;
        if (plnkrForm) {
            plnkrForm.submit();
        }
    });
    document.getElementById('switch-sb').addEventListener('click', (e: MouseEvent) => {
        let target: Element = closest(<any>e.target, 'li');
        if (target) {
            let anchor: any = target.querySelector('a');
            if (anchor) {
                anchor.click();
            }
        }
    });
    /**
     * prev-button-click
     */
    select('#mobile-next-sample').addEventListener('click', onNextButtonClick);
    select('#mobile-prev-sample').addEventListener('click', onPrevButtonClick);
    /**
     * resize event
     */
    window.addEventListener('resize', processResize);
    select('.sb-right-pane').addEventListener('click', () => {
        if (isTablet && isLeftPaneOpen()) {
            toggleLeftPane();
        }
    });
    // select('.copycode').addEventListener('click', copyCode);
    document.getElementById("theme-studio").addEventListener("click", function(event) {
        event.preventDefault();
        let href: string = `https://ej2.syncfusion.com/themestudio/?theme=${selectedTheme}`;
        window.open(href,'_blank');
    });
    const wcagButton: Element = select('#wcag-btn');
    if (wcagButton) {
        wcagButton.addEventListener('click', () => {
            runAxeReport();
        });
    }
}

/**
 * set anchor links for other sample browser
 */

/**
 * 
 */
function copyCode(): void {
    let copyElem: HTMLElement = selectAll('.sb-src-code')[sourceTab.selectedItem] as HTMLElement;
    let textArea: HTMLTextAreaElement = createElement('textArea') as HTMLTextAreaElement;
    textArea.textContent = copyElem.textContent.trim();
    document.body.appendChild(textArea);
    textArea.select();
    document.execCommand('copy');
    detach(textArea);
    (select('.copy-tooltip') as any).ej2_instances[0].close();
}
function renderCopyCode() {
    let ele: HTMLElement = createElement('div', { className: 'copy-tooltip', innerHTML: '<div class="e-icons copycode"></div>' });
    document.getElementById('sb-source-tab').appendChild(ele);
    select('.copycode').addEventListener('click', copyCode);
    let copiedTooltip: Tooltip = new Tooltip({
        content: 'Copied to clipboard ',
        position: 'BottomCenter',
        opensOn: 'Click',
        closeDelay: 500
    });
    copiedTooltip.appendTo(ele);
    select('.copycode').addEventListener('click', copyCode);
}

function setSbLink(): void {
    const hrefLink: string[] = location.hash.split('/').slice(2);
    const component: string = hrefLink[0];
    const desktopSettings = select('.sb-desktop-setting') as HTMLElement;
    const aiControlRegex: RegExp = /\b(?:ai-(?!assistview\b)[a-z-]+|[a-z-]*smart[a-z-]*|[a-z-]*summariz[a-z-]*)\b/i;
    const isAISample: boolean = aiControlRegex.test(component) || aiControlRegex.test(hrefLink[1] || '');
    if (desktopSettings) {
        desktopSettings.style.display = isAISample ? 'none' : '';
        desktopSettings.classList.toggle('sb-hide', isAISample);
    }
    let ej2PlatformHash: string = `#/${selectedTheme}/${hrefLink.join('/')}`;
    if (ej2PlatformHash.endsWith('.html')) {
        ej2PlatformHash = ej2PlatformHash.replace('.html', '');
    }
    const sdkPlatforms: { [key: string]: string } = {
        angular: 'angular', nextjs: 'nextjs', react: 'react', vue: 'vue', javascript: 'javascript-es5',
        aspnetcore: 'asp-net-core', aspnetmvc: 'asp-net-mvc', blazor: 'blazor-server'
    };
    let baseUrl: string = location.href.split('#')[0];
    if (baseUrl.endsWith('javascript/')) {
        baseUrl = baseUrl.replace('javascript/', '');
    } else {
        const components: { [key: string]: string } = {
            spreadsheet: 'spreadsheet-editor',
            pdfviewer: 'pdf-viewer',
            'document-editor': 'docx-editor',
            'pptx-editor': 'pptx-editor',
			pdf: 'pdf',
			excel: 'excel',
			powerpoint: 'powerpoint',
			word: 'word'
        };
        baseUrl = `https://document.syncfusion.com/demos/${components[component]}/`;
    }
    for (let i: number = 0, len: number = sbArray.length; i < len; i++) {
        let sb: string = sbArray[i];
        let ele: HTMLFormElement = <HTMLFormElement>select('#' + sb);
        let sampleUrl: string = `${baseUrl}${sdkPlatforms[sb]}/`;
        // Hide unsupported platform links when component is PDF
        if ((component === 'pdf' || component === 'word' || component === 'excel' || component === 'powerpoint') && ['angular', 'react', 'vue', 'javascript'].indexOf(sb) === -1) {
            if (ele) {
                (ele.parentElement as HTMLElement).style.display = 'none';
            }
            continue;
        }
        if ((component === 'pdf' || component === 'word' || component === 'excel' || component === 'powerpoint') && ['angular', 'react', 'vue', 'javascript'].indexOf(sb) !== -1) {
            let hashPath = ej2PlatformHash;
            // Convert sample name to camelCase for TS and JavaScript
            if ((sb !== 'javascript') && (component === 'pdf' || component === 'word')) {
                 hashPath = hashPath.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
            }
            sampleUrl =`https://document.syncfusion.com/demos/document-library/${sdkPlatforms[sb]}/${hashPath}`;
            if (sb === 'vue' || sb === 'javascript') {
                sampleUrl += '.html';
            }
            if (ele) {
                ele.href = sampleUrl;
            }
            continue;
        }
        if ((component === 'pptx-editor') && ['angular', 'react', 'vue', 'javascript', 'aspnetcore', 'aspnetmvc'].indexOf(sb) === -1) {
            if (ele) {
                (ele.parentElement as HTMLElement).style.display = 'none';
            }
            continue;
        }
        if (sb === 'aspnetcore') {
            sampleUrl += `${component === 'document-editor' ? 'documenteditor' : (component === 'pptx-editor' ? 'pptxeditor' : component)}/default`;
            if (component === 'spreadsheet') {
                sampleUrl += 'functionalities';
            }
            if(component=='pdf'){
                sampleUrl='https://document.syncfusion.com/demos/javascriptpdf/default';
            }
        } else if (sb === 'aspnetmvc') {
            sampleUrl += component === 'document-editor' ? 'documenteditor' : (component === 'pptx-editor' ? 'pptxeditor' : component);
            if (component === 'pdfviewer' || component === 'pptx-editor') {
                sampleUrl += '/default';
            } else {
                sampleUrl += '/defaultfunctionalities';
            }
        } else if (sb === 'blazor') {
            if (component === 'spreadsheet') {
                sampleUrl += 'spreadsheet/overview';
            } else {
                if (component === 'pdfviewer') {
                    sampleUrl += 'default';
                }
                else {
                    sampleUrl += 'document-editor';
                    sampleUrl += '/default-functionalities';
                }
            }
        } else if (sb === 'nextjs') {
            let nextjsPlatformHash: string = `${selectedTheme}/${hrefLink.join('/')}`;
            if (nextjsPlatformHash.endsWith('.html')) {
                nextjsPlatformHash = nextjsPlatformHash.replace('.html', '');
            }
            sampleUrl += nextjsPlatformHash;
        } else {
            sampleUrl += ej2PlatformHash;
            if (sb === 'javascript' || sb === 'vue') {
                sampleUrl += '.html';
            }
        }
        if (ele) {
            ele.href = sampleUrl;
        }
    }
}
/**
 * Set Mouse or Touch on page load
 */
function changeMouseOrTouch(str: string): void {
    let activeEle: Element = setResponsiveElement.querySelector('.active');
    if (activeEle) {
        activeEle.classList.remove('active');
    }
    if (str === 'mouse') {
        document.body.classList.remove('e-bigger');
    } else {
        document.body.classList.add('e-bigger');
    }
    setResponsiveElement.querySelector('#' + str).classList.add('active');
}
/**
 * load theme on page loading
 */
function loadTheme(theme: string): void {
    theme = themesToRedirect.indexOf(theme) !== -1 ? 'tailwind3' : theme;
    theme = theme.includes('bootstrap5') ? theme.replace('bootstrap5', 'bootstrap5.3') : theme;//for bootstrap only we have 5.3 .css fils so we changes it to get css file
    let body: HTMLElement = document.body;
    if (body.classList.length > 0) {
        for (let themeItem of themeCollection) {
            body.classList.remove(themeItem);
            body.classList.remove(themeItem + '-dark');
        }
    }
    body.classList.add(theme);//add theme
    if (theme.includes("-dark")) {
        body.classList.add("e-dark-mode");//if dark theme is given
    }
    if (darkIgnore.indexOf(theme) !== -1) {
        themeDarkButton.style.display = "none";
        document.getElementById("mobiledarkswitch")!.style.display = "none";
    }
    if (!isMobile) {
        if (!theme.includes('-dark')) {
            darkButton.innerHTML = "DARK";
            document.getElementById("light-icon")!.style.display = "none";
            document.getElementById("dark-icon")!.style.display = "inline-block";
            themeList.querySelector('.active')!.classList.remove('active');
            theme == 'bootstrap5.3' ? themeList.querySelector('#bootstrap5').classList.add('active') :
                themeList.querySelector('#' + theme)!.classList.add('active');
        }
        else {
            darkButton.innerHTML = "LIGHT";
            document.getElementById("dark-icon")!.style.display = "none";
            document.getElementById("light-icon")!.style.display = "inline-block";
            themeList.querySelector('.active')!.classList.remove('active');
            theme == 'bootstrap5.3-dark' ? themeList.querySelector('#bootstrap5').classList.add('active') :
                themeList.querySelector('#' + theme.replace('-dark', ""))!.classList.add('active');
        }
    }
    let doc: HTMLFormElement = <HTMLFormElement>document.getElementById('themelink');
    doc.setAttribute('href', './styles/' + theme + '.css');
    let ajax: Ajax = new Ajax('./styles/' + theme + '.css', 'GET', true);
    ajax.send().then((result: any) => {
        selectedTheme = theme;
        selectedTheme = selectedTheme === "bootstrap5.3" ? 'bootstrap5' : selectedTheme === "bootstrap5.3-dark" ? "bootstrap5-dark" : selectedTheme;
        //renderleftpane 
        renderLeftPaneComponents();
        renderSbPopups();
        bindEvents();
        // add routing
        processDeviceDependables();
        addRoutes(<Controls[]>samplesList);
        routeDefault();
        //setSbLink();
        if (isTablet && isLeftPaneOpen()) {
            toggleLeftPane();
        }
        (elasticlunr as any).clearStopWords();
        searchInstance = (elasticlunr as any).Index.load((searchJson as any).default || searchJson);
        hasher.initialized.add(parseHash);
        hasher.changed.add(parseHash);
        hasher.init();
        if(reloadPageForRedirection)
            {
            window.location.reload();
        }
    });
}
/**
 * Mobile Overlay 
 */

function removeMobileOverlay(): void {
    select('.sb-mobile-overlay').classList.add('sb-hide');
}
function isLeftPaneOpen(): boolean {
    return sidebar.isOpen;
}
function isVisible(elem: string): boolean {
    return !select(elem).classList.contains('sb-hide');
}
/**
 * left pane toggle function
 */
function setLeftPaneHeight(): void {
    let leftPane: HTMLElement = select('.sb-left-pane') as HTMLElement;
    leftPane.style.height = isMobile ? (document.body.offsetHeight + 'px') : '';
}

function toggleLeftPane(): void {
    let reverse: boolean = sidebar.isOpen;
    select('#left-sidebar').classList.remove('sb-hide');
    leftToggle.setAttribute('aria-expanded', (!reverse).toString());
    if (!reverse) {
        leftToggle.classList.add('toggle-active');
    } else {
        leftToggle.classList.remove('toggle-active');
    }
    if (sidebar) {
        reverse = sidebar.isOpen;
        if (reverse) {
            sidebar.hide();
        } else {
            sidebar.show();
        }
    }
}

function cusResize() {
    let event: Event;
    if (typeof (Event) === 'function') {
        event = new Event('resize');
    } else {
        event = document.createEvent('Event');
        event.initEvent('resize', true, true);
    }
    window.dispatchEvent(event);
}


/**
 * Mobile Right pane toggle functions
 */
function toggleRightPane(): void {
    select('#right-sidebar').classList.remove('sb-hide');
    themeDropDown.index = themeCollection.indexOf(selectedTheme);
    if (isMobile) {
        settingsidebar.toggle();
    }
}
function viewMobilePrefPane(): void {
    select('.sb-mobile-prop-pane').classList.add('sb-hide');
    select('.sb-mobile-preference').classList.remove('sb-hide');
    toggleRightPane();
}
function viewMobilePropPane(): void {
    select('.sb-mobile-preference').classList.add('sb-hide');
    select('.sb-mobile-prop-pane').classList.remove('sb-hide');
    toggleRightPane();
}
/**
 * left pane samples switcher functions start
 */
function getSampleList(): Controls[] | { [key: string]: Object }[] {
    if (Browser.isDevice) {
        //  (select('.copy-tooltip') as HTMLElement).style.display = 'none';
        let tempList: Controls[] = <Controls[]>extend([], samplesJSON.samplesList);
        let sampleList: any = [];
        for (let temp of tempList) {
            if (temp.hideOnDevice == true) {
                continue;
            }
            let data: DataManager = new DataManager((temp as any).samples);
            temp.samples = <Samples[]>data.executeLocal(new Query().where('hideOnDevice', 'notEqual', true));
            sampleList = sampleList.concat(temp);
        }
        return sampleList;
    }
    return samplesJSON.samplesList;
}

function renderLeftPaneComponents(): void {
    samplesTreeList = getTreeviewList(samplesList);
    let sampleTreeView: TreeView = new TreeView(
        {
            fields: {
                dataSource: samplesTreeList, id: 'id', parentID: 'pid',
                text: 'name', hasChildren: 'hasChild', htmlAttributes: 'url'
            },
            selectedNodes: getDocumentLibraryNodeIds(),
            nodeClicked: controlSelect,
            nodeTemplate: '<div><span class="tree-text">${name}</span>' +
                '${if(type === "update")}<span class="e-badge sb-badge e-samplestatus ${type} tree tree-badge">Updated</span>' +
                '${else}${if(type)}<span class="e-badge sb-badge e-samplestatus ${type} tree tree-badge">${type}</span>${/if}${/if}</div>'
        },
        '#controlTree');
    
    let initialComponent = location.hash.split('/')[2] || 'pdfviewer';
    let controlList: ListView = new ListView(
        {
            dataSource: controlSampleData[initialComponent] || controlSampleData.pdfviewer,
            fields: { id: 'uid', text: 'name', groupBy: 'category', htmlAttributes: 'data' },
            select: controlSelect,
            template: '<div class="e-text-content ${if(type)}e-icon-wrapper${/if}"> <span class="e-list-text">${name}' +
                '</span>${if(type === "update")}<span class="e-badge sb-badge e-samplestatus ${type}">Updated</span>' +
                '${else}${if(type)}<span class="e-badge sb-badge e-samplestatus ${type}">${type}</span>${/if}${/if}' +
                '${if(directory)}<div class="e-icons e-icon-collapsible"></div>${/if}</div>',
            groupTemplate: '${if(items[0]["category"])}<div class="e-text-content">' +
                '<span class="e-list-text">${items[0].category}</span>' +
                '</div>${/if}',
            actionComplete: setSelectList
        },
        '#controlList');

    // Hide the control tree and show the samples list
    let controlTree = select('#controlTree') as HTMLElement;
    let controlSamples = select('#controlSamples') as HTMLElement;
    
    if (controlTree && controlSamples) {
        controlTree.style.display = 'none';
        controlSamples.style.display = '';
        updateAllControlsButton();
    }
}

function getTreeviewList(list: any[]): Controls[] | { [key: string]: Object }[] {
    let id: number;
    let pid: number;
    let tempList: any[] = [];
    let category: string = '';
    for (let i: number = 0; i < list.length; i++) {
        if (category !== list[i].category) {
            category = list[i].category;
            tempList = tempList.concat({ id: i + 1, name: list[i].category, hasChild: true, expanded: true });
            pid = i + 1;
            id = pid;
        }
        id += 1;
        tempList = tempList.concat(
            {
                id: id,
                pid: pid,
                name: list[i].name,
                type: list[i].type,
                url: {
                    'data-path': '/' + list[i].directory + '/' + list[i].samples[0].url + '.html',
                    'control-name': list[i].directory,
                }
            });
        controlSampleData[list[i].directory] = getSamples(list[i].samples);
    }
    return tempList;
}

function getSamples(samples: any): any {
    let tempSamples: any = [];
    for (let i: number = 0; i < samples.length; i++) {
        tempSamples[i] = samples[i];
        tempSamples[i].data = { 'sample-name': samples[i].url, 'data-path': '/' + samples[i].dir + '/' + samples[i].url + '.html' };
    }
    return tempSamples;
}

function showAllControls(): void {
    const controlTree: HTMLElement = document.getElementById('controlTree');
    const controlList: HTMLElement = document.getElementById('controlList');
    const leftPane: Element = document.querySelector('.sb-left-pane');

    if (controlTree) {
        controlTree.querySelectorAll('[control-name], .e-list-item.e-level-1').forEach((item: Element) => {
            item.classList.remove('sdk-hidden', 'sdk-parent-hidden');
        });
    }
    if (leftPane) {
        leftPane.classList.remove('sdk-filter-active');
    }
    if (controlList) {
        controlList.querySelectorAll('.e-list-item, .e-list-group-item').forEach((item: Element) => {
            item.classList.remove('sdk-hidden', 'sdk-sample-hidden', 'sdk-group-hidden');
        });
    }
    selectDocumentLibraryControl();
    if (controlTree && controlTree.style.display === 'none') {
        showHideControlTree();
    }
}

function getDocumentLibraryNodeIds(): string[] {
    const controlName: string = getCleanHash().split('/')[2];
    if (documentLibraryControls.indexOf(controlName) === -1) {
        return [];
    }
    const selectedControl: any = samplesTreeList.find((item: any) => item.url && item.url['control-name'] === controlName);
    return selectedControl ? [String(selectedControl.id)] : [];
}

function selectDocumentLibraryControl(): void {
    const treeElement: any = document.getElementById('controlTree');
    const treeView: TreeView = treeElement.ej2_instances[0] as TreeView;
    treeView.selectedNodes = getDocumentLibraryNodeIds();
    treeView.dataBind();
}

function updateAllControlsButton(): void {
    const button: HTMLElement = document.getElementById('sb-left-back');
    const controlTree: HTMLElement = document.getElementById('controlTree');
    const controlSamples: HTMLElement = document.getElementById('controlSamples');
    const controlName: string = getCleanHash().split('/')[2] || 'pdfviewer';
    const isDocumentLibrarySample: boolean = documentLibraryControls.indexOf(controlName) !== -1;
    const isSampleListVisible: boolean = controlTree.style.display === 'none';
    const isVisible: boolean = isDocumentLibrarySample && isSampleListVisible;

    button.classList.toggle('sb-document-library-back-visible', isVisible);
    button.setAttribute('aria-hidden', isVisible ? 'false' : 'true');
    button.tabIndex = isVisible ? 0 : -1;
    controlSamples.classList.toggle('sb-document-library-samples', isVisible);
}

function controlSelect(arg: any): void {
    const selectedElement: HTMLElement = (arg.node || arg.item) as HTMLElement;

    if (!selectedElement) {
        return;
    }
    const path: string = selectedElement.getAttribute('data-path');
    const selectedControl: string = selectedElement.getAttribute('control-name');
    const currentControl: string = getCleanHash().split('/')[2];
    const currentPath: string = '/' + getCleanHash().split('/').slice(2).join('/');

    /*
     * This behavior applies only to Document Library controls:
     * PDF, Excel, Word, and PowerPoint.
     *
     * If the user selects the currently active Document Library control
     * again from All Controls, reopen its sample list without navigating
     * to its default sample.
     */
    const isDocumentLibraryControl: boolean = documentLibraryControls.indexOf(selectedControl) !== -1;

    const isCurrentControlSelectedAgain: boolean = isDocumentLibraryControl && selectedControl === currentControl;

    if (isCurrentControlSelectedAgain) {
        /*
         * Preserve the current hash so setSelectList() continues to
         * select the currently active sample.
         */
        window.hashString = getCleanHash();
        /*
         * Switch from the All Controls tree to the sample list of the
         * currently active Document Library control.
         */
        controlListRefresh(selectedElement);
        return;
    }

    /*
     * Existing navigation behavior:
     * When another control is selected, navigate to that control's
     * default sample.
     */
    if (path) {
        controlListRefresh(selectedElement);
        if (path !== currentPath) {
            sampleOverlay();
            let theme: string = getCleanHash().split('/')[1] || getThemeDefault();
            // Preserve the room-id query only when the destination is the collaborative-editing sample.
            const targetHash: string = '#/' + theme + path;
            const preserveQuery: string = isCollaborativeTarget(targetHash) ? getHashQuery() : '';
            const finalHash: string = buildHashWithQuery(targetHash, preserveQuery);
            // Moving away from the collab sample: drop the cached room id so a fresh one is
            // generated and written to the URL the next time the user enters collab.
            clearCollabRoomIdIfLeaving(targetHash);
            if (arg.item && ((isMobile && !select('#left-sidebar').classList.contains('sb-hide')) ||
                ((isTablet || (Browser.isDevice && isPc)) && isLeftPaneOpen()))) {
                toggleLeftPane();
            }
            window.hashString = finalHash;
            setTimeout(() => {
                location.hash = finalHash;
            }, 600);
        }
    }
}

function controlListRefresh(ele: Element): void {
    let samples: any = controlSampleData[ele.getAttribute('control-name')];
    if (samples) {
        let listView: ListView = (select('#controlList') as any).ej2_instances[0];
        listView.dataSource = samples;
        showHideControlTree();
    }
}

function showHideControlTree(): void {
    let controlTree: HTMLElement = select('#controlTree') as HTMLElement;
    let controlList: HTMLElement = select('#controlSamples') as HTMLElement;
    let reverse: boolean = (select('#controlTree') as HTMLElement).style.display === 'none';
    reverse ? viewSwitch(controlList, controlTree, reverse) : viewSwitch(controlTree, controlList, reverse);
}

function viewSwitch(from: HTMLElement, to: HTMLElement, reverse: boolean): void {
    let anim: Animation = new Animation({ duration: 500, timingFunction: 'ease' });
    let controlTree: HTMLElement = select('#controlTree') as HTMLElement;
    let controlList: Element = select('#controlList');
    controlTree.style.overflowY = 'hidden';
    controlList.classList.remove('e-view');
    controlList.classList.remove('sb-control-list-top');
    controlList.classList.add('sb-adjust-juggle');
    to.style.display = '';
    anim.animate(from, {
        name: reverse ? 'SlideRightOut' : 'SlideLeftOut', end: (): void => {
            controlTree.style.overflowY = 'auto';
            from.style.display = 'none';
            controlList.classList.add('e-view');
            controlList.classList.add('sb-control-list-top');
            controlList.classList.remove('sb-adjust-juggle');
            updateAllControlsButton();
        }
    });
    anim.animate(to, { name: reverse ? 'SlideLeftIn' : 'SlideRightIn' });
}

function syncSampleSelection(): void {
    const [, , control, page] = getCleanHash().split('/');
    const sample: string = (page || '').replace('.html', '');
    const list: ListView = (select('#controlList') as any)?.ej2_instances?.[0];

    if (!list || !sample || !controlSampleData[control]) {
        return;
    }

    list.dataSource = controlSampleData[control];
    list.dataBind();

    requestAnimationFrame(() => {
        const ele: Element = select(`[sample-name="${sample}"]`);
        if (ele) {
            list.selectItem(ele);
        }
    });
}
function setSelectList(): void {
    let hString: string = window.hashString || getCleanHash();
    let hash: string[] = hString.split('/');
    let list: ListView = (select('#controlList') as any).ej2_instances[0];
    let control: Element = select('[control-name="' + hash[2] + '"]');
    const eles = document.querySelectorAll('#controlList .e-list-item.e-level-1');
    for (const ele of eles as any) {
        ele.tabIndex = 0;
    }
    if (control) {
        let data: any = list.dataSource;
        let samples: any = controlSampleData[control.getAttribute('control-name')];
        if (JSON.stringify(data) !== JSON.stringify(samples)) {
            list.dataSource = samples;
            list.dataBind();
        }
        let selectSample: Element = select('[sample-name="' + hash.slice(-1)[0].split('.html')[0] + '"]');
        if (selectSample) {
            if ((select('#controlTree') as HTMLElement).style.display !== 'none') {
                showHideControlTree();
            }
            list.selectItem(selectSample);
            selectSample.scrollIntoView({ block: "nearest" })
        }
    } else {
        showHideControlTree();
        list.selectItem(select('[sample-name="grid-overview"]'));
    }
    selectDocumentLibraryControl();
    updateAllControlsButton();
}
/**
 * Sample Navigation
 */
function toggleButtonState(id: string, state: boolean): void {
    let mobileEle: HTMLButtonElement = <HTMLButtonElement>document.getElementById('mobile-' + id);
    mobileEle.disabled = state;
    if (state) {
        mobileEle.classList.add('e-disabled');
    } else {
        mobileEle.classList.remove('e-disabled');
    }
}
/**
 * Routing functions
 */

function setPropertySectionHeight(): void {
    let propertypane: HTMLElement = <any>select('.property-section');
    let ele: HTMLElement = <any>document.querySelector('.control-section');
    if (ele && propertypane) {
        ele.classList.add('sb-property-border');
    } else {
        ele.classList.remove('sb-property-border');
    }
}

function routeDefault(): void {
    crossRoads.addRoute('', () => {
        const defaultRoute: string = isDocumentLibraryWorkspace()
            ? (defaultSamples['pdf'] || 'pdf/default.html')
            : 'pdfviewer/default.html';
        window.location.href = '#/' + selectedTheme + '/' + defaultRoute;
        isInitRedirected = true;
    });
    crossRoads.bypassed.add((request: string) => {
        // Strip any embedded ?id=... from the request before parsing.
        const cleanRequest: string = request.indexOf('?') > -1 ? request.substring(0, request.indexOf('?')) : request;
        let hash: string[] = cleanRequest.split('.html')[0].split('/');
        if (samplePath.indexOf(hash.slice(1).join('/')) === -1) {
            const fallbackRoute: string = isDocumentLibraryWorkspace()
                ? (defaultSamples['pdf'] || defaultSamples[hash[1]] || 'pdf/default.html')
                : (defaultSamples[hash[1]] || 'pdfviewer/default.html');
            location.hash = '#/' + hash[0] + '/' + fallbackRoute;
            isInitRedirected = true;
            reloadPageForRedirection=true;
        }
    });
}
function destroyControls(): void {
    const doControls = [
        "Chart", "3D Chart", "3D Circular Chart", "Stock Chart", "Arc Gauge", "Circular Gauge",
        "Diagram", "HeatMap Chart", "Linear Gauge", "Maps", "Range Selector", "Smith Chart",
        "Barcode", "Sparkline Charts", "TreeMap", "Bullet Chart"
    ];
    const elementList: HTMLElement[] = selectAll('.e-control', document.getElementById('control-content'));
    for (const control of elementList) {
        const ej2Instances: any[] = (control as any).ej2_instances;
        if (ej2Instances) {
            for (const instance of ej2Instances) {
                const controlType = instance.getModuleName?.();  
                if (
                    (!controlType ||
                        !doControls.some(item => item.toLowerCase() === controlType.toLowerCase())) && themeSwitched
                ) {// Skip if not in the doControls list
                    themeSwitched = false;
                    continue;
                }
                if (instance.element && document.contains(instance.element)) {
                    (instance as DestroyMethod).destroy();
                }
                themeSwitched=false;
            }
        }
    }
}


function loadScriptfile(path: string): Promise<Object> {
    let scriptEle: HTMLScriptElement = <HTMLScriptElement>document.querySelector('script[src="' + path + '"]');
    let doFun: Function;
    let p2: Promise<Object> = new Promise((resolve: Function, reject: Function) => {
        doFun = resolve;
    });
    if (!scriptEle) {
        scriptEle = document.createElement('script');
        scriptEle.setAttribute('type', 'text/javascript');
        scriptEle.setAttribute('src', path);
        scriptEle.onload = <() => void>doFun;
        if (typeof scriptEle !== 'undefined') {
            document.getElementsByTagName('head')[0].appendChild(scriptEle);
        }
    } else {
        doFun();
    }
    return p2;
}
function getExecFunction(sample: string): Function {
    if ((<Object>execFunction).hasOwnProperty(sample)) {
        return <Function>execFunction[sample];
    } else {
        return execFunction[sample] = (window as any).default;
    }
}
function errorHandler(error: string): void {
    document.getElementById('control-content').innerHTML = error ? error : 'Not Available';
    select('#control-content').classList.add('error-content');
    removeOverlay();
}
function plunker(results: string): void {
    let plnkr: { [key: string]: Object } = JSON.parse(results);
    let prevForm: Element = select('#stack-form');
    if (prevForm) {
        detach(prevForm);
    }
    let form: HTMLFormElement = <HTMLFormElement>createElement('form');
    let res: string = 'https://stackblitz.com/run';
    form.setAttribute('action', res);
    form.setAttribute('method', 'post');
    form.setAttribute('target', '_blank');
    form.id = 'stack-form';
    form.style.display = 'none';
    document.body.appendChild(form);
    let plunks: string[] = Object.keys(plnkr);
    for (let x: number = 0; x < plunks.length; x++) {
        createStackInput((plunks[x] === 'package.json' ? 'project[dependencies]' : 'project[files][' + plunks[x] + ']'), plnkr[plunks[x]] as string, form);
    }
    createStackInput('project[template]', 'typescript', form);
    createStackInput('project[description]', 'Essential JS 2 Sample', form);
    createStackInput('project[settings]', '{"compile":{"clearConsole":true}}', form);
}

function createStackInput(name: string, value: string, form: HTMLFormElement): void {
    let input: HTMLElement = createElement('input');
    input.setAttribute('type', 'hidden');
    input.setAttribute('name', name);
    input.setAttribute('value', value.replace(/{{theme}}/g, selectedTheme).replace(/{{ripple}}/,
        (selectedTheme.indexOf('material') !== -1) ? 'import { enableRipple } from \'@syncfusion/ej2-base\';\nenableRipple(true);\n' : ''));
    form.appendChild(input);
}
function addSampleList(samplesList: Controls[]): void {
    samplesAr=[];
    for (let node of samplesList) {
        defaultSamples[node.directory] = node.directory + '/' + node.samples[0].url + '.html';
        const dataManager: DataManager = new DataManager((node as any).samples);
        const samples: Samples[] = <Samples[]>dataManager.executeLocal(new Query().sortBy('order', 'ascending'));
        for (let subNode of samples) {
            const control: string = node.directory;
            const sample: string = subNode.url;
            samplePath = samplePath.concat(control + '/' + sample);
            const selectedTheme: string = getCleanHash().split('/')[1] || getThemeDefault();
            const urlString: string = '/' + selectedTheme + '/' + control + '/' + sample + '.html';
            samplesAr.push('#' + urlString);
        }
    }
}
// tslint:disable-next-line:max-func-body-length
function addRoutes(samplesList: Controls[]): void {
    for (let node of samplesList) {
        defaultSamples[node.directory] = node.directory + '/' + node.samples[0].url + '.html';
        let dataManager: DataManager = new DataManager((node as any).samples);
        let samples: Samples[] & { [key: string]: Object }[] = <Samples[] & { [key: string]: Object }[]>
            dataManager.executeLocal(new Query().sortBy('order', 'ascending'));
        for (let subNode of samples) {
            let control: string = node.directory;
            let sample: string = subNode.url;
            samplePath = samplePath.concat(control + '/' + sample);
            let sampleName: string = node.name + ' / ' + ((node.name !== subNode.category) ?
                (subNode.category + ' / ') : '') + subNode.name;
            let selectedTheme: string = getCleanHash().split('/')[1] ? getCleanHash().split('/')[1] : getThemeDefault();
            let urlString: string = '/' + selectedTheme + '/' + control + '/' + sample + '.html';
            samplesAr.push('#' + urlString);
            // tslint:disable-next-line:max-func-body-length
            crossRoads.addRoute(urlString, () => {
                let controlID: string = node.uid;
                let sampleID: string = subNode.uid;
                window.hashString = getCleanHash();
                syncSampleSelection();
                (document.getElementById('open-plnkr') as any).disabled = true;
                let openNew: HTMLFormElement = (select('#openNew') as HTMLFormElement);
                if (openNew) {
                    let baseHref: string = location.href.split('#')[0];
                    const suffix: string = 'index.html';
                    if (baseHref && baseHref.endsWith(suffix)) { // Check if it ends with 'index.html' and remove it
                        baseHref = baseHref.substring(0, baseHref.length - suffix.length);
                    }
                    openNew.href = baseHref + node.directory + '/' + subNode.url + '/index.html';
                }
                setSbLink();
                // select('#switch').classList.remove('hidden');
                //document.getElementById('source-panel').style.display = 'block';
                // .href =
                //     location.href.split('#')[0] + 'samples/' + node.directory + '/' + subNode.url + '/index.html';
                let sourcePromise: Array<Promise<Ajax>> = [];
                let sObj: any[] = [];
                sourcePromise.push((new Ajax('src/' + control + '/' + sample + '.ts', 'GET', true)).send());
                sObj.push({
                    header: { text: sample + '.ts' },
                    data: '',
                    content: sample + '.ts'
                });
                sourcePromise.push((new Ajax('src/' + control + '/' + sample + '.html', 'GET', true)).send());
                sObj.push({
                    header: { text: sample + '.html' },
                    data: '',
                    content: sample + '.html'
                });
                if (subNode.sourceFiles) {
                    sourcePromise = [];
                    sObj = [];
                    let sourcefiles: any = subNode.sourceFiles;
                    for (let sfile of sourcefiles) {
                        let spromise: Promise<Ajax> = (new Ajax(sfile.path, 'GET', true)).send();
                        sourcePromise.push(spromise);
                        sObj.push({
                            header: { text: sfile.displayName },
                            data: '',
                            content: sfile.displayName
                        });
                    }
                }
                let content: any;
                Promise.all(sourcePromise).then((results: Object[]): void => {
                    results.forEach((value, index) => {
                        let srcobj = sObj[index];
                        if (srcobj.content.indexOf('.html') > 0) {
                            content = getStringWithOutDescription(value.toString(), /(\'|\")description/g);
                            content = getStringWithOutDescription(content.toString(), /(\'|\")action-description/g)
                        }
                        let defRegex: RegExp = /(this.|export |\(window as any\).)default (= |)\(\)(: void|) => {/g;
                        let resValue: string = value.toString().replace(defRegex, '');
                        resValue = resValue.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
                        var lInd = resValue.lastIndexOf('};');
                        resValue = resValue.substring(0, lInd) + resValue.substring(lInd + 2);
                        content = srcobj.content.indexOf('.html') > 0 ? content.replace(/@section (ActionDescription|Description){[^}]*}/g, '').replace(/&/g, '&amp;')
                            .replace(/"/g, '&quot;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;') : resValue;

                        sObj[index].data = content;
                    });
                    sourceTabItems = sObj;
                });
                let ajaxHTML: Ajax = new Ajax('src/' + control + '/' + sample + '.html', 'GET', true);
                let p1: Promise<Ajax> = ajaxHTML.send();
                let p2: Promise<Object> = loadScriptfile('src/' + control + '/' + sample + '.js');
                /**
                 * sample header
                 */
                if (sampleNameElement) {
                    sampleNameElement.innerHTML = node.name;
                    sampleNameElement.setAttribute('title', node.name);
                }

                /**
                 * BreadCrumb
                 */
                contentTab.selectedItem = 0;
                let title: HTMLElement = document.querySelector('title');
                title.innerHTML = node.name + ' · ' + subNode.name + ' · Essential JS 2 · Syncfusion ';
               
                // Only try to load -stack.json for controls that are not ai-* or are ai-assistview
                if (!(control.startsWith('ai-') || ((control === 'spreadsheet' || control === 'document-editor') && sample.startsWith('ai-'))) || control === 'ai-assistview') {
                    let plunk: Ajax = new Ajax('src/' + control + '/' + sample + '-stack.json', 'GET', true);
                    let p3: Promise<Ajax> = plunk.send();
                    p3.then((result: Object) => {
                        (document.getElementById('open-plnkr') as any).disabled = false;
                        plunker(<string>result);
                    }, () => {
                        /* StackBlitz payload is optional */
                    });
                }
                Promise.all([
                    p1,
                    p2
                ]).then((results: Object[]): void => {
                    let htmlString: string = results[0].toString();
                    destroyControls();
                    currentControlID = controlID;
                    currentSampleID = sampleID;
                    currentControl = node.directory;
                    addSampleList(<Controls[]>samplesList);
                    let curIndex: number = samplesAr.indexOf(getCleanHash());
                    let samLength: number = samplesAr.length - 1;
                    if (curIndex === samLength) {
                        toggleButtonState('next-sample', true);
                    } else {
                        toggleButtonState('next-sample', false);
                    }
                    if (curIndex === 0) {
                        toggleButtonState('prev-sample', true);
                    } else {
                        toggleButtonState('prev-sample', false);
                    }
                    select('#control-content').classList.remove('error-content');
                    document.getElementById('control-content').innerHTML = htmlString;
                    let controlEle: Element = document.querySelector('.control-section');
                    let controlString: string = controlEle.innerHTML;
                    controlEle.innerHTML = '';
                    controlEle.appendChild(createElement('div', { className: 'control-wrapper', innerHTML: controlString }));
                    renderPropertyPane('#property');
                    renderDescription();
                    renderActionDescription();
                    //document.getElementsByClassName('sample-name')[0].innerHTML = sampleName;
                    let htmlCode: HTMLElement = createElement('div', { innerHTML: htmlString });
                    let description: Element = htmlCode.querySelector('#description');
                    if (description) {
                        detach(description);
                    }
                    let actionDesc: Element = htmlCode.querySelector('#action-description');
                    if (actionDesc) {
                        detach(actionDesc);
                    }
                    getExecFunction(control + sample)();
                    window.navigateSample();
                    //select('.sb-loading').classList.add('hidden');
                    //document.body.classList.remove('sb-overlay');
                    //select('#source-panel').classList.remove('hidden');
                    isExternalNavigation = defaultTree = false;
                    setPropertySectionHeight();
                    removeOverlay();
                    let mobilePropPane: Element = select('.sb-mobile-prop-pane .property-section');
                    if (mobilePropPane) {
                        detach(mobilePropPane);
                    }
                    let propPanel: Element = select('#control-content .property-section');
                    if (isMobile) {
                        if (propPanel) {
                            select('.sb-mobile-setting').classList.remove('sb-hide');
                            select('.sb-mobile-prop-pane').appendChild(propPanel);
                        } else {
                            select('.sb-mobile-setting').classList.add('sb-hide');
                        }
                    }
                });
            });
        }
    }
    let isTempLocaion: string;
    const cleanLocHash: string = getCleanHash();
    if(cleanLocHash.indexOf('.html') === -1) {
        isTempLocaion = cleanLocHash + ".html";
    } else {
        isTempLocaion = cleanLocHash;
    }
    if(Browser.isDevice)
        {
        if(cleanLocHash && cleanLocHash !== "" && samplesAr.indexOf(isTempLocaion) == -1) {
            let toastObj: Toast = new Toast({
                position: {
                    X: 'Right'
                }
            });
            toastObj.appendTo('#sb-home');
            setTimeout(
                () => {
                    toastObj.show({
                        content: `${cleanLocHash.split('/')[2]} component not supported in mobile device`
                    });
                }, 200);
        }
    }
}
function removeOverlay(): void {
    document.body.setAttribute('aria-busy', 'false');
    sbContentOverlay.classList.add('sb-hide');
    sbRightPane.classList.remove('sb-right-pane-overlay');
    sbHeader.classList.remove('sb-right-pane-overlay');
    mobNavOverlay(false);
    if (!sbBodyOverlay.classList.contains('sb-hide')) {
        sbBodyOverlay.classList.add('sb-hide');
    }
    if (!isMobile) {
        sbRightPane.scrollTop = 0;
    } else {
        sbRightPane.scrollTop = 74;
    }
    if(cultureDropDown.value !== 'en') {
        changeRtl({
            locale: cultureDropDown.value,
            enableRtl: cultureDropDown.value === 'ar',
            currencyCode: currencyDropDown.value
        });
    }

}

function sampleOverlay(): void {
    document.body.setAttribute('aria-busy', 'true');
    sbHeader.classList.add('sb-right-pane-overlay');
    sbRightPane.classList.add('sb-right-pane-overlay');
    mobNavOverlay(true);
    sbContentOverlay.classList.remove('sb-hide');
}

function mobNavOverlay(isOverlay: boolean): void {
    if (Browser.isDevice) {
        let mobileFoorter: HTMLElement = <HTMLElement>select('.sb-mobilefooter');
        if (isOverlay) {
            mobileFoorter.classList.add('sb-right-pane-overlay');
        } else {
            mobileFoorter.classList.remove('sb-right-pane-overlay');
        }
    }
}
function overlay(): void {
    sbHeader.classList.add('sb-right-pane-overlay');
    sbBodyOverlay.classList.remove('sb-hide');
}

function checkSampleLength(directory: string): boolean {
    let data: DataManager = new DataManager(samplesList as any);
    let controls: Controls[] = <Controls[]>data.executeLocal(new Query().where('directory', 'equal', directory));
    return controls.length && controls[0].samples.length > 1;
}

function isDocumentLibraryWorkspace(): boolean {
    return (location.pathname || '').indexOf('EJ2_Document_Library') !== -1;
}

function parseHash(newHash: string, oldHash: string): void {
    // hasher passes the raw value after '#'. Strip any embedded query (e.g. ?id=...)
    // so route resolution and control lookup aren't confused by the collaborative-editing room id.
    const cleanNewHash: string = newHash.indexOf('?') > -1 ? newHash.substring(0, newHash.indexOf('?')) : newHash;
    let newTheme: string = cleanNewHash.split('/')[0];
    let control: string = cleanNewHash.split('/')[1];
    let baseNewTheme: string = newTheme.replace('-dark', '');
    let baseOldTheme: string = selectedTheme.replace('-dark', '');
    let componentsToAddRoutes= ["Chart", "3D Chart", "3D Circular Chart", "Stock Chart", "Arc Gauge", "Circular Gauge", "Diagram", "HeatMap Chart", "Linear Gauge", "Maps", "Range Selector", "Smith Chart", "Barcode", "Sparkline Charts", "TreeMap", "Bullet Chart"];
    if (baseNewTheme !== baseOldTheme && themeCollection.indexOf(newTheme) !== -1) {//only reload if the base theme is diff
            setThemeDefault(newTheme);
            location.reload();
        }
    if(baseNewTheme==baseOldTheme &&newTheme !== selectedTheme && themeCollection.indexOf(newTheme) !== -1){
        changeBodyClass(newTheme);//affect the body class   
         if (componentsToAddRoutes.some(item => item.toLowerCase() === String(control).toLowerCase())){
            addRoutes(<Controls[]>samplesList);

        } else {
            addSampleList(<Controls[]>samplesList); 
            return;
        }
    }else{
        addRoutes(<Controls[]>samplesList);
    }
    if ( componentsToAddRoutes.some(item => item.toLowerCase() === String(control).toLowerCase())){
             addRoutes(<Controls[]>samplesList);
                }
    samplesJSON.skipCommonChunk.splice(0, samplesJSON.skipCommonChunk.length, ...((window as any).sampleSkip || []));
    if (cleanNewHash.length && !select('#' + control + '-common') && checkSampleLength(control) &&
        samplesJSON.skipCommonChunk.indexOf(control) === -1) {
        let scriptElement: HTMLScriptElement = document.createElement('script');
        scriptElement.src = 'src/' + control + '/common.js';
        scriptElement.id = control + '-common';
        scriptElement.type = 'text/javascript';
        scriptElement.onload = () => {
          crossRoads.parse(cleanNewHash);
        };
        document.getElementsByTagName('head')[0].appendChild(scriptElement);
                    } else {
      crossRoads.parse(cleanNewHash);
                    }
                }
function getSourceTabHeader(index: number): Element {
    return document.querySelectorAll('.sb-source-code-section>.e-tab-header .e-tab-text')[index];
}
function processDeviceDependables(): void {
    const desktopSettings = select('.sb-desktop-setting') as HTMLElement;
    if (!desktopSettings) {
        return;
    }

    const hashParts: string[] = (window.location.hash || '').split('/');
    const controlName: string = hashParts[2] || '';
    const sampleName: string = (hashParts[3] || '').replace('.html', '');
    const aiControlRegex: RegExp = /\b(?:ai-(?!assistview\b)[a-z-]+|[a-z-]*smart[a-z-]*|[a-z-]*summariz[a-z-]*)\b/i;
    const isAISample: boolean = aiControlRegex.test(controlName) || aiControlRegex.test(sampleName);

    if (Browser.isDevice || isAISample) {
        desktopSettings.classList.add('sb-hide');
        desktopSettings.style.display = 'none';
    } else {
        desktopSettings.classList.remove('sb-hide');
        desktopSettings.style.display = '';
    }
}
/*
 * left pane functions end
 */
/*
 * Tab hide on intial load
 */
function checkTabHideStatus(): void {
    if (!intialLoadCompleted) {
        intialLoadCompleted = true;
    }
}
function getStringWithOutDescription(code: string, descRegex: RegExp): string {
    let lines: string[] = code.split('\n');
    let desStartLine: number = null;
    let desEndLine: number = null;
    let desInsideDivCnt: number = 0;
    for (let i: number = 0; i < lines.length; i++) {
        let curLine: string = lines[i];
        if (desStartLine) {
            if (/<div/g.test(curLine)) {
                desInsideDivCnt = desInsideDivCnt + 1;
            }
            if (desInsideDivCnt && /<\/div>/g.test(curLine)) {
                desInsideDivCnt = desInsideDivCnt - 1;
            } else if (!desEndLine && /<\/div>/g.test(curLine)) {
                desEndLine = i + 1;
            }
        }
        if (descRegex.test(curLine)) {
            desStartLine = i;
        }
    }
    if (desEndLine && desStartLine) {
        lines.splice(desStartLine, desEndLine - desStartLine);
    }
    return lines.join('\n');
}
/**
 * init function
 */
function loadJSON(): void {
    /**
     * Mouse or touch setting
     */
    let switchText: string = localStorage.getItem('ej2-switch') || 'mouse';
    if (Browser.isDevice || window.screen.width <= 850) {
        switchText = 'touch';
    }
    /**
     * Left Pane Height Setting
     */
    setLeftPaneHeight();
    /**
     * Mobile View
     */
    if (isMobile) {
        select('.sb-left-footer-links').appendChild(select('.sb-footer-left'));
        select('#left-sidebar').classList.add('sb-hide');
        leftToggle.classList.remove('toggle-active');
    }
    /**
     * Tab View
     */
    if (isTablet || (Browser.isDevice && isPc)) {
        leftToggle.classList.remove('toggle-active');
        select('.sb-right-pane').classList.add('control-fullview');
    }
    overlay();
    changeMouseOrTouch(switchText);
    enableRipple(selectedTheme.indexOf('material') !== -1 || !selectedTheme);
    localStorage.removeItem('ej2-switch');
    loadTheme(getThemeDefault());//passing the theme from localstorage
}
function getThemeDefault(): string {
    let previousTheme = localStorage.getItem('previousTheme') || 'tailwind3';
    return previousTheme;
}
function setThemeDefault(theme: string) {
    localStorage.setItem('previousTheme', theme);
}
loadJSON();

	// Canonical URLs Management
let canonicalUrlsMap: { [key: string]: string } = {};
let canonicalDataLoaded: Promise<void>;
var componentMapping: { [key: string]: string } = {
    "spreadsheet" : "spreadsheet-editor",
    "document-editor" : "docx-editor",
    "pdfviewer" : "pdf-viewer",
    "pptx-editor" : "pptx-editor",
    "pdf" : "pdf",
	"excel": "excel",
	"powerpoint": "powerpoint",
	"word": "word"
}; 

// Load canonical URLs on app init
canonicalDataLoaded = fetch('./canonical-urls.json')
  .then(response => response.json())
  .then(data => {
    canonicalUrlsMap = data;
  })
  .catch(error => console.error('Error loading canonical-urls.json:', error));

// Function to update canonical tag based on current hash
function updateCanonicalTag(): void {
  const hash: string = window.location.hash;
  const hashparts: string[] = hash.replace('#/', '').split('/');
  const aiControlRegex: RegExp = /\b(?:ai-(?!assistview\b)[a-z-]+|[a-z-]*smart[a-z-]*|[a-z-]*summariz[a-z-]*)\b/i;

  if (hashparts.length >= 3) {
    const controlKey: string = hashparts[1]; // e.g. 'grid', 'treegrid'
    const displaySampleName: string = (hashparts[2] || 'default').replace(/\.html$/i, ''); // e.g. 'default', 'overview', 'editing'

    if (aiControlRegex.test(displaySampleName)) {
      const existingAiCanonical: HTMLLinkElement | null = document.querySelector('link[rel="canonical"]');
      if (existingAiCanonical && existingAiCanonical.parentNode) {
        existingAiCanonical.parentNode.removeChild(existingAiCanonical);
      }
      return;
    }

    let canonicalLink: HTMLLinkElement | null = document.querySelector('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.rel = 'canonical';
      document.head.appendChild(canonicalLink);
    }

    // Build canonical URL: mapped for default/overview, self-referenced for other samples
    let canonicalUrl: string = '';
    if ((displaySampleName === 'default' || displaySampleName === 'overview' || (displaySampleName && displaySampleName.indexOf('-overview') !== -1) || (displaySampleName && displaySampleName.indexOf('default-') === 0)) && canonicalUrlsMap[controlKey]) {
      canonicalUrl = canonicalUrlsMap[controlKey];
    } else {
      const desiredPart: string = controlKey + '/' + displaySampleName + '/';
      canonicalUrl = 'https://document.syncfusion.com/demos/' + componentMapping[controlKey] +'/javascript/'+ controlKey +'/'+ displaySampleName  +'/index.html';
    }

    canonicalLink.href = canonicalUrl;
  }
}

// Set up hash change listener
window.addEventListener('hashchange', updateCanonicalTag);

// Handle initial load - wait for canonical data to load first
document.addEventListener('DOMContentLoaded', function() {
  if (window.location.hash) {
    // Wait for the canonical data to load before updating
    canonicalDataLoaded.then(() => {
      updateCanonicalTag();
    });
    }
});
