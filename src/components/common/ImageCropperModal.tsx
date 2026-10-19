import { downloadProductImage } from "@/services/remoteImageService";
import React, { useState, useRef, useEffect, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { RotateCw, ZoomIn, ZoomOut, Check, X, Crop, Sparkles } from "lucide-react";
import imageCompression from "browser-image-compression";

export interface ImageCropperModalProps {
  open: boolean;
  imageSrc: string | null;
  onClose: () => void;
  onCropComplete: (croppedFile: File, previewUrl: string) => void | Promise<void>;
  aspectRatio?: '1:1' | '4:5' | 'free';
  outputQuality?: number;
  outputResolution?: number; // e.g., 1200
  title?: string;
}

export const ImageCropperModal: React.FC<ImageCropperModalProps> = ({
  open,
  imageSrc,
  onClose,
  onCropComplete,
  aspectRatio: initialAspect = '1:1',
  outputResolution = 1200,
  title = "Adjust & Center Product Photo"
}) => {
  const [selectedRatio, setSelectedRatio] = useState<'1:1' | '4:5' | 'free'>(initialAspect);
  const [zoom, setZoom] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);
  const [position, setPosition] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [processing, setProcessing] = useState<boolean>(false);
  const [imageLoaded, setImageLoaded] = useState<boolean>(false);

  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | undefined;
    setPreviewSrc(null);
    setImageError(null);
    setImageLoaded(false);
    if (open && imageSrc && /^(blob:|data:)/i.test(imageSrc)) {
      // Local selections are already available; do not fetch data URLs (CSP may block it).
      setPreviewSrc(imageSrc);
    } else if (open && imageSrc) {
      downloadProductImage(imageSrc).then(blob => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setPreviewSrc(objectUrl);
      }).catch(error => {
        if (!cancelled) setImageError(error instanceof Error ? error.message : 'Unable to load image.');
      });
    }
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, imageSrc]);

  const [cropContainer, setCropContainer] = useState<HTMLDivElement | null>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  // Reset transform state when a new image is loaded
  useEffect(() => {
    if (open && imageSrc) {
      setZoom(1);
      setRotation(0);
      setPosition({ x: 0, y: 0 });
      setImageLoaded(false);
    }
  }, [open, imageSrc]);

  // Handle Drag / Pan with mouse
  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
    setDragStart({
      x: e.clientX - position.x,
      y: e.clientY - position.y
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Handle Touch Drag / Pan
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      setIsDragging(true);
      setDragStart({
        x: e.touches[0].clientX - position.x,
        y: e.touches[0].clientY - position.y
      });
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging || e.touches.length !== 1) return;
    setPosition({
      x: e.touches[0].clientX - dragStart.x,
      y: e.touches[0].clientY - dragStart.y
    });
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
  };

  // React delegates wheel events passively; zoom needs a cancellable listener.
  useEffect(() => {
    const container = cropContainer;
    if (!open || !container) return;
    const handleWheel = (event: WheelEvent) => {
      if (event.cancelable) event.preventDefault();
      const delta = event.deltaY * -0.0015;
      setZoom(prev => Math.min(Math.max(0.5, prev + delta), 3.5));
    };
    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => container.removeEventListener('wheel', handleWheel);
  }, [open, cropContainer]);

  const handleRotate = () => {
    setRotation(prev => (prev + 90) % 360);
  };

  const handleApplyCrop = async () => {
    if (!imageLoaded || processing || !imageRef.current || !cropContainer) return;
    setProcessing(true);

    try {
      const img = imageRef.current;
      const containerRect = cropContainer.getBoundingClientRect();

      // Determine aspect ratio dimensions for canvas
      let targetWidth = outputResolution;
      let targetHeight = outputResolution;
      if (selectedRatio === '4:5') {
        targetHeight = Math.round((outputResolution * 5) / 4);
      }

      const canvas = document.createElement("canvas");
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext("2d");

      if (!ctx) {
        throw new Error("Unable to create canvas context");
      }

      // Fill with clean background (white)
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, targetWidth, targetHeight);

      // Save canvas state
      ctx.save();

      // Move context origin to center of canvas
      ctx.translate(targetWidth / 2, targetHeight / 2);

      // Apply rotation
      ctx.rotate((rotation * Math.PI) / 180);

      // Scale factor mapping container visual pixels to target canvas pixels
      const scaleMultiplier = targetWidth / containerRect.width;

      // Apply zoom & position scaling
      const renderScale = zoom * scaleMultiplier;
      const renderX = position.x * scaleMultiplier;
      const renderY = position.y * scaleMultiplier;

      ctx.translate(renderX, renderY);
      ctx.scale(renderScale, renderScale);

      // Draw image centered
      const imgNaturalWidth = img.naturalWidth;
      const imgNaturalHeight = img.naturalHeight;

      // Fit initial image into visual container before zoom
      const containerAspect = containerRect.width / containerRect.height;
      const imgAspect = imgNaturalWidth / imgNaturalHeight;

      let drawW = containerRect.width;
      let drawH = containerRect.height;

      if (imgAspect > containerAspect) {
        // Image is wider
        drawW = containerRect.height * imgAspect;
        drawH = containerRect.height;
      } else {
        // Image is taller or equal
        drawW = containerRect.width;
        drawH = containerRect.width / imgAspect;
      }

      ctx.drawImage(
        img,
        -drawW / 2,
        -drawH / 2,
        drawW,
        drawH
      );

      ctx.restore();

      // Convert canvas to Blob
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(result => result ? resolve(result) : reject(new Error("Canvas export failed")), "image/jpeg", 0.92);
      });

      const rawFile = new File([blob], `product_crop_${Date.now()}.jpg`, {
        type: "image/jpeg"
      });

      // Auto-compress with browser-image-compression for ultra-fast load
      let finalFile = rawFile;
      try {
        finalFile = await imageCompression(rawFile, {
          maxSizeMB: 0.4, // Max 400KB
          maxWidthOrHeight: outputResolution,
          useWebWorker: true,
          fileType: "image/jpeg",
          initialQuality: 0.88
        });
      } catch {
        finalFile = rawFile;
      }

      const previewUrl = URL.createObjectURL(finalFile);
      try {
        await onCropComplete(finalFile, previewUrl);
      } finally {
        URL.revokeObjectURL(previewUrl);
      }
      setProcessing(false);
      onClose();

    } catch (err) {
      console.error("Crop error:", err);
      setImageError("Unable to save this image. Please try again.");
      setProcessing(false);
    }
  };

  if (!open || !imageSrc) return null;

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && !processing && onClose()}>
      <DialogContent className="w-[95vw] sm:w-full max-w-md sm:max-w-lg p-0 overflow-hidden bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-2xl z-[9999] max-h-[92vh] flex flex-col rounded-2xl">
        <DialogHeader className="p-3.5 sm:p-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-base font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Crop className="w-5 h-5 text-orange-500" />
              {title}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Drag photo to center your product. Use the slider or pinch to zoom.
          </DialogDescription>
        </DialogHeader>

        <div className="p-3.5 sm:p-4 space-y-3.5 overflow-y-auto flex-1">
          {/* Aspect Ratio Selector */}
          <div className="flex items-center justify-between bg-slate-100 dark:bg-slate-800/80 p-1.5 rounded-lg">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300 ml-2">Crop Shape:</span>
            <div className="flex gap-1">
              <Button
                type="button"
                size="sm"
                variant={selectedRatio === '1:1' ? 'default' : 'ghost'}
                onClick={() => setSelectedRatio('1:1')}
                className={`text-xs h-7 px-3 ${selectedRatio === '1:1' ? 'bg-orange-500 hover:bg-orange-600 text-white font-medium' : 'text-slate-600 dark:text-slate-300'}`}
              >
                1:1 Square (Grid Standard)
              </Button>
              <Button
                type="button"
                size="sm"
                variant={selectedRatio === '4:5' ? 'default' : 'ghost'}
                onClick={() => setSelectedRatio('4:5')}
                className={`text-xs h-7 px-3 ${selectedRatio === '4:5' ? 'bg-orange-500 hover:bg-orange-600 text-white font-medium' : 'text-slate-600 dark:text-slate-300'}`}
              >
                4:5 Fashion Portrait
              </Button>
            </div>
          </div>

          {/* Interactive Crop Viewport */}
          <div className="flex items-center justify-center bg-slate-950/90 rounded-xl p-2.5 sm:p-3 overflow-hidden">
            <div
              ref={setCropContainer}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              className={`relative overflow-hidden cursor-grab active:cursor-grabbing border-2 border-orange-500/80 rounded-lg shadow-inner bg-slate-900 transition-all ${
                selectedRatio === '1:1' ? 'w-56 h-56 sm:w-64 sm:h-64' : 'w-48 h-60 sm:w-56 sm:h-70'
              }`}
            >
              {/* Overlay grid lines */}
              <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3 z-20 border border-white/20">
                <div className="border-r border-b border-white/20" />
                <div className="border-r border-b border-white/20" />
                <div className="border-b border-white/20" />
                <div className="border-r border-b border-white/20" />
                <div className="border-r border-b border-white/20" />
                <div className="border-b border-white/20" />
                <div className="border-r border-white/20" />
                <div className="border-r border-white/20" />
                <div />
              </div>

              {/* Transformable Product Image */}
              <div
                className="w-full h-full flex items-center justify-center select-none pointer-events-none"
                style={{
                  transform: `translate(${position.x}px, ${position.y}px) rotate(${rotation}deg) scale(${zoom})`,
                  transformOrigin: "center center",
                  transition: isDragging ? "none" : "transform 0.05s ease-out"
                }}
              >
                {previewSrc && <img
                  ref={imageRef}
                  src={previewSrc}
                  alt="Crop preview"
                  onLoad={() => setImageLoaded(true)}
                  className="max-w-none w-full h-full object-cover pointer-events-none"
                  onError={() => { setImageLoaded(false); setImageError('Unable to decode this image. Please replace it.'); }}
                  draggable={false}
                />}
              </div>
            </div>
          </div>

          {imageError ? <p role="alert" className="text-sm text-red-600">{imageError}</p> :
            !imageLoaded && <p role="status" className="text-sm text-slate-500">Loading image...</p>}

          {/* Controls: Zoom & Rotate */}
          <div className="space-y-3 px-1">
            <div className="flex items-center gap-3">
              <ZoomOut className="w-4 h-4 text-slate-400" />
              <Slider
                value={[zoom]}
                min={0.5}
                max={3.0}
                step={0.05}
                onValueChange={(val) => setZoom(val[0])}
                className="flex-1"
              />
              <ZoomIn className="w-4 h-4 text-slate-400" />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRotate}
                className="h-8 px-2.5 text-xs flex items-center gap-1 border-slate-300 dark:border-slate-700"
                title="Rotate 90 degrees"
              >
                <RotateCw className="w-3.5 h-3.5" />
                Rotate
              </Button>
            </div>
          </div>
        </div>

        <DialogFooter className="p-3.5 sm:p-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={processing}
            className="text-xs h-9 px-4"
          >
            <X className="w-4 h-4 mr-1" />
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleApplyCrop}
            disabled={processing || !imageLoaded}
            className="text-xs h-9 px-5 bg-orange-500 hover:bg-orange-600 text-white font-medium shadow-sm"
          >
            {processing ? (
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 animate-spin" />
                Saving...
              </span>
            ) : (
              <span className="flex items-center gap-1.5">
                <Check className="w-4 h-4" />
                Apply & Save Crop
              </span>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ImageCropperModal;
