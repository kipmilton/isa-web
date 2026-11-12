import ProductImageViewer from "./ProductImageViewer";
import { freshStorageImageUrl } from "@/lib/imageFreshness";
import { useCatalogRefresh } from "@/hooks/useCatalogRefresh";
import { useBackDismiss } from "@/hooks/useBackDismiss";
import React, { useState, useEffect, useRef, useMemo } from "react";
import { 
  X, 
  Heart, 
  ShoppingCart, 
  Star, 
  ChevronRight, 
  ChevronLeft, 
  Package, 
  Store, 
  PenLine, 
  Share2,
  Loader2, 
  Check, 
  ShieldCheck 
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useCurrency } from "@/hooks/useCurrency";
import { supabase } from "@/integrations/supabase/client";
import { ProductConditionBadge } from "@/utils/productCondition";
import { ProductService } from "@/services/productService";
import { Capacitor } from "@capacitor/core";
import { buildProductShareData, shareNativeProduct } from "@/services/nativeProductShare";

// Lazy-load sub-modals so main dashboard chunk is fast and lightweight
const VendorStorefrontModal = React.lazy(() => import("./VendorStorefrontModal"));

const ORANGE = "#FF6A00";
const TEAL = "#0F6E56";
const NAVY = "#12294B";

export interface ProductDetailModalProps {
  product: any;
  onClose: () => void;
  cartItemIds: string[];
  likedItemIds: string[];
  onAddToCart: (product: any) => void;
  onToggleLike: (product: any) => void;
  similarProducts: any[];
  onSelectProduct: (product: any) => void;
  user: any;
}

export default function ProductDetailModal({
  product: initialProduct,
  onClose,
  cartItemIds,
  likedItemIds,
  onAddToCart,
  onToggleLike,
  similarProducts,
  onSelectProduct,
  user
}: ProductDetailModalProps) {
  useBackDismiss(true, onClose);
  const refreshRevision = useCatalogRefresh();
  const [freshProduct, setFreshProduct] = useState<any>(null);
  const product = freshProduct?.id === initialProduct.id ? { ...initialProduct, ...freshProduct } : initialProduct;
  useEffect(() => {
    let cancelled = false;
    ProductService.getProduct(initialProduct.id).then(({ data, error }) => {
      if (!cancelled && !error && data) setFreshProduct({ ...data, image_url: data.main_image });
    });
    return () => { cancelled = true; };
  }, [initialProduct.id, refreshRevision]);
  const [imageIndex, setImageIndex] = useState(0);
  const [showImageViewer, setShowImageViewer] = useState(false);
  const suppressGalleryClick = useRef(false);
  const galleryTouchStart = useRef<{ x: number; y: number } | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [sharingProduct, setSharingProduct] = useState(false);
  const shareBusy = useRef(false);
  const reviewRequest = useRef(0);
  const [reviews, setReviews] = useState<any[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [vendorDetails, setVendorDetails] = useState<{
    name: string;
    logo?: string | null;
    location?: string | null;
    description?: string | null;
  }>({
    name: product.vendor_store_name || product.vendor_name || product.brand?.name || product.brand || "MyPlug Verified Partner",
    logo: product.vendor_logo || null,
    location: product.vendor_location || null,
    description: null
  });

  const [showStorefront, setShowStorefront] = useState(false);
  const [isWritingReview, setIsWritingReview] = useState(false);
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const { toast } = useToast();
  const { formatPrice } = useCurrency();
  const similarRef = useRef<HTMLDivElement>(null);
  const paused = useRef(false);
  const resumeTimeout = useRef<any>(null);

  const [productAttributes, setProductAttributes] = useState<any[]>([]);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [selectedStyle, setSelectedStyle] = useState<string | null>(null);

  // Fetch real vendor profile from database
  useEffect(() => {
    setImageIndex(0);
    setShowImageViewer(false);
    setSelectedSize(null);
    setSelectedColor(null);
    setSelectedStyle(null);

    const vId = product?.vendor_id || product?.vendorId;
    if (vId) {
      (supabase as any)
        .from("public_vendor_profiles")
        .select("id, brand_name, company, first_name, last_name, logo_url, avatar_url, store_description, preferences")
        .eq("id", vId)
        .maybeSingle()
        .then(({ data }: any) => {
          if (data) {
            const realName = data.brand_name || data.company || 
              (data.first_name && data.last_name ? `${data.first_name} ${data.last_name}` : data.first_name) ||
              vendorDetails.name;
            let prefsDesc: string | null = null;
            if (data.preferences) {
              try {
                const parsed = typeof data.preferences === 'string' ? JSON.parse(data.preferences) : data.preferences;
                prefsDesc = parsed?.store_description || null;
              } catch {
                prefsDesc = null;
              }
            }
            setVendorDetails({
              name: realName,
              logo: data.logo_url || data.avatar_url || null,
              description: data.store_description || prefsDesc || null
            });
          }
        })
        .catch(() => {});
    } else {
      setVendorDetails({
        name: product.brand?.name || product.brand || "MyPlug Verified Partner",
        logo: null,
        description: null
      });
    }

    if (product?.id) {
      loadProductReviews(product.id);
      ProductService.getProductAttributes(product.id).then(attrs => {
        setProductAttributes(attrs || []);
      }).catch(() => setProductAttributes([]));
    }
  }, [product?.id, refreshRevision]);

  const sizeAttribute = useMemo(() => {
    const attr = productAttributes?.find(a => 
      ['size', 'shoe size', 'sizes', 'clothing size'].includes((a.attribute_name || '').toLowerCase().trim())
    );
    if (attr) return attr.attribute_value;
    const fromSpecs = (product?.specifications as any)?.attributes?.['Size'] || 
                      (product?.specifications as any)?.attributes?.['size'] ||
                      (product?.specifications as any)?.['size'];
    return fromSpecs || null;
  }, [productAttributes, product]);

  const availableSizes = useMemo(() => {
    if (!sizeAttribute) return [];
    return String(sizeAttribute).split(',').map((s: string) => s.trim()).filter(Boolean);
  }, [sizeAttribute]);

  const colorAttribute = useMemo(() => {
    const attr = productAttributes?.find(a => 
      ['color', 'colors', 'colour', 'shade'].includes((a.attribute_name || '').toLowerCase().trim())
    );
    if (attr) return attr.attribute_value;
    const fromSpecs = (product?.specifications as any)?.attributes?.['Color'] || 
                      (product?.specifications as any)?.attributes?.['color'] ||
                      (product?.specifications as any)?.['color'];
    return fromSpecs || null;
  }, [productAttributes, product]);

  const styleAttribute = useMemo(() => {
    const attr = productAttributes?.find(a => 
      ['style', 'styles', 'fit', 'type'].includes((a.attribute_name || '').toLowerCase().trim())
    );
    if (attr) return attr.attribute_value;
    const fromSpecs = (product?.specifications as any)?.attributes?.['Style'] || 
                      (product?.specifications as any)?.attributes?.['style'] ||
                      (product?.specifications as any)?.['style'];
    return fromSpecs || null;
  }, [productAttributes, product]);

  useEffect(() => {
    setReviews([]);
    return () => { reviewRequest.current += 1; };
  }, [product?.id]);

  // Fetch real reviews from database
  const loadProductReviews = async (productId: string) => {
    const request = ++reviewRequest.current;
    setLoadingReviews(true);
    try {
      const { data, error } = await ProductService.getProductReviews(productId);

      if (request !== reviewRequest.current) return;
      if (!error && data) {
        setReviews(data);
      } else {
        // Preserve the last successful reviews during a network outage.
      }
    } catch (e) {
      console.warn("Could not load reviews:", e);
      // Keep the previous successful reviews while offline.
    } finally {
      if (request === reviewRequest.current) setLoadingReviews(false);
    }
  };

  const handleSubmitInlineReview = async () => {
    if (!user?.id) {
      toast({ title: "Sign in required", description: "Please sign in to leave a review.", variant: "destructive" });
      return;
    }
    if (!newComment.trim()) {
      toast({ title: "Comment required", description: "Please enter your review comment.", variant: "destructive" });
      return;
    }

    setSubmittingReview(true);
    try {
      const existing = await ProductService.getUserReview(product.id, user.id);
      const { error } = existing
        ? await ProductService.updateProductReview(existing.id, { rating: newRating, comment: newComment.trim() })
        : await ProductService.createProductReview({ product_id: product.id, user_id: user.id, rating: newRating, comment: newComment.trim() });

      if (error) throw error;

      toast({ title: "Review submitted!", description: "Thank you for sharing your feedback." });
      setNewComment("");
      setNewRating(5);
      setIsWritingReview(false);
      await loadProductReviews(product.id);
    } catch (e: any) {
      toast({ title: "Submission failed", description: e.message || "Could not submit review.", variant: "destructive" });
    } finally {
      setSubmittingReview(false);
    }
  };

  useEffect(() => {
    const el = similarRef.current;
    if (!el) return;
    let frame: number;
    const step = () => {
      if (!paused.current && el) {
        el.scrollLeft += 0.6;
        if (el.scrollLeft >= el.scrollWidth - el.clientWidth) {
          el.scrollLeft = 0;
        }
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [product?.id]);

  function pauseAutoScroll() {
    paused.current = true;
    if (resumeTimeout.current) clearTimeout(resumeTimeout.current);
  }
  function resumeAutoScrollLater() {
    resumeTimeout.current = setTimeout(() => {
      paused.current = false;
    }, 2500);
  }

  async function handleShare() {
    if (shareBusy.current) return;
    shareBusy.current = true; setSharingProduct(true);
    try { await performShare(); }
    catch { toast({ title: 'Could not open sharing', description: 'Please try again.', variant: 'destructive' }); }
    finally { shareBusy.current = false; setSharingProduct(false); }
  }

  async function performShare() {
    const { url: canonicalUrl, text: shareText } = buildProductShareData(product);

    if (Capacitor.isNativePlatform()) {
      const result = await shareNativeProduct(product);
      if (result.status === 'shared' && result.imageUnavailable) toast({ title: 'Sharing product details', description: 'The photo was unavailable. The price and product link are included.' });
      return;
    } else if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: product.name,
          text: shareText,
          url: canonicalUrl,
        });
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(canonicalUrl);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      const waUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
      window.open(waUrl, '_blank');
    }
  }

  const images = useMemo(() => {
    const rawImages = Array.isArray(product.images) && product.images.length > 0
      ? product.images
      : [product.image_url || product.main_image || product.color || "#FAF8F5"];
    return rawImages.filter((url: unknown): url is string => typeof url === 'string' && Boolean(url))
      .map((url: string) => refreshRevision ? freshStorageImageUrl(url, refreshRevision) : url);
  }, [product.images, product.image_url, product.main_image, product.color, refreshRevision]);

  // Fetch and decode adjacent photos before the customer navigates to them.
  useEffect(() => {
    if (images.length < 2) return;
    const adjacent = new Set([
      images[(imageIndex + 1) % images.length],
      images[(imageIndex - 1 + images.length) % images.length],
    ]);
    adjacent.forEach(src => {
      if (!src || src.startsWith('#')) return;
      const image = new Image();
      image.src = src;
      void image.decode().catch(() => {});
    });
  }, [images, imageIndex]);

  if (!product) return null;

  // Calculate real average rating
  const hasDbReviews = reviews.length > 0;
  const dbRatingAverage = hasDbReviews
    ? (reviews.reduce((acc, r) => acc + (Number(r.rating) || 5), 0) / reviews.length).toFixed(1)
    : null;
  const productStoredRating = product.rating || product.average_rating ? Number(product.rating || product.average_rating).toFixed(1) : null;
  const avgRating = dbRatingAverage || productStoredRating;
  const totalReviewCount = hasDbReviews ? reviews.length : (product.review_count || product.reviewCount || 0);

  const isInCart = cartItemIds.includes(String(product.id));
  const isLiked = likedItemIds.includes(String(product.id));
  const vendorId = product.vendor_id || product.vendorId;

  return (
    <>
      <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4">
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
        <div
          className="relative flex w-full max-w-md md:max-w-5xl flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl"
          style={{ 
            maxHeight: "min(88dvh, calc(100dvh - max(var(--sat, 28px), env(safe-area-inset-top, 28px)) - 16px))" 
          }}
        >
          {/* Top Grab Indicator for Bottom Sheet */}
          <div className="sm:hidden absolute top-2 left-1/2 -translate-x-1/2 w-10 h-1 rounded-full bg-white/60 dark:bg-slate-500/60 z-30 pointer-events-none" />

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
            {/* Image Gallery Banner */}
            <div
              className="relative h-64 sm:h-72 md:h-96 w-full bg-slate-100 dark:bg-slate-800 overflow-hidden touch-pan-y"
              onTouchStart={(event) => {
                suppressGalleryClick.current = false;
                galleryTouchStart.current = event.touches.length === 1
                  ? { x: event.touches[0].clientX, y: event.touches[0].clientY }
                  : null;
              }}
              onTouchCancel={() => { galleryTouchStart.current = null; }}
              onTouchEnd={(event) => {
                const start = galleryTouchStart.current;
                galleryTouchStart.current = null;
                if (!start || images.length < 2) return;
                const dx = event.changedTouches[0].clientX - start.x;
                const dy = event.changedTouches[0].clientY - start.y;
                if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
                  suppressGalleryClick.current = true;
                  setImageIndex((i) => (i + (dx < 0 ? 1 : -1) + images.length) % images.length);
                }
              }}
            >
              {images[imageIndex]?.startsWith("http") || images[imageIndex]?.startsWith("data:") ? (
                <button type="button" className="h-full w-full cursor-zoom-in" aria-label="View product photos full screen"
                  onClick={() => { if (!suppressGalleryClick.current) setShowImageViewer(true); suppressGalleryClick.current = false; }}>
                  <img
                    src={images[imageIndex]}
                    alt={product.name}
                    draggable={false}
                    className="h-full w-full object-cover select-none"
                  />
                  <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white">Tap to enlarge</span>
                </button>
              ) : (
                <div 
                  className="h-full w-full flex items-center justify-center"
                  style={{ backgroundColor: images[imageIndex] || "#E2E8F0" }}
                >
                  <Package className="h-16 w-16 text-slate-400" />
                </div>
              )}

              {/* Close button */}
              <button
                onClick={onClose}
                className="absolute right-3.5 top-3.5 z-30 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 dark:bg-slate-900/95 text-slate-800 dark:text-slate-100 shadow-lg border border-slate-200/50 dark:border-slate-700/50 transition hover:scale-105 active:scale-95"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>

              {/* Share button */}
              <button
                onClick={handleShare}
                disabled={sharingProduct}
                className="absolute right-14 top-3.5 z-30 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 dark:bg-slate-900/95 text-slate-800 dark:text-slate-100 shadow-lg border border-slate-200/50 dark:border-slate-700/50 transition hover:scale-105 active:scale-95"
                aria-label={sharingProduct ? "Preparing product image" : "Share product"}
              >
                {sharingProduct ? <Loader2 className="h-4 w-4 animate-spin" /> : shareCopied ? <Check className="h-4 w-4 text-emerald-600" /> : <Share2 className="h-4 w-4" />}
              </button>

              {shareCopied && (
                <span className="absolute right-3.5 top-14 z-30 rounded-full bg-black/85 backdrop-blur-sm px-2.5 py-1 text-[10px] font-medium text-white shadow-lg">
                  Link copied
                </span>
              )}

              {/* Gallery Navigation Arrows */}
              {images.length > 1 && (
                <>
                  <button
                    onClick={() => setImageIndex((i) => (i - 1 + images.length) % images.length)}
                    className="absolute z-20 left-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 dark:bg-slate-900/90 text-slate-800 dark:text-slate-100 shadow-md transition hover:scale-110"
                    aria-label="Previous image"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setImageIndex((i) => (i + 1) % images.length)}
                    className="absolute z-20 right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 dark:bg-slate-900/90 text-slate-800 dark:text-slate-100 shadow-md transition hover:scale-110"
                    aria-label="Next image"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>

                  {/* Dot indicators */}
                  <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5 bg-black/30 backdrop-blur-sm px-2.5 py-1 rounded-full">
                    {images.map((_, i) => (
                      <span
                        key={i}
                        className={`h-1.5 rounded-full transition-all ${
                          i === imageIndex ? "w-4 bg-white" : "w-1.5 bg-white/50"
                        }`}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Product Info & Actions */}
            <div className="p-4 sm:p-5 md:p-8">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <ProductConditionBadge product={product} size="sm" />
                  {product.category && (
                    <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">{product.category}</span>
                  )}
                </div>
                <h2 className="text-base sm:text-lg md:text-2xl font-bold text-slate-900 dark:text-white leading-snug">
                  {product.name}
                </h2>
              </div>
              <p className="mt-2 text-xs sm:text-sm md:text-base leading-relaxed text-slate-600 dark:text-slate-300">
                {product.description || "Premium quality product available on MyPlug with reliable delivery and customer satisfaction guarantee."}
              </p>
              
              <div className="mt-3 flex items-center justify-between">
                <p className="text-xl sm:text-2xl font-extrabold" style={{ color: ORANGE }}>
                  {formatPrice(product.price)}
                </p>
                {avgRating ? (
                  <div className="flex items-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-full">
                    <Star className="h-3.5 w-3.5 fill-current text-amber-400" />
                    {avgRating} ({totalReviewCount} {totalReviewCount === 1 ? 'review' : 'reviews'})
                  </div>
                ) : (
                  <div className="flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-full">
                    <Star className="h-3.5 w-3.5 text-slate-400" />
                    No reviews yet
                  </div>
                )}
              </div>

              {/* Options / Variants: Size, Color, Style */}
              {(availableSizes.length > 0 || colorAttribute || styleAttribute) && (
                <div className="mt-3 space-y-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
                  {/* Size Selector */}
                  {availableSizes.length > 0 && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Size:
                        </span>
                        {selectedSize && (
                          <span className="text-xs font-semibold text-slate-900 dark:text-white">
                            Selected: <span className="text-[#FF6A00]">{selectedSize}</span>
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {availableSizes.map((sz: string) => {
                          const isSelected = selectedSize === sz;
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => setSelectedSize(sz)}
                              className={`min-w-[36px] px-2.5 py-1 text-xs font-bold rounded-lg border transition-all ${
                                isSelected
                                  ? "bg-[#FF6A00] text-white border-[#FF6A00] shadow-sm"
                                  : "bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                              }`}
                            >
                              {sz}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Color Display */}
                  {colorAttribute && (
                    <div className="space-y-0.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                        Color:
                      </span>
                      <div className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {colorAttribute}
                      </div>
                    </div>
                  )}

                  {/* Style Display */}
                  {styleAttribute && (
                    <div className="space-y-0.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                        Style:
                      </span>
                      <div className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {styleAttribute}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Action Buttons */}
              <div className="mt-4 flex gap-2.5">
                <button
                  onClick={() => onAddToCart({
                    ...product,
                    selected_size: selectedSize || undefined,
                    selected_color: selectedColor || colorAttribute || undefined,
                    selected_style: selectedStyle || styleAttribute || undefined,
                    selected_attributes: {
                      ...(selectedSize ? { size: selectedSize } : {}),
                      ...(selectedColor || colorAttribute ? { color: selectedColor || colorAttribute } : {}),
                      ...(selectedStyle || styleAttribute ? { style: selectedStyle || styleAttribute } : {})
                    }
                  })}
                  className="flex flex-1 items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold text-white shadow-md transition hover:opacity-95"
                  style={{ backgroundColor: isInCart ? TEAL : ORANGE }}
                >
                  <ShoppingCart className="h-4 w-4" />
                  {isInCart ? "In cart" : "Add to cart"}
                </button>
                <button
                  onClick={() => onToggleLike(product)}
                  className="flex items-center justify-center gap-2 rounded-full border border-slate-200 dark:border-slate-700 px-4 py-3 text-sm font-semibold bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  <Heart
                    className="h-4 w-4"
                    style={{
                      color: isLiked ? ORANGE : "#64748B",
                      fill: isLiked ? ORANGE : "none"
                    }}
                  />
                </button>
              </div>

              {/* Real Vendor / Brand Card (No Address Displayed) */}
              <div className="mt-5 flex items-center justify-between rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/60 p-3.5">
                <div className="flex items-center gap-3">
                  <span 
                    className="flex h-11 w-11 items-center justify-center rounded-2xl text-sm font-bold text-white shadow-sm overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700"
                    style={{ backgroundColor: NAVY }}
                  >
                    {vendorDetails.logo ? (
                      <img src={vendorDetails.logo} alt={vendorDetails.name} className="h-full w-full object-cover" />
                    ) : (
                      vendorDetails.name.charAt(0).toUpperCase()
                    )}
                  </span>
                  <div>
                    <p className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Sold by</p>
                    <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1">
                      {vendorDetails.name}
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                    </p>
                  </div>
                </div>

                {vendorId && (
                  <React.Suspense fallback={null}>
                    <button
                      onClick={() => setShowStorefront(true)}
                      className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border border-orange-200 dark:border-orange-900/60 bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 transition hover:bg-orange-100"
                    >
                      <Store className="h-3.5 w-3.5" /> Visit store
                    </button>
                  </React.Suspense>
                )}
              </div>

              {/* Customer Reviews Section (With Inline Expandable Review Form) */}
              <div className="mt-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-1.5">
                    <Star className={`h-4 w-4 ${avgRating ? 'fill-current text-amber-400' : 'text-slate-400'}`} />
                    <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                      {avgRating ? `${avgRating} · ` : ''}{reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}
                    </p>
                  </div>
                  <button
                    onClick={() => setIsWritingReview(v => !v)}
                    className="flex items-center gap-1 text-xs font-bold"
                    style={{ color: ORANGE }}
                  >
                    <PenLine className="h-3.5 w-3.5" /> {isWritingReview ? "Close Form" : "Write a review"}
                  </button>
                </div>

                {/* Inline Review Form */}
                {isWritingReview && (
                  <div className="rounded-2xl p-3.5 bg-slate-50 dark:bg-slate-800/90 border border-orange-200 dark:border-orange-900/60 space-y-3 mb-3.5 shadow-sm animate-in fade-in zoom-in-95">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">Rate and review</span>
                      <button 
                        onClick={() => setIsWritingReview(false)}
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">Your Rating</label>
                      <div className="flex gap-1.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setNewRating(star)}
                            className="p-0.5 transition hover:scale-110"
                          >
                            <Star
                              className="h-5 w-5"
                              style={{
                                color: star <= newRating ? "#F5B942" : "#CBD5E1",
                                fill: star <= newRating ? "#F5B942" : "none"
                              }}
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">Your Comment</label>
                      <Textarea
                        value={newComment}
                        onChange={(e) => setNewComment(e.target.value)}
                        placeholder="What did you love or how could this product improve?"
                        rows={2}
                        className="rounded-xl text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
                      />
                    </div>

                    <div className="flex justify-end gap-2 pt-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setIsWritingReview(false)}
                        className="rounded-xl text-xs h-8"
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        disabled={submittingReview}
                        onClick={handleSubmitInlineReview}
                        className="rounded-xl text-xs h-8 text-white font-bold"
                        style={{ backgroundColor: ORANGE }}
                      >
                        {submittingReview ? "Submitting..." : "Submit Review"}
                      </Button>
                    </div>
                  </div>
                )}

                <div className="space-y-2.5">
                  {loadingReviews ? (
                    <div className="p-3 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse h-16" />
                  ) : reviews.length > 0 ? (
                    reviews.map((r, i) => (
                      <div key={r.id || i} className="rounded-xl p-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700/60">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">{[r.profiles?.first_name, r.profiles?.last_name].filter(Boolean).join(" ") || "Customer"}</p>
                          <span className="text-[10px] text-slate-400">
                            {r.created_at ? new Date(r.created_at).toLocaleDateString() : "Recent"}
                          </span>
                        </div>
                        <div className="mt-1 flex gap-0.5">
                          {Array.from({ length: 5 }).map((_, s) => (
                            <Star
                              key={s}
                              className="h-3 w-3"
                              style={{
                                color: s < (r.rating || 5) ? "#F5B942" : "#CBD5E1",
                                fill: s < (r.rating || 5) ? "#F5B942" : "none"
                              }}
                            />
                          ))}
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{r.comment || r.text}</p>
                        {r.vendor_reply?.body && (
                          <div className="mt-3 ml-3 border-l-2 border-orange-300 pl-3" aria-label="Vendor reply to this review">
                            <p className="text-xs font-semibold text-orange-700 dark:text-orange-300">{vendorDetails.name}</p>
                            <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-slate-600 dark:text-slate-300">{r.vendor_reply.body}</p>
                          </div>
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="rounded-xl p-4 bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700/60 text-center">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        No reviews written for this product yet.
                      </p>
                      <button
                        onClick={() => setIsWritingReview(true)}
                        className="mt-2 text-xs font-bold underline"
                        style={{ color: ORANGE }}
                      >
                        Be the first to write a review
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Similar Products — Auto Scrolling */}
              {similarProducts.length > 0 && (
                <div className="mt-6">
                  <p className="mb-2.5 text-xs sm:text-sm font-bold text-slate-900 dark:text-white">Similar products</p>
                  <div
                    ref={similarRef}
                    onPointerDown={pauseAutoScroll}
                    onPointerUp={resumeAutoScrollLater}
                    onPointerLeave={resumeAutoScrollLater}
                    className="no-scrollbar flex gap-3 overflow-x-auto pb-1"
                  >
                    {similarProducts
                      .filter((sp) => sp.id !== product.id)
                      .slice(0, 10)
                      .map((sp) => {
                        const spImg = sp.image_url || (Array.isArray(sp.images) ? sp.images[0] : null);
                        return (
                          <button
                            key={sp.id}
                            onClick={() => onSelectProduct(sp)}
                            className="w-28 sm:w-32 flex-shrink-0 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-left overflow-hidden shadow-sm transition hover:shadow-md"
                          >
                            <div className="h-20 sm:h-24 w-full bg-slate-100 dark:bg-slate-900">
                              {spImg ? (
                                <img src={spImg} alt={sp.name} className="h-full w-full object-cover" />
                              ) : (
                                <div className="h-full w-full flex items-center justify-center text-slate-400 text-xs">
                                  <Package className="h-5 w-5" />
                                </div>
                              )}
                            </div>
                            <div className="p-2">
                              <p className="line-clamp-1 text-[11px] font-semibold text-slate-800 dark:text-slate-200">{sp.name}</p>
                              <p className="mt-0.5 text-[11px] font-bold" style={{ color: ORANGE }}>{formatPrice(sp.price)}</p>
                            </div>
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {showImageViewer && (
        <ProductImageViewer
          images={images}
          index={imageIndex}
          productName={product.name}
          onIndexChange={setImageIndex}
          onClose={() => setShowImageViewer(false)}
        />
      )}

      {/* Storefront Modal */}
      <React.Suspense fallback={null}>
        <VendorStorefrontModal
          isOpen={showStorefront}
          onClose={() => setShowStorefront(false)}
          vendorId={vendorId}
          vendorName={vendorDetails.name}
          vendorLogo={vendorDetails.logo}
          vendorDescription={vendorDetails.description || undefined}
          vendorLocation={vendorDetails.location || undefined}
          onSelectProduct={onSelectProduct}
          onAddToCart={onAddToCart}
          onToggleLike={onToggleLike}
          cartItemIds={cartItemIds}
          likedItemIds={likedItemIds}
        />
      </React.Suspense>
    </>
  );
}
