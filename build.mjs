// Produit un seul fichier HTML autonome : il s'ouvre par double-clic, sans serveur ni réseau.
import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const { outputFiles } = await build({
  entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife',
  target: 'es2022', write: false, legalComments: 'inline',
});
const js = outputFiles[0].text.replaceAll('</script', '<\\/script');
const css = await readFile('src/style.css', 'utf8');
const html = (await readFile('src/index.html', 'utf8'))
  .replace('/*CSS*/', () => css)
  .replace('/*JS*/', () => js);
await mkdir('dist', { recursive: true });
await writeFile('dist/carillon.html', html);
console.log(`dist/carillon.html : ${(html.length / 1024).toFixed(0)} Ko`);
