/**
 * Gulpfile for the PDF Viewer samples project.
 *
 *   gulp build  - generates the sample list/search index, bundles the sample
 *                 browser shell and every sample, and assembles ./dist
 *   gulp serve  - build + static dev server (browser-sync) serving ./dist
 *
 * Nothing under src/ is modified by the build.
 */
var gulp = require('gulp');
var fs = require('fs');
var path = require('path');
var glob = require('glob');
var webpack = require('webpack');
var browserSync = require('browser-sync');
var webpackConfig = require('./webpack.config.js');

var THEMES = ['material3', 'bootstrap5', 'bootstrap5.3', 'fluent2', 'tailwind3', 'fluent2-highcontrast',
    'highcontrast', 'tailwind', 'fluent', 'material3-dark', 'bootstrap5-dark', 'bootstrap5.3-dark',
    'fluent2-dark', 'tailwind3-dark', 'tailwind-dark', 'fluent-dark'];

function pad(n, len) {
    return ('0000' + n).slice(-len);
}

// shell/common/{sampleList.ts,search-index.json,pack.json} are generated from src/**/sample.json
gulp.task('generate', function (done) {
    var order = JSON.parse(fs.readFileSync('./src/common/sampleOrder.json', 'utf8'));
    var categories = Object.keys(order);
    var controls = glob.sync('./src/**/sample.json').map(function (f) {
        var info = JSON.parse(fs.readFileSync(f, 'utf8'));
        // ignore samples listed in sample.json whose .ts file is not in the repo
        info.samples = info.samples.filter(function (s) {
            return fs.existsSync(path.join(path.dirname(f), s.url + '.ts'));
        });
        // group samples by category (first-appearance order, original order kept within a category)
        var cats = [];
        info.samples.forEach(function (s) { if (cats.indexOf(s.category) < 0) { cats.push(s.category); } });
        info.samples = cats.reduce(function (acc, c) {
            return acc.concat(info.samples.filter(function (s) { return s.category === c; }));
        }, []);
        return info;
    });
    controls.sort(function (a, b) {
        return categories.indexOf(a.category) - categories.indexOf(b.category);
    });
    var apiList = {};
    var docs = [];
    controls.forEach(function (control, ci) {
        control.order = ci;
        control.uid = pad(ci, 2);
        control.samples.forEach(function (sample, si) {
            sample.uid = control.uid + pad(si, 3);
            sample.order = si;
            sample.component = control.name;
            sample.dir = control.directory;
            sample.parentId = control.uid;
            sample.hideOnDevice = control.hideOnDevice;
            docs.push({
                url: sample.url, name: sample.name, type: sample.type, category: sample.category,
                description: sample.description, api: sample.api, uid: sample.uid, order: si,
                component: control.name, dir: control.directory, parentId: control.uid,
                hideOnDevice: control.hideOnDevice
            });
        });
    });
    var out = './shell/common/';
    fs.writeFileSync(out + 'sampleList.ts',
        'export let samplesList: any = ' + JSON.stringify(controls) + ';\n' +
        'export let apiList: any = ' + JSON.stringify(apiList) + ';\n' +
        'export let skipCommonChunk: string[] = [];\n');

    var elasticlunr = require('./shell/common/lib/elasticlunr/elasticlunr.js');
    var idx = elasticlunr(function () {
        this.addField('component');
        this.addField('name');
        this.setRef('uid');
    });
    docs.forEach(function (d) { idx.addDoc(d); });
    fs.writeFileSync(out + 'search-index.json', JSON.stringify(idx.toJSON()));

    var pkg = require('./package.json');
    fs.writeFileSync(out + 'pack.json', JSON.stringify({ dependencies: pkg.dependencies }));
    done();
});

gulp.task('bundle', function (done) {
    webpack(webpackConfig, function (err, stats) {
        if (err) {
            return done(err);
        }
        console.log(stats.toString({ colors: true, modules: false, children: false, chunks: false, entrypoints: false }));
        if (stats.hasErrors()) {
            return done(new Error('webpack build failed'));
        }
        done();
    });
});

// Static files of the shell, the sample sources (shown on the Source tab) and the theme stylesheets.
gulp.task('assets', gulp.parallel(
    function shellFiles() {
        return gulp.src(['shell/index.html', 'shell/favicon.ico', 'shell/canonical-urls.json', 'shell/manifest.webmanifest']).pipe(gulp.dest('dist'));
    },
    function skipChunk() {
        return gulp.src('shell/skipChunk.js').pipe(gulp.dest('dist/src'));
    },
    function images() {
        return gulp.src('shell/images/**/*').pipe(gulp.dest('dist/images'));
    },
    function styleFiles() {
        return gulp.src('shell/styles/**/*').pipe(gulp.dest('dist/styles'));
    },
    function libFiles() {
        return gulp.src(['shell/common/lib/content/**/*', 'shell/common/lib/highlightjs/**/*'], { base: 'shell' })
            .pipe(gulp.dest('dist/src'));
    },
    function sampleSources() {
        return gulp.src(['src/**/*.{ts,html,json}', '!src/common/**']).pipe(gulp.dest('dist/src'));
    },
    function sampleStaticFiles() {
        return gulp.src(['src/**/*', '!src/**/*.{ts,html,json}', '!src/common/**'], { nodir: true }).pipe(gulp.dest('dist/src'));
    },
    // "Open in new window" pages (<control>/<sample>/index.html) and the "Edit in StackBlitz" payloads.
    function standalone(done) {
        var deps = {};
        ['ej2-base', 'ej2-buttons', 'ej2-data', 'ej2-dropdowns', 'ej2-inputs', 'ej2-lists', 'ej2-navigations', 'ej2-notifications',
            'ej2-popups', 'ej2-pdfviewer'].forEach(function (p) { deps['@syncfusion/' + p] = '*'; });
        glob.sync('./src/**/sample.json').forEach(function (file) {
            var info = JSON.parse(fs.readFileSync(file, 'utf8'));
            info.samples.forEach(function (sample) {
                var base = 'src/' + info.directory + '/' + sample.url;
                if (!fs.existsSync(base + '.ts')) { return; }
                var html = fs.readFileSync(base + '.html', 'utf8');
                var ts = fs.readFileSync(base + '.ts', 'utf8')
                    .replace(/^import \{[^}]*\} from '\.\.\/common\/culture-loader';\r?\n/m, '')
                    .replace(/^\s*loadCultureFiles\(\);\r?\n/m, '')
                    .replace(/\(window as any\)\.default = \(\): void => \{/, '{');
                var stack = {
                    'index.html': '<html><head><link href="https://cdn.syncfusion.com/ej2/' + require('@syncfusion/ej2-base/package.json').version +
                        '/{{theme}}.css" rel="stylesheet"></head><body><div class="stackblitz-container {{theme}}">' + html + '</div></body></html>',
                    'package.json': JSON.stringify(deps, null, 2),
                    'index.ts': ts
                };
                fs.mkdirSync('dist/src/' + info.directory, { recursive: true });
                fs.writeFileSync('dist/' + base + '-stack.json', JSON.stringify(stack));

                var dir = 'dist/' + info.directory + '/' + sample.url;
                fs.mkdirSync(dir, { recursive: true });
                fs.copyFileSync('shell/standalone/index.css', dir + '/index.css');
                fs.writeFileSync(dir + '/index.html', '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8">' +
                    '<meta name="viewport" content="width=device-width, initial-scale=1.0">' +
                    '<title>' + sample.name + '</title><link rel="icon" type="image/x-icon" href="../../favicon.ico?v=2">' +
                    '<script>var t=(location.hash||"#tailwind3").replace("#","");document.write(\'<link href="../../styles/\'+t+\'.css" rel="stylesheet">\');</script>' +
                    '<link href="index.css" rel="stylesheet"></head><body class="ej2-new">' + html +
                    '<script src="../../src/' + info.directory + '/' + sample.url + '.js"></script>' +
                    '<script>window.default();</script></body></html>');
            });
        });
        done();
    },
    function themes(done) {
        // Component themes are loaded from the Syncfusion CDN, pinned to the installed version.
        var version = require('@syncfusion/ej2-base/package.json').version;
        fs.mkdirSync('dist/styles', { recursive: true });
        THEMES.forEach(function (theme) {
            fs.writeFileSync(path.join('dist/styles', theme + '.css'),
                '@import url("https://cdn.syncfusion.com/ej2/' + version + '/' + theme + '.css");\n');
        });
        done();
    }
));

gulp.task('build', gulp.series('generate', 'bundle', 'assets'));

gulp.task('serve', gulp.series('build', function (done) {
    var bs = browserSync.create('Essential TypeScript');
    bs.init({
        server: { baseDir: './dist' },
        ui: false
    }, done);
}));
