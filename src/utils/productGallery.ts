interface GalleryProduct {
  id: string;
  main_image?: string | null;
  images?: unknown;
}

/** Imports store galleries on products; older manual listings may use image rows. */
export function resolveProductGallery(product: GalleryProduct, rows: Record<string, any>[] = []) {
  const urls = Array.isArray(product.images)
    ? [...new Set(product.images.filter((url): url is string => typeof url === 'string' && !!url.trim()).map(url => url.trim()))]
    : [];
  const orderedRows = [...rows].sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
  const rowUrls = [...new Set(orderedRows.map(row => row.image_url).filter((url): url is string => typeof url === 'string' && !!url.trim()).map(url => url.trim()))];
  // Prefer the fuller source, and products.images on ties. Approval/migration
  // may have generated different storage URLs for the same photo in each source.
  const gallery = urls.length >= rowUrls.length ? urls : rowUrls;
  if (!gallery.length && product.main_image) gallery.push(product.main_image);
  return gallery.map((url, index) => ({
    ...orderedRows.find(row => row.image_url === url),
    id: orderedRows.find(row => row.image_url === url)?.id || `${product.id}-gallery-${index}`,
    product_id: product.id,
    image_url: url,
    display_order: index,
    is_main_image: index === 0,
    image_description: orderedRows.find(row => row.image_url === url)?.image_description || '',
  }));
}
