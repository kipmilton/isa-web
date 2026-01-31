import React, { useEffect } from 'react';
import { SEO_CONFIG } from '@/utils/seo/seoConfig';

interface SEOHeadProps {
  title?: string;
  description?: string;
  keywords?: string;
  image?: string;
  url?: string;
  type?: 'website' | 'article' | 'product';
  noindex?: boolean;
  schema?: object | object[];
  children?: React.ReactNode;
}

/**
 * SEOHead component for managing page-level SEO
 * Use this component at the top of each page to set SEO meta tags
 */
const SEOHead: React.FC<SEOHeadProps> = ({
  title,
  description,
  keywords,
  image,
  url,
  type = 'website',
  noindex = false,
  schema,
  children
}) => {
  useEffect(() => {
    // Update document title
    const fullTitle = title 
      ? title.includes('MyPlug') ? title : `${title} | MyPlug`
      : SEO_CONFIG.defaultTitle;
    document.title = fullTitle;

    // Helper to update or create meta tag
    const updateMeta = (property: string, content: string, isName = false) => {
      const attr = isName ? 'name' : 'property';
      let tag = document.querySelector(`meta[${attr}="${property}"]`);
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(attr, property);
        document.head.appendChild(tag);
      }
      tag.setAttribute('content', content);
    };

    // Basic meta tags
    const desc = description || SEO_CONFIG.defaultDescription;
    updateMeta('description', desc, true);
    if (keywords) {
      updateMeta('keywords', keywords, true);
    }

    // Open Graph tags
    updateMeta('og:title', fullTitle);
    updateMeta('og:description', desc);
    updateMeta('og:type', type);
    updateMeta('og:image', image || SEO_CONFIG.defaultImage);
    updateMeta('og:url', url || SEO_CONFIG.siteUrl);
    updateMeta('og:site_name', SEO_CONFIG.siteName);
    updateMeta('og:locale', SEO_CONFIG.locale);

    // Twitter Card tags
    updateMeta('twitter:card', 'summary_large_image', true);
    updateMeta('twitter:title', fullTitle, true);
    updateMeta('twitter:description', desc, true);
    updateMeta('twitter:image', image || SEO_CONFIG.defaultImage, true);
    updateMeta('twitter:site', SEO_CONFIG.twitterHandle, true);
    updateMeta('twitter:creator', SEO_CONFIG.twitterHandle, true);

    // Robots meta
    if (noindex) {
      updateMeta('robots', 'noindex, nofollow', true);
    } else {
      updateMeta('robots', 'index, follow, max-image-preview:large', true);
    }

    // Canonical URL
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', url || window.location.href.split('?')[0]);

    // JSON-LD Schema
    if (schema) {
      // Remove existing schema scripts
      const existingScripts = document.querySelectorAll('script[data-seo-schema]');
      existingScripts.forEach(script => script.remove());

      // Add new schema(s)
      const schemas = Array.isArray(schema) ? schema : [schema];
      schemas.forEach((s, index) => {
        const script = document.createElement('script');
        script.type = 'application/ld+json';
        script.setAttribute('data-seo-schema', `schema-${index}`);
        script.textContent = JSON.stringify(s);
        document.head.appendChild(script);
      });
    }

    // Cleanup function
    return () => {
      // Remove schema scripts on unmount
      const scripts = document.querySelectorAll('script[data-seo-schema]');
      scripts.forEach(script => script.remove());
    };
  }, [title, description, keywords, image, url, type, noindex, schema]);

  return <>{children}</>;
};

export default SEOHead;
