import * as esbuild from 'esbuild';
await esbuild.build({ entryPoints: ['client/main.js'], bundle: true, minify: true, format: 'esm', target: ['es2020', 'safari15'], outfile: 'public/app.js', sourcemap: false, legalComments: 'none' });
console.log('gebaut: public/app.js');
