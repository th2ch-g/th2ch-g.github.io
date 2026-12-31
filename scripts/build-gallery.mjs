import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import CanvasKitInit from 'canvaskit-wasm/full';

const source = resolve(import.meta.dirname, '../src/content/gallery');
const output = resolve(import.meta.dirname, '../.cache/gallery-thumbnails');
mkdirSync(output, { recursive: true });

const stale = new Set(readdirSync(output).filter((name) => /\.jpe?g\.[a-f0-9]{16}\.\d+\.webp$/.test(name)));
const version = readFileSync(new URL(import.meta.url));
let kit;
let generated = 0;

const files = existsSync(source) ? readdirSync(source) : [];
for (const file of files.filter((name) => /\.jpe?g$/.test(name))) {
  const bytes = readFileSync(join(source, file));
  const hash = createHash('sha256').update(version).update(bytes).digest('hex').slice(0, 16);
  const prefix = `${file}.${hash}.`;
  const cached = [...stale].filter((name) => name.startsWith(prefix));
  if (cached.length) {
    cached.forEach((name) => stale.delete(name));
    continue;
  }

  kit ??= await CanvasKitInit();
  const original = kit.MakeImageFromEncoded(bytes);
  if (!original) continue;
  const image = original.makeCopyWithDefaultMipmaps();
  original.delete();
  const paint = new kit.Paint();
  try {
    for (const width of [320, 512, 768]) {
      if (width >= image.width()) break;
      const height = Math.round(width * image.height() / image.width());
      const surface = kit.MakeSurface(width, height);
      if (!surface) continue;
      try {
        surface.getCanvas().drawImageRectOptions(image,
          kit.XYWHRect(0, 0, image.width(), image.height()), kit.XYWHRect(0, 0, width, height),
          kit.FilterMode.Linear, kit.MipmapMode.Linear, paint);
        const snapshot = surface.makeImageSnapshot();
        try {
          const thumbnail = snapshot.encodeToBytes(kit.ImageFormat.WEBP, 86);
          if (!thumbnail || thumbnail.byteLength >= bytes.byteLength) continue;
          writeFileSync(join(output, `${prefix}${width}.webp`), thumbnail);
          generated++;
        } finally {
          snapshot.delete();
        }
      } finally {
        surface.dispose();
      }
    }
  } finally {
    paint.delete();
    image.delete();
  }
}

for (const name of stale) unlinkSync(join(output, name));
console.log(`[build-gallery] Generated ${generated} thumbnails`);
