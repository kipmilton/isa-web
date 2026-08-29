// JSON-LD Schema Markup generators for MyPlug
import { SEO_CONFIG, FAQ_DATA } from './seoConfig';

// Organization Schema
export const generateOrganizationSchema = () => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'MyPlug',
  alternateName: ['My Plug', 'Ask MyPlug', 'MyPlug Kenya'],
  slogan: SEO_CONFIG.slogan,
  url: SEO_CONFIG.siteUrl,
  logo: `${SEO_CONFIG.siteUrl}/myplug-logo.png`,
  description: SEO_CONFIG.defaultDescription,
  address: {
    '@type': 'PostalAddress',
    addressLocality: SEO_CONFIG.address.city,
    addressCountry: SEO_CONFIG.address.countryCode
  },
  contactPoint: {
    '@type': 'ContactPoint',
    telephone: SEO_CONFIG.phone,
    contactType: 'customer service',
    email: SEO_CONFIG.email,
    availableLanguage: ['English', 'Swahili']
  },
  sameAs: [
    SEO_CONFIG.facebookPage,
    `https://twitter.com/${SEO_CONFIG.twitterHandle.replace('@', '')}`,
    `https://instagram.com/${SEO_CONFIG.instagramHandle.replace('@', '')}`,
    SEO_CONFIG.tiktokUrl,
    SEO_CONFIG.linkedinUrl
  ],
  paymentAccepted: SEO_CONFIG.paymentMethods.join(', ')
});

// Website Schema
export const generateWebsiteSchema = () => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SEO_CONFIG.siteName,
  alternateName: 'MyPlug Kenya',
  url: SEO_CONFIG.siteUrl,
  description: SEO_CONFIG.defaultDescription,
  potentialAction: {
    '@type': 'SearchAction',
    target: {
      '@type': 'EntryPoint',
      urlTemplate: `${SEO_CONFIG.siteUrl}/shop?search={search_term_string}`
    },
    'query-input': 'required name=search_term_string'
  }
});

// Product Schema
export const generateProductSchema = (product: {
  id: string;
  name: string;
  description?: string;
  price: number;
  originalPrice?: number;
  currency?: string;
  image?: string;
  images?: string[];
  category?: string;
  brand?: string;
  sku?: string;
  rating?: number;
  reviewCount?: number;
  inStock?: boolean;
  vendorName?: string;
}) => ({
  '@context': 'https://schema.org',
  '@type': 'Product',
  name: product.name,
  description: product.description || `Buy ${product.name} on MyPlug Kenya`,
  image: product.images?.length ? product.images : [product.image || `${SEO_CONFIG.siteUrl}/myplug-logo.png`],
  sku: product.sku || product.id,
  brand: product.brand ? {
    '@type': 'Brand',
    name: product.brand
  } : undefined,
  category: product.category,
  offers: {
    '@type': 'Offer',
    url: `${SEO_CONFIG.siteUrl}/product/${product.id}`,
    priceCurrency: product.currency || 'KES',
    price: product.price,
    priceValidUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    availability: product.inStock !== false ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    seller: product.vendorName ? {
      '@type': 'Organization',
      name: product.vendorName
    } : {
      '@type': 'Organization',
      name: 'MyPlug Kenya'
    }
  },
  ...(product.rating && product.reviewCount ? {
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: product.rating.toFixed(1),
      reviewCount: product.reviewCount,
      bestRating: '5',
      worstRating: '1'
    }
  } : {})
});

// Breadcrumb Schema
export const generateBreadcrumbSchema = (items: Array<{ name: string; url?: string }>) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: item.name,
    item: item.url ? `${SEO_CONFIG.siteUrl}${item.url}` : undefined
  }))
});

// Local Business Schema (for vendor pages)
export const generateLocalBusinessSchema = (vendor: {
  name: string;
  description?: string;
  image?: string;
  rating?: number;
  reviewCount?: number;
  location?: string;
}) => ({
  '@context': 'https://schema.org',
  '@type': 'Store',
  name: vendor.name,
  description: vendor.description || `Shop from ${vendor.name} on MyPlug Kenya`,
  image: vendor.image || `${SEO_CONFIG.siteUrl}/myplug-logo.png`,
  url: `${SEO_CONFIG.siteUrl}/vendors`,
  address: {
    '@type': 'PostalAddress',
    addressLocality: vendor.location || 'Nairobi',
    addressCountry: 'KE'
  },
  ...(vendor.rating && vendor.reviewCount ? {
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: vendor.rating.toFixed(1),
      reviewCount: vendor.reviewCount
    }
  } : {})
});

// FAQ Schema
export const generateFAQSchema = (faqs?: Array<{ question: string; answer: string }>) => {
  const faqItems = faqs || [...FAQ_DATA.general, ...FAQ_DATA.shopping];
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqItems.map(faq => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer
      }
    }))
  };
};

// Review Schema
export const generateReviewSchema = (review: {
  author: string;
  rating: number;
  reviewBody: string;
  datePublished: string;
  productName?: string;
}) => ({
  '@context': 'https://schema.org',
  '@type': 'Review',
  author: {
    '@type': 'Person',
    name: review.author
  },
  reviewRating: {
    '@type': 'Rating',
    ratingValue: review.rating,
    bestRating: '5',
    worstRating: '1'
  },
  reviewBody: review.reviewBody,
  datePublished: review.datePublished,
  ...(review.productName ? {
    itemReviewed: {
      '@type': 'Product',
      name: review.productName
    }
  } : {})
});

// ItemList Schema (for category/search pages)
export const generateItemListSchema = (products: Array<{
  id: string;
  name: string;
  price: number;
  image?: string;
}>) => ({
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  numberOfItems: products.length,
  itemListElement: products.slice(0, 10).map((product, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    item: {
      '@type': 'Product',
      name: product.name,
      url: `${SEO_CONFIG.siteUrl}/product/${product.id}`,
      image: product.image,
      offers: {
        '@type': 'Offer',
        priceCurrency: 'KES',
        price: product.price
      }
    }
  }))
});
