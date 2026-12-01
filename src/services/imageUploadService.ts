// @ts-nocheck
import { supabase } from "@/integrations/supabase/client";

export class ImageUploadService {
  private static readonly INPUT_MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
  private static readonly TARGET_MAX_FILE_SIZE = 500 * 1024; // 500KB
  private static readonly ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  private static readonly MIN_OUTPUT_SIZE = 1000;
  private static readonly MAX_OUTPUT_SIZE = 2048;
  private static readonly JPEG_QUALITY = 0.85;

  static validateImage(file: File) {
    if (file.size > this.INPUT_MAX_FILE_SIZE) {
      return {
        isValid: false,
        error: `File size must be less than 10MB. Current size: ${(file.size / (1024 * 1024)).toFixed(2)}MB`
      };
    }

    if (!this.ALLOWED_TYPES.includes(file.type)) {
      return {
        isValid: false,
        error: `File type not supported. Please use: ${this.ALLOWED_TYPES.join(", ")}`
      };
    }

    return { isValid: true };
  }

  static async getImageDimensions(file: File): Promise<{ width: number; height: number }> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const imageUrl = URL.createObjectURL(file);

      img.onload = () => {
        URL.revokeObjectURL(imageUrl);
        resolve({ width: img.width, height: img.height });
      };
      img.onerror = () => {
        URL.revokeObjectURL(imageUrl);
        reject(new Error("Failed to get image dimensions"));
      };

      img.src = imageUrl;
    });
  }

  static async compressImage(file: File): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const imageUrl = URL.createObjectURL(file);

      img.onload = () => {
        URL.revokeObjectURL(imageUrl);
        (async () => {
          try {
            const squareSize = Math.min(img.width, img.height);
            const cropX = Math.floor((img.width - squareSize) / 2);
            const cropY = Math.floor((img.height - squareSize) / 2);
            const targetSize = Math.min(this.MAX_OUTPUT_SIZE, Math.max(this.MIN_OUTPUT_SIZE, squareSize));
            let outputWidth = targetSize;
            let outputHeight = targetSize;
            let quality = this.JPEG_QUALITY;

            const renderCanvas = (width: number, height: number) => {
              const canvas = document.createElement("canvas");
              canvas.width = width;
              canvas.height = height;
              const ctx = canvas.getContext("2d");
              if (!ctx) {
                throw new Error("Canvas is not available");
              }

              ctx.drawImage(
                img,
                cropX,
                cropY,
                squareSize,
                squareSize,
                0,
                0,
                width,
                height
              );
              return canvas;
            };

            const exportJpeg = (canvas: HTMLCanvasElement, jpegQuality: number) =>
              new Promise<Blob>((blobResolve, blobReject) => {
                canvas.toBlob(
                  (blob) => (blob ? blobResolve(blob) : blobReject(new Error("Failed to compress image"))),
                  "image/jpeg",
                  jpegQuality
                );
              });

            let canvas = renderCanvas(outputWidth, outputHeight);
            let blob = await exportJpeg(canvas, quality);

            while (blob.size > this.TARGET_MAX_FILE_SIZE && (quality > 0.55 || outputWidth > 900)) {
              if (quality > 0.55) {
                quality = Math.max(0.55, quality - 0.07);
              } else {
                outputWidth = Math.floor(outputWidth * 0.9);
                outputHeight = outputWidth;
                canvas = renderCanvas(outputWidth, outputHeight);
              }
              blob = await exportJpeg(canvas, quality);
            }

            resolve(blob);
          } catch (error) {
            reject(error instanceof Error ? error : new Error("Failed to compress image"));
          }
        })();
      };

      img.onerror = () => {
        URL.revokeObjectURL(imageUrl);
        reject(new Error("Failed to load image"));
      };
      img.src = imageUrl;
    });
  }

  static async prepareImageForUpload(file: File): Promise<{ file: File; width: number; height: number }> {
    const validation = this.validateImage(file);
    if (!validation.isValid) {
      throw new Error(validation.error || "Invalid image");
    }

    const compressedBlob = await this.compressImage(file);
    const processedFile = new File(
      [compressedBlob],
      `${file.name.replace(/\.[^/.]+$/, "") || "image"}.jpg`,
      { type: "image/jpeg" }
    );
    const dimensions = await this.getImageDimensions(processedFile);

    return {
      file: processedFile,
      width: dimensions.width,
      height: dimensions.height
    };
  }

  static async uploadImage(file: File, bucket: string = 'product-images') {
    try {
      const validation = this.validateImage(file);
      if (!validation.isValid) {
        return { error: validation.error, url: '' };
      }

      const compressedBlob = file.type === "image/jpeg" && file.size <= this.TARGET_MAX_FILE_SIZE
        ? file
        : await this.compressImage(file);

      // Generate unique filename
      const fileName = `${Math.random().toString(36).substring(2)}.jpg`;
      const filePath = `${fileName}`;

      // Upload file to Supabase Storage
      const { data, error } = await supabase.storage
        .from(bucket)
        .upload(filePath, compressedBlob, {
          cacheControl: '3600',
          contentType: "image/jpeg",
          upsert: false
        });

      if (error) {
        console.error('Upload error:', error);
        return { error: error.message, url: '' };
      }

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from(bucket)
        .getPublicUrl(filePath);

      return { error: null, url: publicUrl };
    } catch (error) {
      console.error('Upload exception:', error);
      return { error: 'Upload failed', url: '' };
    }
  }

  static async uploadBannerImage(file: File, bucket: string = 'promotion-images') {
    try {
      const validation = this.validateImage(file);
      if (!validation.isValid) {
        return { error: validation.error, url: '' };
      }

      // Preserve aspect ratio (do NOT square-crop banners); resize to max 1600px wide if large
      const compressedBlob = await new Promise<Blob>((resolve, reject) => {
        const img = new Image();
        const objectUrl = URL.createObjectURL(file);
        img.onload = () => {
          URL.revokeObjectURL(objectUrl);
          const maxDim = 1600;
          let width = img.width;
          let height = img.height;
          if (width > maxDim || height > maxDim) {
            const scale = maxDim / Math.max(width, height);
            width = Math.round(width * scale);
            height = Math.round(height * scale);
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) return reject(new Error('Canvas unavailable'));
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error('Compression failed'))),
            'image/jpeg',
            0.85
          );
        };
        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Failed to load image'));
        };
        img.src = objectUrl;
      });

      const fileName = `promo-${Date.now()}-${Math.random().toString(36).substring(2, 8)}.jpg`;

      // Try primary bucket first; fall back to existing public product-images/promotions/ if bucket not created yet
      let targetBucket = bucket;
      let filePath = fileName;
      let { error } = await supabase.storage
        .from(targetBucket)
        .upload(filePath, compressedBlob, {
          cacheControl: '3600',
          contentType: 'image/jpeg',
          upsert: false
        });

      if (error && bucket !== 'product-images') {
        targetBucket = 'product-images';
        filePath = `promotions/${fileName}`;
        const fallback = await supabase.storage
          .from(targetBucket)
          .upload(filePath, compressedBlob, {
            cacheControl: '3600',
            contentType: 'image/jpeg',
            upsert: false
          });
        error = fallback.error;
      }

      if (error) {
        console.error('Banner upload error:', error);
        return { error: error.message, url: '' };
      }

      const { data: { publicUrl } } = supabase.storage
        .from(targetBucket)
        .getPublicUrl(filePath);

      return { error: null, url: publicUrl };
    } catch (error: any) {
      console.error('Banner upload exception:', error);
      return { error: error?.message || 'Upload failed', url: '' };
    }
  }

  static async deleteImage(path: string, bucket: string = 'product-images') {
    return await supabase.storage
      .from(bucket)
      .remove([path]);
  }
}
