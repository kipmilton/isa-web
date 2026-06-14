export const OFFICIAL_WEB_URL = 'https://www.myplug.co.ke';
export const SUPABASE_PROJECT_URL = 'https://cwaeldxeuqxzcohnflun.supabase.co';

export const buildOfficialUrl = (path: string = '/'): string => {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return new URL(normalizedPath, `${OFFICIAL_WEB_URL}/`).toString();
};

export const normalizeAppAssetUrl = (assetUrl?: string | null): string => {
  if (!assetUrl) return buildOfficialUrl('/placeholder.svg');

  const trimmedUrl = assetUrl.trim();
  if (!trimmedUrl) return buildOfficialUrl('/placeholder.svg');

  if (trimmedUrl.startsWith('//')) {
    return `https:${trimmedUrl}`;
  }

  if (trimmedUrl.startsWith('http://')) {
    return `https://${trimmedUrl.slice('http://'.length)}`;
  }

  if (/^https?:\/\//i.test(trimmedUrl)) {
    return trimmedUrl;
  }

  if (trimmedUrl.startsWith('storage/v1/object/')) {
    return new URL(trimmedUrl, `${SUPABASE_PROJECT_URL}/`).toString();
  }

  if (trimmedUrl.startsWith('/storage/v1/object/')) {
    return new URL(trimmedUrl.slice(1), `${SUPABASE_PROJECT_URL}/`).toString();
  }

  if (trimmedUrl.startsWith('product-images/')
    || trimmedUrl.startsWith('myplug-uploads/')
    || trimmedUrl.startsWith('lovable-uploads/')
    || trimmedUrl.startsWith('avatars/')) {
    return `${SUPABASE_PROJECT_URL}/storage/v1/object/public/${trimmedUrl}`;
  }

  if (trimmedUrl.startsWith('/product-images/')
    || trimmedUrl.startsWith('/myplug-uploads/')
    || trimmedUrl.startsWith('/lovable-uploads/')
    || trimmedUrl.startsWith('/avatars/')) {
    return `${SUPABASE_PROJECT_URL}/storage/v1/object/public${trimmedUrl}`;
  }

  return buildOfficialUrl(trimmedUrl.startsWith('/') ? trimmedUrl : `/${trimmedUrl}`);
};

const extractUrlFromUnknownImageValue = (value: unknown): string | null => {
  if (!value) return null;

  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed || null;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const extracted = extractUrlFromUnknownImageValue(item);
      if (extracted) return extracted;
    }
    return null;
  }

  if (typeof value === 'object') {
    const candidateObject = value as Record<string, unknown>;
    const candidateKeys = [
      'image_url',
      'url',
      'publicUrl',
      'public_url',
      'main_image',
      'src',
      'path',
    ];

    for (const key of candidateKeys) {
      const extracted = extractUrlFromUnknownImageValue(candidateObject[key]);
      if (extracted) return extracted;
    }
  }

  return null;
};

export const extractProductImageUrl = (product: Record<string, unknown> | null | undefined): string | null => {
  if (!product) return null;

  const candidates = [
    product.main_image,
    product.image_url,
    product.thumbnail,
    product.thumbnail_url,
    product.photo_url,
    product.photo,
    product.image,
    product.images,
    product.product_images,
    product.media,
    product.gallery,
  ];

  for (const candidate of candidates) {
    const extracted = extractUrlFromUnknownImageValue(candidate);
    if (extracted) return extracted;
  }

  return null;
};
