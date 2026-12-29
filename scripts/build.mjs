import { build } from 'esbuild';
import { mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const webOut = resolve(root, 'web');
const androidAssets = resolve(root, 'android/assets');

for (const dir of [webOut, androidAssets]) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
}

const shared = {
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2019'],
  logLevel: 'info',
};

await build({
  ...shared,
  entryPoints: [resolve(root, 'src/game.js')],
  outfile: resolve(webOut, 'game.js'),
});

await build({
  ...shared,
  entryPoints: [resolve(root, 'src/game.js')],
  outfile: resolve(androidAssets, 'game.js'),
});

for (const dir of [webOut, androidAssets]) {
  copyFileSync(resolve(root, 'src/index.html'), resolve(dir, 'index.html'));
}

console.log('Build OK: web/ and android/assets/');
