const fs = require('node:fs');
const esbuild = require('esbuild');

const watch = process.argv.includes('--watch');
const options = {
  entryPoints: { app: 'src/main.jsx' },
  outdir: 'dist',
  bundle: true,
  jsx: 'automatic',
  minify: !watch,
  define: { 'process.env.NODE_ENV': JSON.stringify(watch ? 'development' : 'production') },
};

fs.mkdirSync('dist', { recursive: true });
fs.cpSync('menu-images', 'dist/menu-images', { recursive: true });
for (const file of ['index.html', 'LICENSES.txt', 'vendor/three.min.js']) {
  fs.copyFileSync(file, 'dist/' + require('node:path').basename(file));
}
if (watch) {
  esbuild.context(options).then(context => context.watch());
} else {
  esbuild.buildSync(options);
}
