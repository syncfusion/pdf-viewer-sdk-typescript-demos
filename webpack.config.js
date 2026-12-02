var path = require('path');
var fs = require('fs');
var glob = require('glob');
var webpack = require('webpack');

// One bundle per sample listed in src/**/sample.json, plus the sample-browser shell.
var entry = { 'src/common/index.min': './shell/common/index.ts' };
glob.sync('./src/**/sample.json').forEach(function (file) {
    var info = JSON.parse(fs.readFileSync(file, 'utf8'));
    info.samples.forEach(function (sample) {
        var name = 'src/' + info.directory + '/' + sample.url;
        if (fs.existsSync(path.resolve(__dirname, name + '.ts'))) {
            entry[name] = './' + name + '.ts';
        }
    });
});

module.exports = {
    mode: 'development',
    devtool: false,
    entry: entry,
    output: {
        path: path.resolve(__dirname, 'dist'),
        filename: '[name].js',
        // webpack 4 defaults to md4, which OpenSSL 3 (Node 17+) does not provide
        hashFunction: 'sha256'
    },
    resolve: { extensions: ['.ts', '.js'] },
    module: {
        rules: [{
            test: /\.ts$/,
            loader: 'ts-loader',
            exclude: /node_modules/,
            options: { transpileOnly: true }
        }]
    },
    plugins: [
        // src/ imports '../common/culture-loader' which is not part of this repo;
        // provide a no-op implementation from shims/.
        new webpack.NormalModuleReplacementPlugin(
            /common[\\/]culture-loader$/,
            path.resolve(__dirname, 'shims/culture-loader.ts')
        )
    ],
    performance: { hints: false }
};
