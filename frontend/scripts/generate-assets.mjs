import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../public/assets/', import.meta.url));

const categories = ['bg', 'npc', 'evidence', 'ending', 'horror', 'prologue', 'title'];

async function scan(directory, category) {
  const entries = await readdir(directory, { withFileTypes: true });
  const assets = [];

  for (const entry of entries) {
    const fullPath = join(directory, entry.name);

    if (entry.isDirectory()) {
      assets.push(...(await scan(fullPath, category)));
      continue;
    }

    if (!entry.isFile() || !entry.name.endsWith('.webp')) {
      continue;
    }

    const data = await readFile(fullPath);
    const path = relative(root, fullPath).replaceAll('\\', '/');

    if (!data.length) {
      throw new Error(`Empty asset: ${path}`);
    }

    assets.push({
      id: path.replace(/\.webp$/, ''),
      category,
      path: `assets/${path}`,
      sourcePath: path.replace(/\.webp$/, '.png'),
      type: 'image',
      size: data.length,
      hash: createHash('sha256').update(data).digest('hex'),
    });
  }

  return assets;
}

async function main() {
  const assets = [];

  for (const category of categories) {
    assets.push(...(await scan(join(root, category), category)));
  }

  assets.sort((a, b) => a.id.localeCompare(b.id));

  const ids = new Set(assets.map((asset) => asset.id.toLowerCase()));

  if (ids.size !== assets.length) {
    throw new Error('Duplicate asset IDs detected');
  }

  const manifest = {
    version: 1,
    project: 'RESIDENT-103',
    scenarioVersion: '1.1',
    assets,
  };

  await writeFile(join(root, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  console.log(`[PASS] Generated manifest: ${assets.length} assets`);
}

main().catch((error) => {
  console.error('[FAIL]', error.message);
  process.exitCode = 1;
});
