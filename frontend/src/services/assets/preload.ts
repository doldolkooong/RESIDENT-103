import { getAssetUrl, FALLBACK_IMAGE } from './assetService';

import arrival from '@/assets/arrival.png';
import hallway from '@/assets/hallway.png';
import neighbour from '@/assets/neighbour.png';

const artwork: Record<string, string> = {
  'title/title01': arrival,
  'bg/l03_normal': hallway,
  'prologue/cg_p03': neighbour,
};

async function decodeImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();

  image.src = url;
  await image.decode();

  return image;
}

export async function loadAssetImage(id: string): Promise<HTMLImageElement> {
  const url = artwork[id] ?? (await getAssetUrl(id));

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
