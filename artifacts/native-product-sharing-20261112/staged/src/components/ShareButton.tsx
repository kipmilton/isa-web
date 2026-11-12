import React, { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Share2, Copy, Check, Facebook, Twitter, MessageCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { SharingService } from '@/services/sharingService';
import { ProductService } from '@/services/productService';
import { buildProductShareData, shareNativeProduct, isShareCancelled } from '@/services/nativeProductShare';
import { ShareButtonProps } from '@/types/sharing';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';

export const ShareButton: React.FC<ShareButtonProps> = ({
  contentType,
  contentProduct,
  contentId,
  contentTitle,
  contentDescription,
  contentImage,
  className = '',
  variant = 'outline',
  size = 'sm',
  showText = true
}) => {
  const { toast } = useToast();
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [shareCaption, setShareCaption] = useState('');
  const sharingRef = useRef(false);

  const getContentIcon = () => {
    return <Share2 className="h-4 w-4" />;
  };

  const getContentLabel = () => {
    return 'Share';
  };

  const handleShare = async () => {
    if (sharingRef.current) return;
    sharingRef.current = true;
    setIsSharing(true);
    try {
      if (contentType === 'product') {
        const product = contentProduct || (await ProductService.getProduct(contentId)).data;
        if (!product) throw new Error('Product unavailable');
        const data = buildProductShareData(product);
        setShareUrl(data.url); setShareCaption(data.text);
        if (Capacitor.isNativePlatform()) {
          const result = await shareNativeProduct(product);
          if (result.status === 'shared' && result.imageUnavailable) toast({ title: 'Sharing product details', description: 'The photo was unavailable. The price and product link are included.' });
          return;
        }
        if (typeof navigator.share === 'function') {
          try { await navigator.share({ title: product.name, text: data.text }); return; }
          catch (error) { if (isShareCancelled(error)) return; }
        }
        setShowShareDialog(true);
        return;
      }
      let path = '/';

      switch (contentType) {
        case 'wishlist':
          path = '/?tab=wishlist';
          break;
        case 'cart':
          path = '/?tab=cart';
          break;
        case 'conversation':
          path = `/askmyplug?conversation=${contentId}`;
          break;
        default:
          path = `/product/${contentId}`;
          break;
      }

      const canonicalUrl = SharingService.getCanonicalShareUrl(path);
      setShareUrl(canonicalUrl);

      const shortDesc = contentDescription
        ? contentDescription.trim().slice(0, 150) + (contentDescription.trim().length > 150 ? '...' : '')
        : '';
      const shareText = shortDesc
        ? `*${contentTitle || 'Check this out on MyPlug'}*\n${shortDesc}\n\n${canonicalUrl}`
        : `*${contentTitle || 'Check this out on MyPlug'}*\n\n${canonicalUrl}`;

      if (Capacitor.isNativePlatform()) {
        try {
          await Share.share({
            title: contentTitle || 'Share on MyPlug',
            text: shareText,
            url: canonicalUrl,
            dialogTitle: contentTitle || 'Share on MyPlug',
          });
          return;
        } catch (err: any) {
          if (err?.message?.toLowerCase().includes('cancel') || err?.name === 'AbortError') {
            return;
          }
        }
      } else if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share({
            title: contentTitle || 'Share on MyPlug',
            text: shareText,
            url: canonicalUrl,
          });
          return;
        } catch (err: any) {
          if (err?.name === 'AbortError') return;
        }
      }

      setShowShareDialog(true);
    } catch (error) {
      console.error('Error opening share:', error);
      setShowShareDialog(true);
    } finally {
      sharingRef.current = false;
      setIsSharing(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      const success = await SharingService.copyToClipboard(shareUrl);
      if (success) {
        setCopied(true);
        toast({
          title: 'Link Copied!',
          description: 'Share link copied to clipboard.',
        });
        setTimeout(() => setCopied(false), 2000);
      } else {
        throw new Error('Clipboard access denied');
      }
    } catch (error) {
      console.error('Error copying link:', error);
      toast({
        title: 'Copy Failed',
        description: 'Failed to copy link to clipboard.',
        variant: 'destructive'
      });
    }
  };

  const handleSocialShare = (platform: 'facebook' | 'twitter' | 'whatsapp') => {
    const url = platform === 'whatsapp' && shareCaption ? `https://wa.me/?text=${encodeURIComponent(shareCaption)}` : SharingService.generateSocialShareUrl(platform, shareUrl, contentTitle, contentDescription);
    window.open(url, '_blank');
  };

  const getSocialIcon = (platform: 'facebook' | 'twitter' | 'whatsapp') => {
    switch (platform) {
      case 'facebook':
        return <Facebook className="h-4 w-4" />;
      case 'twitter':
        return <Twitter className="h-4 w-4" />;
      case 'whatsapp':
        return <MessageCircle className="h-4 w-4" />;
    }
  };

  return (
    <>
      <Button
        aria-label={isSharing ? 'Preparing product share' : 'Share'}
        onClick={(event) => { event.stopPropagation(); void handleShare(); }}
        disabled={isSharing}
        variant={variant}
        size={size}
        className={`flex items-center gap-2 ${className}`}
      >
        {getContentIcon()}
        {showText && (isSharing ? 'Preparing?' : getContentLabel())}
        {isSharing && <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current" />}
      </Button>

      <Dialog open={showShareDialog} onOpenChange={setShowShareDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Share2 className="h-5 w-5" />
              {contentType === 'product' ? 'Share your find' : 'Share'}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            {shareCaption && <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4">
              <p className="whitespace-pre-wrap break-words text-sm text-emerald-950">{shareCaption}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={async () => {
                const copied = await SharingService.copyToClipboard(shareCaption);
                toast({ title: copied ? 'Caption copied' : 'Could not copy caption' });
              }}>Copy caption</Button>
            </div>}
            {/* Content Preview */}
            {contentImage && (
              <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                <img 
                  src={contentImage} 
                  alt={contentTitle} 
                  className="w-12 h-12 object-cover rounded"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {contentTitle}
                  </p>
                  <p className="text-xs text-gray-500">
                    Shared via MyPlug
                  </p>
                </div>
              </div>
            )}

            {/* Share Link */}
            <div className="space-y-2">
              <Label htmlFor="share-url">Share Link</Label>
              <div className="flex gap-2">
                <Input
                  id="share-url"
                  value={shareUrl}
                  readOnly
                  className="flex-1"
                />
                <Button
                  onClick={handleCopyLink}
                  variant="outline"
                  size="sm"
                  className="px-3"
                >
                  {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            {/* Social Share Buttons */}
            <div className="space-y-2">
              <Label>Share on Social Media</Label>
              <div className="flex gap-2">
                <Button
                  onClick={() => handleSocialShare('facebook')}
                  variant="outline"
                  size="sm"
                  className="flex-1 flex items-center gap-2"
                >
                  {getSocialIcon('facebook')}
                  Facebook
                </Button>
                <Button
                  onClick={() => handleSocialShare('twitter')}
                  variant="outline"
                  size="sm"
                  className="flex-1 flex items-center gap-2"
                >
                  {getSocialIcon('twitter')}
                  Twitter
                </Button>
                <Button
                  onClick={() => handleSocialShare('whatsapp')}
                  variant="outline"
                  size="sm"
                  className="flex-1 flex items-center gap-2"
                >
                  {getSocialIcon('whatsapp')}
                  WhatsApp
                </Button>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2 pt-2">
              <Button
                onClick={() => setShowShareDialog(false)}
                variant="outline"
                className="flex-1"
              >
                Close
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default ShareButton;
