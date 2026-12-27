import { createRequire } from 'node:module';
import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
const require = createRequire(import.meta.url);
const target = new URL('../public/chinese-tools/vendor/', import.meta.url);
await mkdir(target, {recursive:true});
const pdfRoot = dirname(require.resolve('pdf-lib/package.json'));
const fflateRoot = dirname(dirname(require.resolve('fflate')));
await Promise.all([
  copyFile(join(pdfRoot,'dist/pdf-lib.min.js'),new URL('pdf-lib.min.js',target)),
  copyFile(join(pdfRoot,'LICENSE.md'),new URL('pdf-lib-LICENSE.md',target)),
  copyFile(join(fflateRoot,'umd/index.js'),new URL('fflate.js',target)),
  copyFile(join(fflateRoot,'LICENSE'),new URL('fflate-LICENSE',target))
]);
