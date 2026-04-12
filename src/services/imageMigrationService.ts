// @ts-nocheck
import { supabase } from '@/integrations/supabase/client';
import { ImageUploadService } from './imageUploadService';

export interface ImageMigrationResult {
  url: string;
  error: string | null;
}

export interface ImageMigrationProgress {
  total: number;
  completed: number;
  failed: number;
  current: string;
  status: 'idle' | 'processing' | 'completed' | 'error';
  errors: Array<{ url: string; error: string }>;
}

export class ImageMigrationService {
  private static readonly REQUEST_TIMEOUT_MS = 30000;
  private static readonly SUPABASE_DOMAINS = ['supabase.co', 'supabase.in'];

  static isSupabaseUrl(url: string): boolean {
    if (!url) return false;
    try {
      const normalized = url.trim();
      const parsed = new URL(normalized, window.location.origin);
      return this.SUPABASE_DOMAINS.some(domain => parsed.host.includes(domain));
    } catch {
      return false;
    }
  }

  static extractFilenameFromUrl(url: string): string {
    try {
      const parsed = new URL(url, window.location.origin);
      const pathname = parsed.pathname;
      const filename = pathname.split('/').filter(Boolean).pop() || 'image';
      return filename.split('?')[0].split('#')[0] || 'image';
    } catch {
      return `image-${Date.now()}`;
    }
  }

  static async downloadImage(url: string): Promise<Blob> {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), this.REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        mode: 'cors',
        credentials: 'omit',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36'
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.startsWith('image/')) {
        throw new Error(`Unsupported content type: ${contentType}`);
      }

      const blob = await response.blob();
      if (!blob || blob.size === 0) {
        throw new Error('Downloaded image is empty');
      }

      return blob;
    } finally {
      window.clearTimeout(timeoutId);
    }
  }

  static blobToFile(blob: Blob, filename: string): File {
    return new File([blob], filename, { type: blob.type || 'image/jpeg' });
  }

  static async migrateImageUrl(imageUrl: string): Promise<ImageMigrationResult> {
    if (!imageUrl || this.isSupabaseUrl(imageUrl)) {
      return { url: imageUrl, error: null };
    }

    try {
      const blob = await this.downloadImage(imageUrl);
      const filename = this.extractFilenameFromUrl(imageUrl);
      const file = this.blobToFile(blob, filename);
      const uploadResult = await ImageUploadService.uploadImage(file, 'product-images');

      if (uploadResult.error) {
        return { url: '', error: uploadResult.error };
      }

      return { url: uploadResult.url, error: null };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to migrate image';
      return { url: '', error: message };
    }
  }

  static async migrateProductImages(productId: string): Promise<ImageMigrationProgress> {
    const progress: ImageMigrationProgress = {
      total: 0,
      completed: 0,
      failed: 0,
      current: '',
      status: 'processing',
      errors: []
    };

    try {
      const { data: product, error: fetchError } = await supabase
        .from('products')
        .select('id, main_image, images, product_images(*)')
        .eq('id', productId)
        .single();

      if (fetchError || !product) {
        throw new Error(fetchError?.message || 'Product not found');
      }

      const migrationItems: Array<{ type: 'main' | 'images' | 'product_images'; url: string; index?: number; imageId?: string }> = [];

      if (product.main_image && !this.isSupabaseUrl(product.main_image)) {
        migrationItems.push({ type: 'main', url: product.main_image });
      }

      if (Array.isArray(product.images)) {
        product.images.forEach((url: string, index: number) => {
          if (url && !this.isSupabaseUrl(url)) {
            migrationItems.push({ type: 'images', url, index });
          }
        });
      }

      if (Array.isArray(product.product_images)) {
        product.product_images.forEach((image: any) => {
          if (image?.image_url && !this.isSupabaseUrl(image.image_url)) {
            migrationItems.push({ type: 'product_images', url: image.image_url, imageId: image.id });
          }
        });
      }

      progress.total = migrationItems.length;
      if (progress.total === 0) {
        progress.status = 'completed';
        return progress;
      }

      const updatedImages = Array.isArray(product.images) ? [...product.images] : [];
      const productImageUpdates: Array<{ id: string; image_url: string }> = [];
      let updatedMainImage: string | undefined;

      for (const item of migrationItems) {
        progress.current = item.url;
        const result = await this.migrateImageUrl(item.url);

        if (result.error || !result.url) {
          progress.failed += 1;
          progress.errors.push({ url: item.url, error: result.error || 'Unknown migration error' });
        } else {
          progress.completed += 1;

          if (item.type === 'main') {
            updatedMainImage = result.url;
          }

          if (item.type === 'images' && typeof item.index === 'number') {
            updatedImages[item.index] = result.url;
          }

          if (item.type === 'product_images' && item.imageId) {
            productImageUpdates.push({ id: item.imageId, image_url: result.url });
          }
        }
      }

      const productUpdates: Record<string, unknown> = {};
      if (updatedMainImage) {
        productUpdates.main_image = updatedMainImage;
      }
      if (updatedImages.length > 0) {
        productUpdates.images = updatedImages;
      }

      if (Object.keys(productUpdates).length > 0) {
        const { error: updateError } = await supabase
          .from('products')
          .update(productUpdates)
          .eq('id', productId);

        if (updateError) {
          throw new Error(updateError.message);
        }
      }

      for (const update of productImageUpdates) {
        await supabase
          .from('product_images')
          .update({ image_url: update.image_url })
          .eq('id', update.id);
      }

      progress.status = progress.failed > 0 ? 'error' : 'completed';
      return progress;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Migration failed';
      progress.status = 'error';
      progress.errors.push({ url: 'general', error: message });
      return progress;
    }
  }
}
