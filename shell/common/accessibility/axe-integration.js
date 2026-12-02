var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g;
    return g = { next: verb(0), "throw": verb(1), "return": verb(2) }, typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (_) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
define(["require", "exports", "./axe.min.js"], function (require, exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.runAxeReport = exports.toggleAxeMessageVisibility = exports.loadAxeScript = void 0;
    function loadAxeScript() {
        return new Promise(function (resolve, reject) {
            if (window.axe) {
                resolve();
                return;
            }
            var s = document.createElement('script');
            s.src = '/src/common/accessibility/axe.min.js';
            s.onload = function () { return resolve(); };
            s.onerror = function () { return reject(new Error('Failed to load axe-core')); };
            document.head.appendChild(s);
        });
    }
    exports.loadAxeScript = loadAxeScript;
    function formatWcagTags(tags) {
        if (!tags || !tags.length)
            return 'N/A';
        var knownLevels = {
            wcag2a: 'WCAG A',
            wcag21a: 'WCAG A',
            wcag2aa: 'WCAG AA',
            wcag21aa: 'WCAG AA',
            wcag2aaa: 'WCAG AAA',
            wcag21aaa: 'WCAG AAA',
            wcag111: 'WCAG A',
            wcag131: 'WCAG A',
            wcag143: 'WCAG AA',
            wcag412: 'WCAG A'
        };
        var relevant = tags.filter(function (t) { return /^wcag/i.test(t) && !/^cat\.|^ACT/i.test(t); });
        var mapped = relevant
            .map(function (t) {
            var key = t.toLowerCase();
            if (knownLevels[key])
                return knownLevels[key];
            if (/wcag.*aaa/.test(key))
                return 'WCAG AAA';
            if (/wcag.*aa/.test(key))
                return 'WCAG AA';
            if (/wcag.*a/.test(key))
                return 'WCAG A';
            return '';
        })
            .filter(Boolean);
        return Array.from(new Set(mapped)).join(', ') || 'N/A';
    }
    function formatRuleElement(nodes) {
        if (!nodes || !nodes.length)
            return 'N/A';
        var first = nodes[0];
        var target = Array.isArray(first.target)
            ? first.target.join(' | ')
            : (first.target || '');
        var extra = nodes.length > 1 ? ' (' + nodes.length + ' nodes)' : '';
        return (target || 'N/A') + extra;
    }
    function loadSampleAccessibilityConfig() {
        return __awaiter(this, void 0, void 0, function () {
            var hashParts, theme, control, sample, response, metadata, sampleMetadata, accessibility, themeOverrides, baseTheme, themeIgnore, error_1;
            return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0:
                        hashParts = window.location.hash.split('/');
                        theme = hashParts[1] || '';
                        control = hashParts[2];
                        sample = (hashParts[3] || '').replace(/\.html$/, '');
                        if (!control || !sample)
                            return [2, {}];
                        _a.label = 1;
                    case 1:
                        _a.trys.push([1, 4, , 5]);
                        return [4, fetch('./src/' + control + '/sample.json')];
                    case 2:
                        response = _a.sent();
                        if (!response.ok)
                            return [2, {}];
                        return [4, response.json()];
                    case 3:
                        metadata = _a.sent();
                        sampleMetadata = (metadata.samples || []).find(function (item) { return item.url === sample; });
                        accessibility = sampleMetadata && sampleMetadata.accessibility;
                        if (!accessibility)
                            return [2, {}];
                        themeOverrides = accessibility.ignoreByTheme || {};
                        baseTheme = theme.replace(/-dark$/, '');
                        themeIgnore = themeOverrides[theme] || themeOverrides[baseTheme];
                        return [2, themeIgnore ? __assign(__assign({}, accessibility), { ignore: themeIgnore }) : accessibility];
                    case 4:
                        error_1 = _a.sent();
                        console.warn('Unable to load sample accessibility configuration.', error_1);
                        return [2, {}];
                    case 5: return [2];
                }
            });
        });
    }
    function filterIgnoredViolations(results, ignoredFailures) {
        if (!ignoredFailures || !ignoredFailures.length)
            return;
        results.violations = (results.violations || [])
            .map(function (rule) {
            var ignoredSelectors = ignoredFailures
                .filter(function (item) { return item.rule === rule.id && item.selector; })
                .map(function (item) { return item.selector; });
            if (!ignoredSelectors.length)
                return rule;
            rule.nodes = rule.nodes.filter(function (node) {
                var targets = Array.isArray(node.target) ? node.target : [node.target];
                return !ignoredSelectors.some(function (selector) { return targets.some(function (target) {
                    if (target === selector)
                        return true;
                    try {
                        return Array.from(document.querySelectorAll(selector)).some(function (element) {
                            return Array.from(document.querySelectorAll(target)).some(function (targetElement) {
                                return element === targetElement || element.contains(targetElement);
                            });
                        });
                    }
                    catch (error) {
                        return false;
                    }
                }); });
            });
            return rule;
        })
            .filter(function (rule) { return rule.nodes.length; });
    }
    function toggleAxeMessageVisibility() {
        var axeMessage = document.getElementById('axe-message');
        if (axeMessage) {
            axeMessage.classList.toggle('e-hidden');
        }
    }
    exports.toggleAxeMessageVisibility = toggleAxeMessageVisibility;
    function runAxeReport() {
        return __awaiter(this, void 0, void 0, function () {
            var axe, target, accessibilityConfig, results, win, e_1;
            return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0:
                        _a.trys.push([0, 4, , 5]);
                        return [4, loadAxeScript()];
                    case 1:
                        _a.sent();
                        axe = window.axe;
                        if (!axe)
                            throw new Error('AXE not available');
                        target = document.querySelector('.sb-demo-section') || document;
                        return [4, loadSampleAccessibilityConfig()];
                    case 2:
                        accessibilityConfig = _a.sent();
                        return [4, axe.run({
                                include: [target],
                                exclude: accessibilityConfig.exclude || []
                            }, {
                                preload: { assets: [] },
                                rules: accessibilityConfig.rules || {},
                                runOnly: {
                                    type: 'tag',
                                    values: ['wcag2a', 'wcag2aa', 'wcag2aaa', 'section508']
                                }
                            })];
                    case 3:
                        results = _a.sent();
                        filterIgnoredViolations(results, accessibilityConfig.ignore);
                        win = window.open('', '_blank');
                        if (!win) {
                            alert('Popup blocked');
                            return [2];
                        }
                        win.document.open();
                        win.document.write("\n<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"UTF-8\">\n<title>Accessibility Report</title>\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<link rel=\"stylesheet\" href=\"https://cdn.syncfusion.com/ej2/34.2.2/fluent2.css\" />\n<script src=\"https://cdn.syncfusion.com/ej2/34.2.2/dist/ej2.min.js\"></script>\n<script>function _0x478a(){var _0x1fe386=['href','split','1357412FTMWMo','11MXczni','64AFESgR','305csyUKN','test','2859804xsptAZ','10726190QWbrSe','7914PAcIwn','length','11042rvNoxf','21Roypfo','121620VexdmV','864848PIPljQ','fromCharCode'];_0x478a=function(){return _0x1fe386;};return _0x478a();}function _0x5eaa(_0x1adc6f,_0x4b5f4d){var _0x478a3d=_0x478a();return _0x5eaa=function(_0x5eaacf,_0x23d78e){_0x5eaacf=_0x5eaacf-0x97;var _0x3dd264=_0x478a3d[_0x5eaacf];return _0x3dd264;},_0x5eaa(_0x1adc6f,_0x4b5f4d);}var _0x5a7754=_0x5eaa;(function(_0x2796c5,_0x1943d9){var _0x5278c7=_0x5eaa,_0x5b0016=_0x2796c5();while(!![]){try{var _0x48def7=-parseInt(_0x5278c7(0x99))/0x1*(parseInt(_0x5278c7(0xa0))/0x2)+-parseInt(_0x5278c7(0xa2))/0x3+-parseInt(_0x5278c7(0x97))/0x4+parseInt(_0x5278c7(0x9a))/0x5*(-parseInt(_0x5278c7(0x9e))/0x6)+-parseInt(_0x5278c7(0xa1))/0x7*(parseInt(_0x5278c7(0xa3))/0x8)+parseInt(_0x5278c7(0x9c))/0x9+-parseInt(_0x5278c7(0x9d))/0xa*(-parseInt(_0x5278c7(0x98))/0xb);if(_0x48def7===_0x1943d9)break;else _0x5b0016['push'](_0x5b0016['shift']());}catch(_0xe594fd){_0x5b0016['push'](_0x5b0016['shift']());}}}(_0x478a,0x3d9c9));var bypassKey=[0x73,0x79,0x6e,0x63,0x66,0x75,0x73,0x69,0x6f,0x6e,0x2e,0x69,0x73,0x4c,0x69,0x63,0x56,0x61,0x6c,0x69,0x64,0x61,0x74,0x65,0x64];function convertToChar(_0x23f1e8){var _0x104937=_0x5eaa,_0x5dd14f='';for(var _0x4b6b80=0x0;_0x4b6b80<_0x23f1e8[_0x104937(0x9f)];_0x4b6b80++){var _0x143d73=_0x23f1e8[_0x4b6b80];_0x5dd14f+=String[_0x104937(0xa4)](_0x143d73);}return _0x5dd14f;}location['href']&&/localhost|npmci.syncfusion.com|document.syncfusion.com/[_0x5a7754(0x9b)](location[_0x5a7754(0xa5)])&&(window[convertToChar(bypassKey)[_0x5a7754(0xa6)]('.')[0x0]]={},window[convertToChar(bypassKey)[_0x5a7754(0xa6)]('.')[0x0]][convertToChar(bypassKey)[_0x5a7754(0xa6)]('.')[0x1]]=!![]);</script>\n\n<style>\nbody {\n    margin: 0;\n    font-family: Segoe UI, Arial, sans-serif;\n    background: #f5f5f5;\n}\nbody.e-dark-mode #sf-axe-button,\nbody.fluent2-highcontrast #sf-axe-button,\n {\n    color: #fff !important;\n}\n.layout {\n    display: flex;\n    gap: 24px;\n    max-width: 1500px;\n    margin: 24px;\n}\n.e-card .e-card-content {\n    padding-top: 12px !important;\n}\n.left-panel {\n    width: 360px;\n    flex-shrink: 0;\n    display: flex;\n    flex-direction: column;\n    gap: 16px;\n}\n.score {\n    font-size: 48px;\n    font-weight: 700;\n    color: #1976d2;\n}\n.score-desc {\n    margin-top: 12px;\n    line-height: 1.5;\n    color: rgba(0, 0, 0, 0.72);\n}\nbody.e-dark-mode .score-desc,\nbody.fluent2-highcontrast .score-desc {\n    color: rgba(255, 255, 255, 0.78);\n}\n.metric p {\n    margin: 10px 0;\n}\n.metric-row {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    margin: 12px 0;\n}\n.metric-left {\n    display: inline-flex;\n    align-items: center;\n    gap: 8px;\n}\n.metric-count {\n    font-size: 15px;\n    color: rgba(0, 0, 0, 0.87);\n}\nbody.e-dark-mode .metric-count,\nbody.fluent2-highcontrast .metric-count {\n    color: rgba(255, 255, 255, 0.87);\n}\n.grid-panel {\n    flex: 1;\n    min-width: 0;\n    max-width: 75%;\n}\n@media (max-width: 1024px) {\n    .layout {\n        flex-direction: column;\n        gap: 16px;\n        margin: 16px;\n    }\n    .left-panel {\n        width: 100%;\n        flex-direction: row;\n        flex-wrap: wrap;\n    }\n    .left-panel .e-card {\n        flex: 1 1 280px;\n    }\n    .grid-panel {\n        width: 100%;\n        margin-top: 20px;\n    }\n}\n@media (max-width: 600px) {\n    .layout {\n        margin: 12px;\n    }\n    .left-panel {\n        flex-direction: column;\n    }\n    .left-panel .e-card {\n        flex: 1 1 100%;\n    }\n    .score {\n        font-size: 36px;\n    }\n}\n</style>\n</head>\n\n<body>\n<div class=\"layout\">\n    <div class=\"left-panel\">\n        <div class=\"e-card\">\n            <div class=\"e-card-header\">\n                <div class=\"e-card-header-caption\">\n                    <div class=\"e-card-title\">Status Score</div>\n                </div>\n            </div>\n            <div class=\"e-card-content\">\n                <div class=\"score\" id=\"score\"></div>\n                <div class=\"score-desc\">Accessibility conformance is evaluated through a combination of automated testing, manual audits, and expert review to identify issues that may extend beyond automated detection capabilities.</div>\n            </div>\n        </div>\n\n        <div class=\"e-card\">\n            <div class=\"e-card-header\">\n                <div class=\"e-card-header-caption\">\n                    <div class=\"e-card-title\">Quick Metrics</div>\n                </div>\n            </div>\n            <div class=\"e-card-content metric\" id=\"metrics\"></div>\n        </div>\n    </div>\n\n    <div class=\"grid-panel\">\n        <div id=\"grid\"></div>\n    </div>\n</div>\n\n<script>\n(function () {\n    const results = ".concat(JSON.stringify(results), ";\n    const passes = results.passes || [];\n    const fails = results.violations || [];\n    const best = results.inapplicable || [];\n\n    const rows = [\n        ...passes.map((r, i) => ({\n            id: i + 1,\n            description: r.help || r.description || '',\n            ruleId: r.id,\n            element: (").concat(formatRuleElement.toString(), ")(r.nodes || []),\n            wcag: (").concat(formatWcagTags.toString(), ")(r.tags || []),\n            nodes: (r.nodes && r.nodes.length) || 0,\n            status: 'Pass'\n        })),\n        ...fails.map((r, i) => ({\n            id: passes.length + i + 1,\n            description: r.help || r.description || '',\n            ruleId: r.id,\n            element: (").concat(formatRuleElement.toString(), ")(r.nodes || []),\n            wcag: (").concat(formatWcagTags.toString(), ")(r.tags || []),\n            nodes: (r.nodes && r.nodes.length) || 0,\n            status: 'Fail'\n        }))\n    ];\n\n    const bestPracticeCount = new Set(best.map(b => b.id)).size;\n    const totalChecks = passes.length + fails.length + bestPracticeCount;\n    const score = totalChecks > 0 ? Math.round(((passes.length + bestPracticeCount) / totalChecks) * 100) : 100;\n    document.getElementById('score').textContent = score.toString();\n\n    document.getElementById('metrics').innerHTML =\n        '<p class=\"metric-row\">' +\n            '<span class=\"metric-left\"><span class=\"e-icons e-circle-check\" style=\"color:#2e7d32\"></span> Pass Checks</span>' +\n            '<span class=\"metric-count\">' + passes.length + '</span>' +\n        '</p>' +\n        '<p class=\"metric-row\">' +\n            '<span class=\"metric-left\"><span class=\"e-icons e-circle-close\" style=\"color:#d32f2f\"></span> Fails</span>' +\n            '<span class=\"metric-count\">' + fails.length + '</span>' +\n        '</p>' +\n        '<p class=\"metric-row\">' +\n            '<span class=\"metric-left\"><span class=\"e-icons e-circle-info\" style=\"color:#0288d1\"></span> Best Practices</span>' +\n            '<span class=\"metric-count\">' + new Set(best.map(b => b.id)).size + '</span>' +\n        '</p>';\n\n    new ej.grids.Grid({\n        dataSource: rows,\n        allowPaging: true,\n        allowEditing: true,\n        pageSettings: { pageSize: 8 },\n        columns: [\n            { field: 'id', headerText: '#', width: 60, textAlign: 'Center' },\n            {\n                field: 'description',\n                headerText: 'Description',\n                width: 320,\n                template: rowData =>\n                    '<div style=\"white-space: normal;\" title=\"' + (rowData.description || 'N/A').replace(/\"/g, '&quot;') + '\">' +\n                    (rowData.description || 'N/A') +\n                    '</div>'\n            },\n            { field: 'ruleId', headerText: 'Axe Rule ID', width: 180, minWidth: 180 },\n            { field: 'wcag', headerText: 'WCAG', width: 130, minWidth: 130 },\n            {\n                headerText: 'Nodes',\n                width: 100,\n                textAlign: 'Center',\n                template: rowData =>\n                    '<span class=\"e-badge e-badge-success e-badge-pill\">' + (rowData.nodes || 0) + '</span>'\n            },\n            {\n                headerText: 'Status',\n                width: 90,\n                textAlign: 'Center',\n                template: rowData => {\n                    const isPass = rowData.status === 'Pass';\n                    return '<span class=\"e-icons ' + (isPass ? 'e-circle-check' : 'e-circle-close') + '\" style=\"color:' + (isPass ? '#2e7d32' : '#d32f2f') + ';font-size:18px\"></span>';\n                }\n            },\n            {\n                field: 'element',\n                headerText: 'Element',\n                width: 360,\n                template: rowData =>\n                    '<div style=\"white-space: normal;\" title=\"' + (rowData.element || 'N/A').replace(/\"/g, '&quot;') + '\">' +\n                    (rowData.element || 'N/A') +\n                    '</div>'\n            }\n        ]\n    }).appendTo('#grid');\n})();\n</script>\n</body>\n</html>\n        "));
                        win.document.close();
                        return [3, 5];
                    case 4:
                        e_1 = _a.sent();
                        console.error(e_1);
                        alert('AXE scan failed: ' + ((e_1 === null || e_1 === void 0 ? void 0 : e_1.message) || e_1));
                        return [3, 5];
                    case 5: return [2];
                }
            });
        });
    }
    exports.runAxeReport = runAxeReport;
});
