import type { ImageSource } from '@/shared/lib/notion-properties';
import { unstable_cache } from 'next/cache';
import sharp from 'sharp';

/** width for the inline placeholder. */
const BLUR_WIDTH = 24;
const BLUR_QUALITY = 30;

/** Amount of attempts to fetch originals at build time. */
const CONCURRENCY = 4;

const FETCH_TIMEOUT_MS = 30_000;

export interface Blurrable {
  blurDataUrl?: string;
}

async function generateBlurDataUrl(input: Buffer): Promise<string> {
  const output = await sharp(input)
    .rotate()
    .resize({ width: BLUR_WIDTH, withoutEnlargement: true })
    .webp({ quality: BLUR_QUALITY })
    .toBuffer();

  return `data:image/webp;base64,${output.toString('base64')}`;
}

/** Downloads the original and generates its blur. Throws on failure. */
async function fetchBlurDataUrl(url: string): Promise<string> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  return generateBlurDataUrl(Buffer.from(await res.arrayBuffer()));
}

/**
 * Returns the blur for an image, generating it only the first time its
 * `cacheKey` is seen. Returns null on failure, which is not cached.
 */
async function getBlurDataUrl({
  cacheKey,
  downloadUrl,
}: ImageSource): Promise<string | null> {
  // `unstable_cache` because `use cache` entries don't survive deploys or, on
  // serverless, instances. `downloadUrl` must stay out of the key: its
  // signature changes on every Notion query.
  const getCached = unstable_cache(
    () => fetchBlurDataUrl(downloadUrl),
    ['image-blur', String(BLUR_WIDTH), String(BLUR_QUALITY), cacheKey],
    { revalidate: false },
  );

  try {
    return await getCached();
  } catch (error) {
    console.warn(
      '[image] blur skipped:',
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}

/** Adds `blurDataUrl` to every item */
export async function attachBlurDataUrls<T extends Blurrable>(
  items: T[],
  getSource: (item: T) => ImageSource | undefined,
  concurrency = CONCURRENCY,
): Promise<T[]> {
  const targets = items.flatMap((item) => {
    const source = getSource(item);
    return source ? [{ item, source }] : [];
  });
  let cursor = 0;

  const worker = async () => {
    while (cursor < targets.length) {
      const { item, source } = targets[cursor++];
      const dataUrl = await getBlurDataUrl(source);
      if (dataUrl) item.blurDataUrl = dataUrl;
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, targets.length) }, worker),
  );

  return items;
}
