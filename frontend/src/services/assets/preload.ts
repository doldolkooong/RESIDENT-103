import { getAssetUrl, FALLBACK_IMAGE } from './assetService';

async function decodeImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();

  image.src = url;
  await image.decode();

  return image;
}

export async function loadAssetImage(id: string): Promise<HTMLImageElement> {
  const url = await getAssetUrl(id);

  try {
    return await decodeImage(url);
  } catch (error) {
    if (url === FALLBACK_IMAGE) throw error;

    return decodeImage(FALLBACK_IMAGE);
  }
}

export async function preloadAssets(ids: string[]) {
  const uniqueIds = [...new Set(ids)];

  // 동시 이미지 디코딩 요청을 3개씩 제한한다.
  for (let i = 0; i < uniqueIds.length; i += 3) {
    await Promise.allSettled(uniqueIds.slice(i, i + 3).map(loadAssetImage));
  }
}
