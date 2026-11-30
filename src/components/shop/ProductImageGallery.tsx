import { useRef, useState, type MouseEvent } from "react";
import { ChevronLeft, ChevronRight, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import ProductImageFallback from "@/components/ProductImageFallback";
import type { Product, ProductImage } from "@/types/product";

interface ProductImageGalleryProps {
  product: Product;
  images: ProductImage[];
  currentIndex: number;
  onSelectIndex: (index: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onOpenLightbox: () => void;
}

const ProductImageGallery = ({
  product,
  images,
  currentIndex,
  onSelectIndex,
  onPrev,
  onNext,
  onOpenLightbox,
}: ProductImageGalleryProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isZooming, setIsZooming] = useState(false);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });
  const [lensPos, setLensPos] = useState({ left: 33, top: 33 });

  const activeImageUrl = images[currentIndex]?.image_url || product.main_image || "";
  const activeCaption = images[currentIndex]?.image_description || "";

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current || !activeImageUrl) return;
    const rect = containerRef.current.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const relY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    // Lens size is 34% x 34%; clamp lens box inside container bounds
    const lensHalf = 17;
    const leftPct = Math.max(0, Math.min(100 - lensHalf * 2, relX * 100 - lensHalf));
    const topPct = Math.max(0, Math.min(100 - lensHalf * 2, relY * 100 - lensHalf));

    setLensPos({ left: leftPct, top: topPct });
    setZoomPos({ x: relX * 100, y: relY * 100 });
  };

  return (
    <div className="space-y-3">
      {/* Desktop: vertical thumbnail rail on the LEFT + main photo on the RIGHT.
          Mobile: main photo on top + horizontal thumbnail row underneath. */}
      <div className="flex flex-col-reverse md:flex-row gap-3 sm:gap-4 items-stretch">
        {/* Left Vertical Thumbnail Rail (Desktop) / Bottom Row (Mobile) */}
        {images.length > 1 && (
          <div className="flex md:flex-col gap-2.5 overflow-x-auto md:overflow-y-auto md:max-h-[520px] pb-1 md:pb-0 md:pr-1 shrink-0 scrollbar-hide">
            {images.map((image, index) => {
              const isActive = index === currentIndex;
              return (
                <button
                  key={image.id || index}
                  type="button"
                  onClick={() => onSelectIndex(index)}
                  onMouseEnter={() => onSelectIndex(index)}
                  aria-label={`View photo ${index + 1}`}
                  className={`relative w-16 h-16 sm:w-[74px] sm:h-[74px] shrink-0 rounded-xl overflow-hidden bg-white border-2 transition-all cursor-pointer ${
                    isActive
                      ? "border-orange-500 ring-2 ring-orange-500/20 shadow-sm"
                      : "border-slate-200 hover:border-slate-400 opacity-80 hover:opacity-100"
                  }`}
                >
                  <ProductImageFallback
                    product={{
                      main_image: image.image_url,
                      name: image.image_description || `Image ${index + 1}`,
                    }}
                    className="w-full h-full object-cover"
                    alt={image.image_description || `Image ${index + 1}`}
                  />
                </button>
              );
            })}
          </div>
        )}

        {/* Main Image + Hover-to-Zoom Magnifier */}
        <div className="relative flex-1 min-w-0">
          <div
            ref={containerRef}
            onMouseEnter={() => activeImageUrl && setIsZooming(true)}
            onMouseLeave={() => setIsZooming(false)}
            onMouseMove={handleMouseMove}
            onClick={onOpenLightbox}
            className="relative aspect-square w-full bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden group cursor-zoom-in select-none"
          >
            <ProductImageFallback
              product={{
                id: product.id,
                name: product.name,
                main_image: activeImageUrl,
              }}
              className="w-full h-full object-cover"
              alt={activeCaption || product.name}
            />

            {/* Translucent Hover Focus Lens (Desktop lg+) */}
            {isZooming && activeImageUrl && (
              <div
                aria-hidden="true"
                className="hidden lg:block absolute w-[34%] h-[34%] rounded-lg border-2 border-orange-500/80 bg-white/25 backdrop-blur-[1px] shadow-md pointer-events-none z-20"
                style={{
                  left: `${lensPos.left}%`,
                  top: `${lensPos.top}%`,
                }}
              />
            )}

            {/* Subtle Hover Hint Badge */}
            {!isZooming && activeImageUrl && (
              <div className="hidden lg:inline-flex items-center gap-1.5 absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-slate-900/70 backdrop-blur-sm text-white text-[11px] font-medium pointer-events-none opacity-85 group-hover:opacity-100 transition-opacity">
                <ZoomIn className="w-3.5 h-3.5" />
                Hover to zoom · Click to expand
              </div>
            )}

            {/* Prev / Next Controls */}
            {images.length > 1 && (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  aria-label="Previous image"
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-30 h-9 w-9 rounded-full bg-white/90 hover:bg-white shadow-md opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPrev();
                  }}
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  aria-label="Next image"
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-30 h-9 w-9 rounded-full bg-white/90 hover:bg-white shadow-md opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                  onClick={(e) => {
                    e.stopPropagation();
                    onNext();
                  }}
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </>
            )}
          </div>

          {/* Amazon-style Side Zoom Preview Panel (Desktop lg+) */}
          {isZooming && activeImageUrl && (
            <div
              aria-hidden="true"
              className="hidden lg:block absolute top-0 left-[calc(100%+24px)] w-[460px] xl:w-[540px] h-full z-40 rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden pointer-events-none"
            >
              <div
                className="w-full h-full bg-no-repeat"
                style={{
                  backgroundImage: `url("${activeImageUrl}")`,
                  backgroundSize: "250%",
                  backgroundPosition: `${zoomPos.x}% ${zoomPos.y}%`,
                }}
              />
            </div>
          )}
        </div>
      </div>

      {activeCaption && activeCaption !== "Main Product Image" && (
        <p className="text-center md:text-left md:pl-[90px] text-xs text-slate-500">
          {activeCaption}
        </p>
      )}
    </div>
  );
};

export default ProductImageGallery;
