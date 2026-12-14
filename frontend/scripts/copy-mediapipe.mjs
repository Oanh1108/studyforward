// The background blur runs MediaPipe in the browser. Its engine is served by this site (not fetched from another one),
// so it is copied out of node_modules before the site runs; the copy is not committed.
import { copyFileSync, mkdirSync } from 'node:fs';

const from = new URL('../node_modules/@mediapipe/tasks-vision/wasm/', import.meta.url);
const to = new URL('../public/mediapipe/', import.meta.url);
mkdirSync(to, { recursive: true });
for (const file of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) copyFileSync(new URL(file, from), new URL(file, to));
