// @ts-nocheck
import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { 
  Upload, 
  Image as ImageIcon, 
  X, 
  Link as LinkIcon,
  Camera,
  Edit,
  Trash2,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Star
} from "lucide-react";
import { ImageUploadService } from "@/services/imageUploadService";
import { useToast } from "@/hooks/use-toast";
import ProductImageFallback from "@/components/ProductImageFallback";
import VendorImageCapture from "./VendorImageCapture";

import ImageCropperModal from "@/components/common/ImageCropperModal";
import { Crop } from "lucide-react";

interface ImageUploadProps {
  onImageUpload: (result: any) => void;
  onImageRemove: (imageUrl: string) => void;
  onSetMainImage?: (imageUrl: string) => void;
  onReorderImages?: (orderedUrls: string[]) => void;
  existingImages?: string[];
  mainImage?: string;
  multiple?: boolean;
  maxImages?: number;
}

interface ImageData {
  url: string;
  description: string;
  isMain: boolean;
  type: 'upload' | 'link';
}

const ImageUpload = ({ 
  onImageUpload, 
  onImageRemove, 
  onSetMainImage,
  onReorderImages,
  existingImages = [], 
  mainImage,
  multiple = false, 
  maxImages = 5 
}: ImageUploadProps) => {
  const [images, setImages] = useState<ImageData[]>([]);
  const [showLinkDialog, setShowLinkDialog] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkDescription, setLinkDescription] = useState("");
  const [uploading, setUploading] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const [editingImageIndex, setEditingImageIndex] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  // Initialize and sync images from existing images
  useEffect(() => {
    if (existingImages && existingImages.length > 0) {
      const activeMain = mainImage && existingImages.includes(mainImage) 
        ? mainImage 
        : existingImages[0];
      const initialImages = existingImages.map((url, index) => ({
        url,
        description: `Image ${index + 1}`,
        isMain: url === activeMain || index === 0,
        type: 'upload' as const
      }));
      setImages(initialImages);
    } else {
      setImages([]);
    }
  }, [existingImages, mainImage]);

  const handleMoveImage = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= images.length || fromIndex === toIndex) return;
    const nextImages = [...images];
    const [moved] = nextImages.splice(fromIndex, 1);
    nextImages.splice(toIndex, 0, moved);
    
    // Update isMain flags: index 0 is always the main image
    const updated = nextImages.map((img, idx) => ({
      ...img,
      isMain: idx === 0,
      description: img.description.startsWith('Image ') ? `Image ${idx + 1}` : img.description
    }));

    setImages(updated);
    const orderedUrls = updated.map(img => img.url);
    if (onReorderImages) {
      onReorderImages(orderedUrls);
    }
    if (onSetMainImage && orderedUrls.length > 0) {
      onSetMainImage(orderedUrls[0]);
    }
  };

  const handleMakeFirst = (index: number) => {
    handleMoveImage(index, 0);
  };

  // Intercept file selection to open interactive cropper
  const handleFileSelect = (files: FileList) => {
    if (images.length >= maxImages) {
      toast({
        title: "Maximum images reached",
        description: `You can only upload up to ${maxImages} images`,
        variant: "destructive"
      });
      return;
    }

    const file = files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setEditingImageIndex(null);
      setCropImageSrc(reader.result as string);
      setCropModalOpen(true);
    };
    reader.readAsDataURL(file);
  };

  const handleReCropExisting = (index: number) => {
    const targetImage = images[index];
    if (!targetImage) return;
    setEditingImageIndex(index);
    setCropImageSrc(targetImage.url);
    setCropModalOpen(true);
  };

  const handleCropComplete = async (croppedFile: File) => {
    setUploading(true);
    try {
      const result = await ImageUploadService.uploadImage(croppedFile);
      
      if (result.error) {
        throw new Error(result.error);
      }

      if (editingImageIndex !== null && editingImageIndex >= 0 && editingImageIndex < images.length) {
        // Replacing existing cropped image
        const updated = [...images];
        const oldUrl = updated[editingImageIndex].url;
        updated[editingImageIndex] = {
          ...updated[editingImageIndex],
          url: result.url
        };
        setImages(updated);
        onImageRemove(oldUrl);
        onImageUpload(result);
        if (updated[editingImageIndex].isMain && onSetMainImage) {
          onSetMainImage(result.url);
        }
        if (onReorderImages) {
          onReorderImages(updated.map(i => i.url));
        }
        toast({
          title: "Image Updated",
          description: "Product photo has been recropped and saved."
        });
      } else {
        // Adding new image
        const newImage: ImageData = {
          url: result.url,
          description: `Image ${images.length + 1}`,
          isMain: images.length === 0,
          type: 'upload'
        };

        const nextList = [...images, newImage];
        setImages(nextList);
        onImageUpload(result);
        if (images.length === 0 && onSetMainImage) {
          onSetMainImage(result.url);
        }
        if (onReorderImages) {
          onReorderImages(nextList.map(i => i.url));
        }
        
        toast({
          title: "Success",
          description: "Product photo centered and uploaded successfully."
        });
      }
    } catch (error) {
      toast({
        title: "Upload Failed",
        description: error instanceof Error ? error.message : "Failed to upload image",
        variant: "destructive"
      });
    } finally {
      setUploading(false);
      setEditingImageIndex(null);
      setCropImageSrc(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleCapturedImage = async (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setEditingImageIndex(null);
      setCropImageSrc(reader.result as string);
      setCropModalOpen(true);
    };
    reader.readAsDataURL(file);
  };

  const handleLinkAdd = () => {
    if (!linkUrl.trim()) {
      toast({
        title: "Error",
        description: "Please enter a valid image URL",
        variant: "destructive"
      });
      return;
    }

    if (images.length >= maxImages) {
      toast({
        title: "Maximum images reached",
        description: `You can only add up to ${maxImages} images`,
        variant: "destructive"
      });
      return;
    }

    const newImage: ImageData = {
      url: linkUrl.trim(),
      description: linkDescription.trim() || `Image ${images.length + 1}`,
      isMain: images.length === 0,
      type: 'link'
    };

    setImages(prev => [...prev, newImage]);
    onImageUpload({ url: linkUrl.trim() });
    
    setLinkUrl("");
    setLinkDescription("");
    setShowLinkDialog(false);
    
    toast({
      title: "Success",
      description: "Image link added successfully"
    });
  };

  const handleImageRemove = (imageUrl: string) => {
    setImages(prev => {
      const newImages = prev.filter(img => img.url !== imageUrl);
      // If we removed the main image, make the first remaining image the main one
      if (newImages.length > 0 && !newImages.some(img => img.isMain)) {
        newImages[0].isMain = true;
      }
      return newImages;
    });
    onImageRemove(imageUrl);
  };

  const handleSetMainImage = (imageUrl: string) => {
    setImages(prev => prev.map(img => ({
      ...img,
      isMain: img.url === imageUrl
    })));
    if (onSetMainImage) {
      onSetMainImage(imageUrl);
    }
  };

  const handleDescriptionChange = (imageUrl: string, description: string) => {
    setImages(prev => prev.map(img => 
      img.url === imageUrl ? { ...img, description } : img
    ));
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFileSelect(files);
    }
  };

  return (
    <div className="space-y-4">
      {/* Upload Area */}
      <div
        className={`border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-gray-400 transition-colors ${
          uploading ? 'opacity-50 pointer-events-none' : ''
        }`}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        <div className="space-y-4">
          <VendorImageCapture
            onImageReady={handleCapturedImage}
            disabled={images.length >= maxImages || uploading}
          />
          <div className="flex justify-center">
            <Camera className="w-12 h-12 text-gray-400" />
          </div>
          <div>
            <p className="text-lg font-medium text-gray-900">
              Upload Product Images
            </p>
            <p className="text-sm text-gray-600">
              Drag and drop images here, or click to browse
            </p>
            <p className="text-xs text-blue-600 font-medium mt-1">
              ✨ Interactive Image Cropper included: Center product in 1:1 Square or 4:5 Portrait
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {images.length}/{maxImages} images uploaded
            </p>
          </div>
          <div className="flex justify-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={images.length >= maxImages || uploading}
            >
              <Upload className="w-4 h-4 mr-2" />
              Upload Image
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowLinkDialog(true)}
              disabled={images.length >= maxImages}
            >
              <LinkIcon className="w-4 h-4 mr-2" />
              Add Image Link
            </Button>
          </div>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => e.target.files && handleFileSelect(e.target.files)}
          className="hidden"
        />
      </div>

      {/* Image Grid */}
      {images.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <Label className="text-sm font-semibold text-gray-900">
              Product Images ({images.length}/{maxImages})
            </Label>
            <span className="text-xs text-blue-600 bg-blue-50 border border-blue-100 rounded px-2 py-0.5 font-medium flex items-center gap-1">
              <GripVertical className="w-3 h-3" /> Drag cards or use arrows below to change ranking (Image 1 is Main)
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {images.map((image, index) => {
              const isDragging = draggedIndex === index;
              const isOver = dragOverIndex === index;

              return (
                <Card 
                  key={image.url} 
                  draggable={true}
                  onDragStart={(e) => {
                    setDraggedIndex(index);
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dragOverIndex !== index) {
                      setDragOverIndex(index);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (draggedIndex !== null && draggedIndex !== index) {
                      handleMoveImage(draggedIndex, index);
                    }
                    setDraggedIndex(null);
                    setDragOverIndex(null);
                  }}
                  onDragEnd={() => {
                    setDraggedIndex(null);
                    setDragOverIndex(null);
                  }}
                  className={`relative group transition-all duration-200 cursor-grab active:cursor-grabbing border ${
                    isDragging 
                      ? 'opacity-40 scale-95 border-dashed border-blue-400' 
                      : isOver 
                      ? 'border-blue-500 ring-2 ring-blue-300 scale-[1.02]' 
                      : index === 0 
                      ? 'border-blue-400 shadow-sm' 
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <CardContent className="p-0">
                    <div className="relative">
                      <ProductImageFallback
                        product={{
                          main_image: image.url,
                          name: image.description
                        }}
                        className="w-full h-48 object-cover rounded-t-lg select-none pointer-events-none"
                        alt={image.description}
                      />
                      
                      {/* Image Actions Overlay */}
                      <div className="absolute top-2 right-2 flex gap-1 z-10">
                        <Button
                          size="icon"
                          type="button"
                          variant="secondary"
                          className="w-8 h-8 bg-white/95 hover:bg-white text-slate-700 shadow-sm border border-slate-200"
                          title="Re-Crop / Center Photo"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleReCropExisting(index);
                          }}
                        >
                          <Crop className="w-4 h-4 text-orange-600" />
                        </Button>
                        {!image.isMain && index > 0 && (
                          <Button
                            size="icon"
                            type="button"
                            variant="secondary"
                            className="w-8 h-8 bg-white/95 hover:bg-white text-amber-600 shadow-sm border border-amber-200"
                            title="Move to #1 (Make Main Image)"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMakeFirst(index);
                            }}
                          >
                            <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                          </Button>
                        )}
                        <Button
                          size="icon"
                          type="button"
                          variant="destructive"
                          className="w-8 h-8 bg-red-500/90 hover:bg-red-500 shadow-sm"
                          title="Delete Image"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleImageRemove(image.url);
                          }}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>

                      {/* Rank & Main Badges */}
                      <div className="absolute top-2 left-2 flex items-center gap-1 z-10">
                        <Badge className={`${index === 0 ? 'bg-blue-600 text-white font-bold' : 'bg-gray-800/80 text-white text-xs'}`}>
                          #{index + 1} {index === 0 ? '(Main)' : ''}
                        </Badge>
                        <span className="p-1 bg-black/40 rounded text-white" title="Drag to reorder">
                          <GripVertical className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                    
                    <div className="p-3 space-y-3">
                      <div>
                        <Label className="text-xs text-gray-600">Description</Label>
                        <Textarea
                          value={image.description}
                          onChange={(e) => handleDescriptionChange(image.url, e.target.value)}
                          placeholder="e.g., Front view, Side view, Detail shot..."
                          className="text-sm h-14 resize-none mt-1"
                        />
                      </div>

                      {/* Move Ranking Controls Bar */}
                      <div className="flex items-center justify-between border-t border-gray-100 pt-2 text-xs">
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs"
                            disabled={index === 0}
                            title="Move Earlier in Ranking"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMoveImage(index, index - 1);
                            }}
                          >
                            <ChevronLeft className="w-3.5 h-3.5 mr-0.5" /> Move Up
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs"
                            disabled={index === images.length - 1}
                            title="Move Later in Ranking"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMoveImage(index, index + 1);
                            }}
                          >
                            Move Down <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
                          </Button>
                        </div>

                        {index !== 0 ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-xs text-blue-600 hover:text-blue-800 hover:bg-blue-50 font-medium"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMakeFirst(index);
                            }}
                          >
                            Make #1
                          </Button>
                        ) : (
                          <span className="text-blue-600 font-semibold text-[11px] flex items-center gap-0.5">
                            ★ Primary Photo
                          </span>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Add Image Link Dialog */}
      <Dialog open={showLinkDialog} onOpenChange={setShowLinkDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Image Link</DialogTitle>
            <DialogDescription>
              Enter the URL of an image and provide a description for it.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="imageUrl">Image URL *</Label>
              <Input
                id="imageUrl"
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://example.com/image.jpg"
              />
            </div>
            <div>
              <Label htmlFor="imageDescription">Description</Label>
              <Textarea
                id="imageDescription"
                value={linkDescription}
                onChange={(e) => setLinkDescription(e.target.value)}
                placeholder="e.g., Front view, Side view, Detail shot..."
                rows={3}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowLinkDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleLinkAdd}>
              Add Image
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Interactive Image Cropper Modal */}
      <ImageCropperModal
        open={cropModalOpen}
        imageSrc={cropImageSrc}
        onClose={() => {
          setCropModalOpen(false);
          setCropImageSrc(null);
          setEditingImageIndex(null);
        }}
        onCropComplete={handleCropComplete}
      />
    </div>
  );
};

export default ImageUpload;
