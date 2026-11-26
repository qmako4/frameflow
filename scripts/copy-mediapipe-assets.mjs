import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'node_modules', '@mediapipe', 'selfie_segmentation');
const target = path.join(root, 'src', 'public', 'mediapipe');
const files = await readdir(source, { withFileTypes: true });
const runtimeFiles = files.filter(file =>
  file.isFile() && /\.(?:js|wasm|data|tflite)$/i.test(file.name)
);

if (!runtimeFiles.some(file => file.name === 'selfie_segmentation.js') ||
    !runtimeFiles.some(file => file.name.endsWith('.wasm'))) {
  throw new Error('MediaPipe runtime files are missing from the installed package.');
}

await rm(target, { recursive: true, force: true });
await mkdir(target, { recursive: true });
for (const file of runtimeFiles) {
  await cp(path.join(source, file.name), path.join(target, file.name));
}
console.log(`Copied ${runtimeFiles.length} MediaPipe runtime files into src/public/mediapipe.`);
