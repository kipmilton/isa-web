import { getProductPath } from '@/utils/productUrl';
// @ts-nocheck
import { supabase } from '@/integrations/supabase/client';
import { SEO_CONFIG } from './seoConfig';

interface SitemapURL {
  loc: string;
  lastmod?: string;
  changefreq: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
  priority: number;
}

/**
 * Sitemap generation service for MyPlug
 * Generates XML sitemaps for static pages, products, and vendors
 */
export class SitemapService {
  private static baseUrl = SEO_CONFIG.siteUrl;

  // Static pages configuration
  private static staticPages: SitemapURL[] = [
    { loc: '/', changefreq: 'daily', priority: 1.0 },
    { loc: '/shop', changefreq: 'daily', priority: 0.9 },
    { loc: '/chat', changefreq: 'weekly', priority: 0.8 },
    { loc: '/gift', changefreq: 'weekly', priority: 0.8 },
    { loc: '/vendors', changefreq: 'weekly', priority: 0.8 },
    { loc: '/help-center', changefreq: 'monthly', priority: 0.5 },
  ];

  // Category pages
  private static categories = [
    'electronics',
    'fashion',
    'home',
    'beauty',
    'sports',
    'books',
  ];

  /**
   * Generate full sitemap XML
   */
  static async generateSitemap(): Promise<string> {
    const urls: SitemapURL[] = [];

    // Add static pages
    urls.push(...this.staticPages.map(page => ({
      ...page,
      loc: `${this.baseUrl}${page.loc}`,
      lastmod: new Date().toISOString().split('T')[0]
    })));

    // Add category pages
    this.categories.forEach(category => {
      urls.push({
        loc: `${this.baseUrl}/shop?category=${category}`,
        changefreq: 'weekly',
        priority: 0.8,
        lastmod: new Date().toISOString().split('T')[0]
      });
    });

    // Fetch products from database
    try {
      const { data: products } = await supabase
        .from('products')
        .select('id, name, main_category, category, subcategory, sub_subcategory, updated_at')
        .eq('status', 'approved')
        .eq('is_active', true)
        .limit(1000);

      if (products) {
        products.forEach(product => {
          urls.push({
            loc: `${this.baseUrl}${getProductPath(product)}`,
            lastmod: product.updated_at?.split('T')[0] || new Date().toISOString().split('T')[0],
            changefreq: 'daily',
            priority: 0.7
          });
        });
      }
    } catch (error) {
      console.error('Error fetching products for sitemap:', error);
    }

    // Generate XML
    return this.generateXML(urls);
  }

  /**
   * Generate sitemap XML string from URLs
   */
  private static generateXML(urls: SitemapURL[]): string {
    const urlEntries = urls.map(url => `
  <url>
    <loc>${this.escapeXml(url.loc)}</loc>
    ${url.lastmod ? `<lastmod>${url.lastmod}</lastmod>` : ''}
    <changefreq>${url.changefreq}</changefreq>
    <priority>${url.priority.toFixed(1)}</priority>
  </url>`).join('');

    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urlEntries}
</urlset>`;
  }

  /**
   * Escape special XML characters
   */
  private static escapeXml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  /**
   * Generate sitemap index for multiple sitemaps
   */
  static generateSitemapIndex(): string {
    const sitemaps = [
      { loc: `${this.baseUrl}/sitemap.xml`, lastmod: new Date().toISOString().split('T')[0] },
    ];

    const sitemapEntries = sitemaps.map(sitemap => `
  <sitemap>
    <loc>${sitemap.loc}</loc>
    <lastmod>${sitemap.lastmod}</lastmod>
  </sitemap>`).join('');

    return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapEntries}
</sitemapindex>`;
  }

  /**
   * Get static sitemap for SSG (pre-generated)
   */
  static getStaticSitemap(): string {
    const today = new Date().toISOString().split('T')[0];
    
    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://www.myplug.co.ke/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>https://www.myplug.co.ke/shop</loc>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>https://www.myplug.co.ke/chat</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>https://www.myplug.co.ke/gift</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>https://www.myplug.co.ke/vendors</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>https://www.myplug.co.ke/help-center</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.5</priority>
  </url>
  <url>
    <loc>https://www.myplug.co.ke/shop?category=electronics</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>https://www.myplug.co.ke/shop?category=fashion</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>https://www.myplug.co.ke/shop?category=home</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>https://www.myplug.co.ke/shop?category=beauty</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>https://www.myplug.co.ke/shop?category=sports</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>https://www.myplug.co.ke/shop?category=books</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
</urlset>`;
  }
}

export default SitemapService;
