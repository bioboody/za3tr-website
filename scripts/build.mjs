import { cp, mkdir, rm, copyFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = process.cwd();
const dist = resolve(root, 'dist');

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await copyFile(resolve(root, 'index.html'), resolve(dist, 'index.html'));
await cp(resolve(root, 'src'), resolve(dist, 'src'), { recursive: true });
await cp(resolve(root, 'images'), resolve(dist, 'images'), { recursive: true });
await copyFile(resolve(root, '.nojekyll'), resolve(dist, '.nojekyll')).catch(() => {});

console.log('ZA3TR static site built successfully in ./dist');
