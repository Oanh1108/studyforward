// Adding a PDF to a study board reads it in the browser. The reader's fonts and picture decoders (needed for scanned
// pages) are served by this site, so they are copied out of node_modules before the site runs; the copy is not committed.
import { cpSync } from 'node:fs';

for (const folder of ['cmaps', 'standard_fonts', 'wasm']) {
  cpSync(new URL(`../node_modules/pdfjs-dist/${folder}/`, import.meta.url), new URL(`../public/pdfjs/${folder}/`, import.meta.url), { recursive: true });
}
