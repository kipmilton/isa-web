// @ts-nocheck
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Camera, Image as ImageIcon, Link as LinkIcon } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { ImageUploadService } from "@/services/imageUploadService";

interface VendorImageCaptureProps {
  onImageReady: (file: File) => void | Promise<void>;
  disabled?: boolean;
}

const VendorImageCapture = ({ onImageReady, disabled = false }: VendorImageCaptureProps) => {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [urlValue, setUrlValue] = useState("");
  const [processing, setProcessing] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewMeta, setPreviewMeta] = useState<{ width: number; height: number; sizeKb: number } | null>(null);
  const { toast } = useToast();

  const handleProcessFile = async (file: File) => {
    setProcessing(true);
    try {
      const { file: processed, width, height } = await ImageUploadService.prepareImageForUpload(file);
      setPreviewUrl(URL.createObjectURL(processed));
      setPreviewMeta({ width, height, sizeKb: processed.size / 1024 });
      await onImageReady(processed);
    } catch (error) {
      toast({
        title: "Image processing failed",
        description: error instanceof Error ? error.message : "Unable to process this image",
        variant: "destructive"
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleFileChange = async (files: FileList | null) => {
    if (!files || files.length === 0) {
      return;
    }
    await handleProcessFile(files[0]);
  };

  const handleUrlImport = async () => {
    const sourceUrl = urlValue.trim();
    if (!sourceUrl) {
      return;
    }

    setProcessing(true);
    try {
      const response = await fetch(sourceUrl);
      if (!response.ok) {
        throw new Error("Failed to fetch image from URL");
      }
      const blob = await response.blob();
      if (!blob.type.startsWith("image/")) {
        throw new Error("URL does not point to a valid image");
      }
      const file = new File([blob], `url-image-${Date.now()}.jpg`, { type: blob.type || "image/jpeg" });
      await handleProcessFile(file);
      setUrlValue("");
    } catch (error) {
      toast({
        title: "URL import failed",
        description: error instanceof Error ? error.message : "Unable to import image URL",
        variant: "destructive"
      });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-3 rounded-lg border p-3">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={disabled || processing}
          onClick={() => cameraInputRef.current?.click()}
        >
          <Camera className="mr-2 h-4 w-4" />
          Take Photo
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={disabled || processing}
          onClick={() => galleryInputRef.current?.click()}
        >
          <ImageIcon className="mr-2 h-4 w-4" />
          Choose from Gallery
        </Button>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={urlValue}
          onChange={(e) => setUrlValue(e.target.value)}
          placeholder="Enter URL (https://...)"
          disabled={disabled || processing}
        />
        <Button
          type="button"
          variant="secondary"
          onClick={handleUrlImport}
          disabled={disabled || processing || !urlValue.trim()}
        >
          <LinkIcon className="mr-2 h-4 w-4" />
          Enter URL
        </Button>
      </div>

      {previewUrl && previewMeta && (
        <div className="space-y-2">
          <div className="h-32 w-32 overflow-hidden rounded-md border">
            <img
              src={previewUrl}
              alt="Processed preview"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">{previewMeta.width}x{previewMeta.height}px</Badge>
            <Badge variant="secondary">{previewMeta.sizeKb.toFixed(1)}KB</Badge>
            <Badge variant="outline">JPEG 0.85</Badge>
          </div>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Input max 10MB. Auto center-crop square, resize 1000-2048px, and compress below ~500KB.
      </p>

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => handleFileChange(e.target.files)}
        className="hidden"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => handleFileChange(e.target.files)}
        className="hidden"
      />
    </div>
  );
};

export default VendorImageCapture;
