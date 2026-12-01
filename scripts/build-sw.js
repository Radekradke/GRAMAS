import { createHash } from 'node:crypto';
import { cp, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

await cp('node_modules/pdfjs-dist/standard_fonts', 'dist/pdf-fonts', { recursive: true });

const names = (await readdir('dist', { recursive: true, withFileTypes: true }))
  .filter((item) => item.isFile() && !/^dist\/(vision|evidencias)(?:\/|$)/.test(item.parentPath) && item.name !== 'sw.js')
  .map((item) => join(item.parentPath, item.name).slice(4)).sort();
const hash = createHash('sha256');
for (const name of names) hash.update(await readFile('dist' + name));

const source = await readFile(new URL('./sw.template', import.meta.url), 'utf8');
await writeFile('dist/sw.js', source
  .replace('__VERSION__', hash.digest('hex').slice(0, 16))
  .replace('__SHELL__', JSON.stringify(names)));
