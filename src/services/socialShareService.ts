export interface ShareMetadata {
  title: string;
  description: string;
  image: string;
  url: string;
  type: 'product' | 'cart' | 'wishlist' | 'conversation';
}

const SUPABASE_STORAGE_URL = "https://cwaeldxeuqxzcohnflun.supabase.co/storage/v1/object/public";

export class SocialShareService {
  private static readonly BASE_URL = 'https://www.myplug.co.ke';
  private static readonly DEFAULT_IMAGE = 'https://www.myplug.co.ke/myplug-share-banner.png';
  private static readonly DEFAULT_TITLE = 'MyPlug - Shop Through Chat Kenya | Do It Anyway';
  private static readonly DEFAULT_DESCRIPTION = 'Kenya\'s first Shop Through Chat marketplace. Browse products, chat with vendors, pay securely. Fast delivery in Nairobi & nationwide. 🛍️';

  static generateUTMParameters(medium: string = 'social', source: string = 'share'): string {
    return `?utm_source=${source}&utm_medium=${medium}&utm_campaign=share`;
  }

  static truncateDescription(text?: string | null, maxLength: number = 150): string {
    if (!text) return '';
    const clean = text.replace(/\s+/g, ' ').trim();
    if (clean.length <= maxLength) return clean;
    return clean.substring(0, maxLength).trim() + '...';
  }

  static generateProductMetadata(product: any, shareUrl: string): ShareMetadata {
    if (!product) {
      return {
        title: this.DEFAULT_TITLE,
        description: this.DEFAULT_DESCRIPTION,
        image: this.DEFAULT_IMAGE,
        url: shareUrl || this.BASE_URL,
        type: 'product'
      };
    }

    const rawUrl = shareUrl || `${this.BASE_URL}/product/${product.id}`;
    const utmUrl = rawUrl.includes('?') ? rawUrl : rawUrl + this.generateUTMParameters('social', 'product_share');
    const rawImage = product.main_image || product.image_url || (Array.isArray(product.images) && product.images[0]) || null;
    
    const description = product.description 
      ? this.truncateDescription(product.description, 150)
      : `Check out ${product.name} on MyPlug - Shop Through Chat Kenya!`;

    return {
      title: product.name ? `${product.name} | MyPlug` : this.DEFAULT_TITLE,
      description,
      image: this.getAbsoluteImageUrl(rawImage),
      url: utmUrl,
      type: 'product'
    };
  }

  static generateCartMetadata(cartItems: any[] = [], shareUrl: string): ShareMetadata {
    const rawUrl = shareUrl || `${this.BASE_URL}/cart`;
    const utmUrl = rawUrl.includes('?') ? rawUrl : rawUrl + this.generateUTMParameters('social', 'cart_share');
    const itemCount = Array.isArray(cartItems) ? cartItems.length : 0;
    
    return {
      title: `🛒 Shared Cart on MyPlug`,
      description: itemCount > 0 
        ? `Check out these ${itemCount} curated items on MyPlug - Shop Through Chat Kenya!`
        : `Check out this shopping cart on MyPlug - Kenya's first Shop Through Chat marketplace!`,
      image: this.DEFAULT_IMAGE,
      url: utmUrl,
      type: 'cart'
    };
  }

  static generateWishlistMetadata(wishlistItems: any[] = [], shareUrl: string): ShareMetadata {
    const rawUrl = shareUrl || `${this.BASE_URL}/wishlist`;
    const utmUrl = rawUrl.includes('?') ? rawUrl : rawUrl + this.generateUTMParameters('social', 'wishlist_share');
    const itemCount = Array.isArray(wishlistItems) ? wishlistItems.length : 0;
    
    return {
      title: `❤️ Shared Wishlist on MyPlug`,
      description: itemCount > 0
        ? `Check out these ${itemCount} favorites on MyPlug - Shop Through Chat Kenya!`
        : `Check out this wishlist on MyPlug - Kenya's first Shop Through Chat marketplace!`,
      image: this.DEFAULT_IMAGE,
      url: utmUrl,
      type: 'wishlist'
    };
  }

  static generateConversationMetadata(conversation: any = {}, shareUrl: string): ShareMetadata {
    const rawUrl = shareUrl || `${this.BASE_URL}/chat`;
    const utmUrl = rawUrl.includes('?') ? rawUrl : rawUrl + this.generateUTMParameters('social', 'conversation_share');
    const titleTopic = conversation?.title || conversation?.conversation?.title || 'shopping';
    
    return {
      title: `💬 Shared Chat with MyPlug`,
      description: `Check out this conversation about ${titleTopic} on MyPlug - Shop Through Chat Kenya!`,
      image: this.DEFAULT_IMAGE,
      url: utmUrl,
      type: 'conversation'
    };
  }

  static buildWhatsAppMessage(metadata: ShareMetadata): string {
    const title = metadata.title.replace(/\s*\|\s*MyPlug\s*$/i, '').trim();
    const desc = metadata.description.trim();
    
    if (desc && desc !== title) {
      return `*${title}*\n${desc}\n\n${metadata.url}`;
    }
    return `*${title}*\n\n${metadata.url}`;
  }

  static generateSocialShareUrls(metadata: ShareMetadata) {
    const encodedUrl = encodeURIComponent(metadata.url);
    const encodedTitle = encodeURIComponent(metadata.title);
    const encodedDescription = encodeURIComponent(metadata.description);
    const encodedImage = encodeURIComponent(metadata.image);
    const formattedWhatsAppText = encodeURIComponent(this.buildWhatsAppMessage(metadata));

    return {
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
      twitter: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`,
      whatsapp: `https://wa.me/?text=${formattedWhatsAppText}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
      telegram: `https://t.me/share/url?url=${encodedUrl}&text=${encodedTitle}`,
      reddit: `https://reddit.com/submit?url=${encodedUrl}&title=${encodedTitle}`,
      pinterest: `https://pinterest.com/pin/create/button/?url=${encodedUrl}&media=${encodedImage}&description=${encodedDescription}`
    };
  }

  static updatePageMetaTags(metadata: ShareMetadata) {
    if (typeof document === 'undefined') return;

    // Update Open Graph tags
    this.updateMetaTag('og:title', metadata.title);
    this.updateMetaTag('og:description', metadata.description);
    this.updateMetaTag('og:image', metadata.image);
    this.updateMetaTag('og:url', metadata.url);
    this.updateMetaTag('og:type', metadata.type === 'product' ? 'product' : 'website');

    // Update Twitter Card tags
    this.updateMetaTag('twitter:card', 'summary_large_image');
    this.updateMetaTag('twitter:title', metadata.title);
    this.updateMetaTag('twitter:description', metadata.description);
    this.updateMetaTag('twitter:image', metadata.image);
    this.updateMetaTag('twitter:url', metadata.url);

    // Update page title
    document.title = metadata.title;

    // Update meta description
    this.updateMetaTag('description', metadata.description);
  }

  private static updateMetaTag(property: string, content: string) {
    if (typeof document === 'undefined') return;
    let metaTag = document.querySelector(`meta[property="${property}"]`) || 
                  document.querySelector(`meta[name="${property}"]`);
    
    if (metaTag) {
      metaTag.setAttribute('content', content);
    } else {
      metaTag = document.createElement('meta');
      if (property.startsWith('og:') || property.startsWith('twitter:')) {
        metaTag.setAttribute('property', property);
      } else {
        metaTag.setAttribute('name', property);
      }
      metaTag.setAttribute('content', content);
      document.head.appendChild(metaTag);
    }
  }

  static resetToDefaultMetaTags() {
    this.updatePageMetaTags({
      title: this.DEFAULT_TITLE,
      description: this.DEFAULT_DESCRIPTION,
      image: this.DEFAULT_IMAGE,
      url: this.BASE_URL,
      type: 'product'
    });
  }

  public static getAbsoluteImageUrl(imageUrl?: string | null): string {
    if (!imageUrl) return this.DEFAULT_IMAGE;
    const trimmed = imageUrl.trim();
    if (!trimmed) return this.DEFAULT_IMAGE;
    
    // If it's already an absolute URL, return as is
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }
    
    // If it's a relative URL, make it absolute
    if (trimmed.startsWith('/')) {
      return `${this.BASE_URL}${trimmed}`;
    }
    
    // If it's a Supabase storage path (e.g. product-images/xxx)
    if (trimmed.includes('/') && !trimmed.startsWith('data:')) {
      return `${SUPABASE_STORAGE_URL}/${trimmed}`;
    }

    return `${this.BASE_URL}/${trimmed}`;
  }
}
