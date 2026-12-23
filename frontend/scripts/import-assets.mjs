import sharp from 'sharp';
import { readdir, mkdir } from 'node:fs/promises';
import { join, extname, basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const sourceArgument = process.argv[2];

if (!sourceArgument) {
  console.error('Usage: node scripts/import-assets.mjs <source>');
  process.exit(1);
}

const source = resolve(sourceArgument);

const destination = fileURLToPath(new URL('../public/assets/', import.meta.url));

const categories = ['bg', 'npc', 'evidence', 'ending', 'horror', 'prologue', 'title', 'overlays'];

let converted = 0;

async function convertDirectory(src, dest, category) {
  await mkdir(dest, { recursive: true });

  const entries = await readdir(src, {
    withFileTypes: true,
  });

  for (const entry of entries) {
    const input = join(src, entry.name);

    if (entry.isDirectory()) {
      await convertDirectory(input, join(dest, entry.name), category);
      continue;
    }

    if (!entry.isFile()) continue;
    if (extname(entry.name).toLowerCase() !== '.png') continue;

    const name = basename(entry.name, extname(entry.name));
    const output = join(dest, `${name}.webp`);

    const lossless = category === 'evidence' || category === 'overlays';

    await sharp(input)
      .webp({
        quality: category === 'bg' ? 88 : 90,
        lossless,
        effort: 5,
      })
      .toFile(output);

    converted++;
    console.log(`[OK] ${category}/${name}.webp`);
  }
}

async function main() {
  for (const category of categories) {
    await convertDirectory(join(source, category), join(destination, category), category);
  }

  console.log(`\nConverted: ${converted} images`);
}

main().catch((error) => {
  console.error('[FAIL]', error.message);
  process.exitCode = 1;
});
