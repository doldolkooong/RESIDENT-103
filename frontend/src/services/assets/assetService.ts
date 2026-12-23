import { assetManifestSchema, type Asset, type AssetManifest } from '@/types/asset';

const baseUrl = import.meta.env.BASE_URL;

export const FALLBACK_IMAGE = `${baseUrl}assets/ui/fallback.svg`;

let manifestPromise: Promise<AssetManifest> | undefined;

export function loadManifest(): Promise<AssetManifest> {
  manifestPromise ??= fetch(`${baseUrl}assets/manifest.json`)
    .then(async (response) => {
      if (!response.ok) {
        throw new Error(`Manifest load failed: ${response.status}`);
      }

      return assetManifestSchema.parse(await response.json());
    })
    .catch((error: unknown) => {
      manifestPromise = undefined;
      throw error;
    });

  return manifestPromise;
}

export async function getAsset(id: string): Promise<Asset | undefined> {
  const normalizedId = id.replace(/^assets\//, '').replace(/\.(png|webp)$/i, '');

  const manifest = await loadManifest();

  return manifest.assets.find((asset) => asset.id === normalizedId);
}

export async function getAssetUrl(id: string): Promise<string> {
  try {
    const asset = await getAsset(id);

    if (!asset) return FALLBACK_IMAGE;

    return `${baseUrl}${asset.path}?v=${asset.hash.slice(0, 12)}`;
  } catch {
    return FALLBACK_IMAGE;
  }
}
