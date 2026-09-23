import { useState, useEffect } from 'react';
import { normalizeAppAssetUrl } from '@/lib/appConfig';

interface ProductImageFallbackProps {
  product: any;
  className?: string;
  alt?: string;
  onClick?: () => void;
}

const ProductImageFallback = ({ product, className = "", alt = "", onClick }: ProductImageFallbackProps) => {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [imageError, setImageError] = useState(false);

  // Get all available images for this product
  const getAvailableImages = () => {
    if (!product) return [];
    const rawImages: string[] = [];

    // 1. If product_images relation exists and has is_main_image, prioritize it
    if (product.product_images && Array.isArray(product.product_images)) {
      const mainImg = product.product_images.find((img: any) => img.is_main_image);
      if (mainImg?.image_url) {
        rawImages.push(mainImg.image_url);
      }
    }

    // 2. Add main_image
    if (product.main_image) {
      rawImages.push(product.main_image);
    }

    // 3. Add image_url
    if (product.image_url) {
      rawImages.push(product.image_url);
    }

    // 4. Add images array or string
    if (product.images) {
      if (Array.isArray(product.images)) {
        rawImages.push(...product.images);
      } else if (typeof product.images === 'string') {
        try {
          const parsed = JSON.parse(product.images);
          if (Array.isArray(parsed)) {
            rawImages.push(...parsed);
          } else if (product.images.trim()) {
            rawImages.push(product.images.trim());
          }
        } catch {
          if (product.images.trim()) {
            rawImages.push(product.images.trim());
          }
        }
      }
    }

    // 5. Add any remaining product_images
    if (product.product_images && Array.isArray(product.product_images)) {
      product.product_images.forEach((img: any) => {
        if (img?.image_url) {
          rawImages.push(img.image_url);
        }
      });
    }

    // Filter, normalize all asset URLs, and deduplicate
    const normalized = rawImages
      .filter((img): img is string => typeof img === 'string' && img.trim() !== '')
      .map(img => normalizeAppAssetUrl(img));

    return Array.from(new Set(normalized));
  };

  const availableImages = getAvailableImages();

  // Reset index if product changes
  useEffect(() => {
    setCurrentImageIndex(0);
    setImageError(false);
  }, [product?.id, product?.main_image]);

  const handleImageError = () => {
    if (currentImageIndex < availableImages.length - 1) {
      setCurrentImageIndex(prev => prev + 1);
    } else {
      setImageError(true);
    }
  };

  const handleImageLoad = () => {
    setImageError(false);
  };

  // If we have available images and haven't exhausted all options
  if (availableImages.length > 0 && currentImageIndex < availableImages.length && !imageError) {
    return (
      <img 
        src={availableImages[currentImageIndex]} 
        alt={alt || product?.name || "Product image"} 
        className={className}
        onClick={onClick}
        onError={handleImageError}
        onLoad={handleImageLoad}
      />
    );
  }

  // Final fallback - show clean placeholder
  return (
    <div 
      className={`${className} bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center relative overflow-hidden`}
      onClick={onClick}
    >
      <div className="flex flex-col items-center justify-center p-4 text-center">
        <span className="text-slate-400 text-xs font-medium">No Image</span>
      </div>
    </div>
  );
};

export default ProductImageFallback;
