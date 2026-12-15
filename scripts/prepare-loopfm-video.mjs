import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const parts = ['part-00', 'part-01'];
const expectedSha256 = '13768fe8cc1bbae6302213e790fdff385fc2431b3c7ec07b4ac8b4a4f20aedf3';
const outDir = new URL('../public/videos/', import.meta.url);
const output = new URL('loopfm-explainer-en.mp4', outDir);
const fromParts = await Promise.all(
  parts.map((part) => readFile(new URL('../assets/loopfm-video/' + part, import.meta.url)))
);
const video = Buffer.concat(fromParts);
if (createHash('sha256').update(video).digest('hex') !== expectedSha256) {
  throw new Error('LoopFM video parts did not reassemble to the expected MP4.');
}
await mkdir(outDir, { recursive: true });
await writeFile(output, video);
