import { copyFile, mkdir } from 'node:fs/promises';
import { build, context } from 'esbuild';
import { transformFileAsync } from '@babel/core';
import linker from '@angular/compiler-cli/linker/babel';

const angularLinker = {
  name: 'angular-linker',
  setup(bundle) {
    bundle.onLoad({ filter: /[/\\]node_modules[/\\]@angular[/\\].*\.mjs$/ }, async ({ path }) => {
      const result = await transformFileAsync(path, { plugins: [linker], configFile: false, babelrc: false });
      return { contents: result.code, loader: 'js' };
    });
  },
};

const outdir = 'dist/browser';
const options = { entryPoints: { main: 'dist/main.js', 'payment-demo': 'dist/payments/payment-demo.js' }, bundle: true, format: 'esm', outdir, plugins: [angularLinker] };
await mkdir(outdir, { recursive: true });
await Promise.all(['index.html', 'pago.html', 'styles.css'].map(file => copyFile(`src/${file}`, `${outdir}/${file}`)));

if (process.argv.includes('--serve')) {
  const bundler = await context(options);
  const { port } = await bundler.serve({ servedir: outdir, host: '127.0.0.1', port: 4200 });
  console.log(`Mercadillo disponible en http://127.0.0.1:${port}`);
} else {
  await build(options);
}
