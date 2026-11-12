import { isElectronicsCategory } from "@/utils/productCondition";
import { detectMainCategory } from "@/utils/categoryDetection";
// @ts-nocheck
import { supabase } from "@/integrations/supabase/client";
import { ImageUploadService } from "./imageUploadService";
import { CommissionService } from "./commissionService";

export interface ImportedProduct {
  id: string;
  vendor_id: string;
  session_id: string;
  name: string;
  description?: string;
  price: number;
  discount_price?: number | null;
  currency?: string;
  sku?: string;
  stock: number;
  brand?: string;
  condition?: string | null;
  warranty_period?: number | null;
  warranty_unit?: string;
  weight_kg?: number | null;
  length_cm?: number | null;
  width_cm?: number | null;
  height_cm?: number | null;
  category?: string;
  subcategory?: string;
  sub_subcategory?: string;
  main_image?: string;
  image_url?: string;
  images?: string[];
  tags?: string[];
  features?: string[];
  specifications?: Record<string, any>;
  attributes?: Record<string, any>;
  barcode?: string;
  validation_errors?: string[];
  selected: boolean;
  source: string;
  raw_data?: any;
  created_at: string;
}

export class ProductImportService {
  static generateSessionId(): string {
    return `import_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  static isImageUrl(val: any): boolean {
    if (!val || typeof val !== 'string') return false;
    const s = val.trim();
    return /^https?:\/\//i.test(s) && (
      /\.(webp|jpg|jpeg|png|gif|avif)(\?.*)?$/i.test(s) ||
      /cloudinary\.com/i.test(s) ||
      /\/images?\//i.test(s) ||
      /\/uploads?\//i.test(s) ||
      /\/media\//i.test(s) ||
      /\/products?\//i.test(s)
    );
  }

  static isStorageOrSpec(val: any): boolean {
    if (!val || typeof val !== 'string') return false;
    const s = val.trim();
    return /(?:\d+\/)?\d+\s*(?:gb|tb|mb|ram|rom)/i.test(s) ||
           /(?:disk|digital|slim|pro\s+max)/i.test(s) && !/(?:ksh|kes|\$|usd)/i.test(s);
  }

  static parsePriceNumber(val: any): number | null {
    if (!val || typeof val !== 'string') return null;
    const s = val.trim();
    if (this.isStorageOrSpec(s)) return null;

    const hasCurrency = /(?:ksh|kes|\$|usd|sh)\.?\s*[\d,]+/i.test(s) || /[\d,]+\s*(?:ksh|kes)/i.test(s);
    const isPureNumberOrRange = /^[\s~–-]*[\d]{1,3}(?:,\d{3})*(?:\.\d+)?(?:\s*[-–~]\s*[\d]{1,3}(?:,\d{3})*(?:\.\d+)?)?[\s]*$/.test(s);

    if (!hasCurrency && !isPureNumberOrRange) {
      return null;
    }

    const rangeMatch = s.match(/([\d,]+(?:\.\d+)?)\s*[-–~]\s*([\d,]+(?:\.\d+)?)/);
    if (rangeMatch) {
      const p1 = parseFloat(rangeMatch[1].replace(/,/g, ''));
      const p2 = parseFloat(rangeMatch[2].replace(/,/g, ''));
      if (Number.isFinite(p1) && p1 > 0) return Math.min(p1, p2);
    }

    const m = s.match(/[\d,]+(?:\.\d+)?/);
    if (!m) return null;
    const num = parseFloat(m[0].replace(/,/g, ''));
    return Number.isFinite(num) && num > 0 ? num : null;
  }

  static detectBrandFromName(name: string): string {
    if (!name) return '';
    const n = name.toLowerCase();
    if (n.includes('iphone') || n.includes('ipad') || n.includes('macbook') || n.includes('apple') || n.includes('airpod')) return 'Apple';
    if (n.includes('samsung') || n.includes('galaxy')) return 'Samsung';
    if (n.includes('sony') || n.includes('xperia') || n.includes('playstation') || n.includes('ps5') || n.includes('ps4')) return 'Sony';
    if (n.includes('google') || n.includes('pixel')) return 'Google';
    if (n.includes('oneplus')) return 'OnePlus';
    if (n.includes('xiaomi') || n.includes('redmi')) return 'Xiaomi';
    if (n.includes('oppo')) return 'Oppo';
    if (n.includes('vivo')) return 'Vivo';
    if (n.includes('huawei')) return 'Huawei';
    if (n.includes('hp')) return 'HP';
    if (n.includes('dell')) return 'Dell';
    if (n.includes('lenovo')) return 'Lenovo';
    if (n.includes('asus')) return 'Asus';
    if (n.includes('acer')) return 'Acer';
    if (n.includes('rhode')) return 'Rhode';
    return '';
  }

  static parseScrapedCSV(rawRows: string[][]): Array<Record<string, any>> {
    const products: Array<Record<string, any>> = [];
    const seen = new Set<string>();

    for (let r = 0; r < rawRows.length; r++) {
      const cells = rawRows[r];
      if (!cells.some(Boolean)) continue;

      const imgIndices: number[] = [];
      for (let c = 0; c < cells.length; c++) {
        if (this.isImageUrl(cells[c])) {
          imgIndices.push(c);
        }
      }

      if (imgIndices.length === 0) continue;

      for (let i = 0; i < imgIndices.length; i++) {
        const imgIdx = imgIndices[i];
        const nextImgIdx = i + 1 < imgIndices.length ? imgIndices[i + 1] : cells.length;

        const image = cells[imgIdx];
        let title = '';
        let specs = '';
        let price: number | null = null;
        let originalPrice: number | null = null;

        for (let c = imgIdx + 1; c < nextImgIdx; c++) {
          const val = cells[c];
          if (!val) continue;

          const parsedP = this.parsePriceNumber(val);

          if (parsedP && !price) {
            price = parsedP;
            const rangeMatch = val.match(/([\d,]+)\s*[-–~]\s*([\d,]+)/);
            if (rangeMatch) {
              const p1 = parseFloat(rangeMatch[1].replace(/,/g, ''));
              const p2 = parseFloat(rangeMatch[2].replace(/,/g, ''));
              price = Math.min(p1, p2);
              originalPrice = Math.max(p1, p2);
            }
            continue;
          }

          const lower = val.toLowerCase().trim();
          if (['starting at', 'out of stock', 'offer applied', 'in stock', 'new', 'featured', 'sale', 'deals'].includes(lower)) {
            continue;
          }

          if (price) {
            // Text occurring after the price has been parsed is usually category/navigation chips
            continue;
          }

          if (!title && val.length > 1 && !this.isStorageOrSpec(val)) {
            title = val;
          } else if (this.isStorageOrSpec(val) || (title && !specs && val.length > 1)) {
            specs = specs ? `${specs}, ${val}` : val;
          }
        }

        if (title && price) {
          const key = `${title.toLowerCase().trim()}__${price}`;
          if (!seen.has(key)) {
            seen.add(key);
            const brand = this.detectBrandFromName(title);
            products.push({
              name: title,
              price: price,
              discount_price: originalPrice && originalPrice < price ? originalPrice : null,
              main_image: image,
              image_url: image,
              description: specs
                ? `${title} (${specs}). Quality inspected renewed device. Backed by vendor warranty and prompt doorstep delivery.`
                : `${title}. Quality inspected renewed device. Backed by vendor warranty and prompt doorstep delivery.`,
              specifications: specs ? { "Storage / Variants": specs } : {},
              condition: 'refurbished',
              category: 'Electronics',
              brand: brand,
              stock: 10,
              currency: 'KES',
              weight_kg: 0.45,
              length_cm: 19.0,
              width_cm: 10.0,
              height_cm: 3.5,
            });
          }
        }
      }
    }

    return products;
  }

  static parseCSV(text: string): Array<Record<string, any>> {
    const lines = text.replace(/\r\n/g, '\n').trim().split('\n');
    if (lines.length === 0) return [];

    const parseLine = (line: string): string[] => {
      const out: string[] = [];
      let cur = '';
      let inQ = false;
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; continue; }
        if (c === '"') { inQ = !inQ; continue; }
        if (c === ',' && !inQ) { out.push(cur); cur = ''; continue; }
        cur += c;
      }
      out.push(cur);
      return out.map(s => s.trim());
    };

    const rawRows = lines.filter(l => l.trim()).map(parseLine);
    if (rawRows.length === 0) return [];

    const headers = rawRows[0];

    // Check if this CSV looks like an Instant Data Scraper / Simplescraper output
    const isScrapedFormat = (() => {
      const hasIndexedColumns = headers.some(h => /\s+\d+$/.test(h) || /src\s*\d*/i.test(h));
      const hasTailwindHeaders = headers.some(h => /^(font-|text-|w-|flex-|object-|grid-|bg-|border-)/i.test(h));
      const hasMultiImagesInRow = rawRows.some(row => row.filter(val => this.isImageUrl(val)).length > 1);
      const hasStandardHeaders = headers.some(h => /^(name|title|product|price|item|sku)$/i.test(h.trim().toLowerCase()));

      return (hasIndexedColumns || hasTailwindHeaders || hasMultiImagesInRow) && !hasStandardHeaders;
    })();

    if (isScrapedFormat) {
      const scraped = this.parseScrapedCSV(rawRows);
      if (scraped.length > 0) return scraped;
    }

    // Try standard tabular CSV mapping
    const standardRows = rawRows.slice(1).map(values => {
      const row: Record<string, string> = {};
      headers.forEach((h, i) => { row[h] = values[i] ?? ''; });
      return row;
    });

    // Check if standardRows contains valid items
    const hasValidItems = standardRows.some(r => {
      const vals = Object.values(r);
      return vals.some(v => this.isImageUrl(v)) || vals.some(v => this.parsePriceNumber(v) !== null);
    });

    if (!hasValidItems) {
      // Fallback: try smart extraction on rawRows directly in case headers were slightly different
      const fallback = this.parseScrapedCSV(rawRows);
      if (fallback.length > 0) return fallback;
    }

    // Filter out rows that are completely empty
    return standardRows.filter(r => Object.values(r).some(v => String(v).trim().length > 0));
  }

  static mapImportFields(row: Record<string, any>): Partial<ImportedProduct> {
    const find = (...keys: string[]): any => {
      for (const key of keys) {
        const k = Object.keys(row).find(rk => rk.replace(/^\uFEFF/, '').toLowerCase().trim() === key.toLowerCase());
        if (k && row[k] !== undefined && row[k] !== null && row[k] !== '') return row[k];
      }
      return '';
    };

    const num = (v: any): number | null => {
      if (v === '' || v == null) return null;
      return this.parsePriceNumber(String(v)) || parseFloat(String(v).replace(/[^0-9.\-]/g, '')) || null;
    };

    const int = (v: any): number | null => {
      const n = num(v);
      return n == null ? null : Math.round(n);
    };

    const splitList = (v: any): string[] => {
      if (Array.isArray(v)) return v.filter(Boolean).map(String);
      if (!v) return [];
      return String(v).split(/[|;,]/).map(s => s.trim()).filter(Boolean);
    };

    // Find main image
    let mainImage = find('main_image', 'image', 'image_url', 'img', 'photo', 'picture', 'thumbnail', 'src', 'img_src', 'image_src');
    if (!mainImage) {
      // Look for any key containing src or img
      const imgKey = Object.keys(row).find(k => /src|img|photo|picture/i.test(k) && this.isImageUrl(row[k]));
      if (imgKey) mainImage = row[imgKey];
      else {
        // Look for any value in row that is an image URL
        const imgVal = Object.values(row).find(v => this.isImageUrl(v));
        if (imgVal) mainImage = imgVal;
      }
    }

    const galleryRaw = find('images', 'gallery', 'image_urls', 'photos');
    let gallery: string[] = [];
    if (Array.isArray(galleryRaw)) gallery = galleryRaw.filter(Boolean).map(String);
    else if (galleryRaw) gallery = splitList(galleryRaw);

    const rawStock = int(find('stock', 'quantity', 'stock_quantity', 'qty', 'inventory'));

    // Find name
    let rawName = String(find('name', 'product_name', 'title', 'item_name', 'product', 'heading', 'model') || '');
    if (!rawName) {
      const nameKey = Object.keys(row).find(k => /title|name|heading|model|product|semibold/i.test(k) && String(row[k]).trim().length > 1 && !this.isImageUrl(row[k]) && !this.parsePriceNumber(row[k]));
      if (nameKey) rawName = String(row[nameKey]);
    }
    const finalName = rawName || 'Unnamed Product';

    // Find price
    let rawPrice = num(find('price', 'cost', 'amount', 'unit_price', 'selling_price', 'price_text', 'kes', 'ksh'));
    if (!rawPrice) {
      const priceKey = Object.keys(row).find(k => /price|cost|amount/i.test(k));
      if (priceKey) rawPrice = num(row[priceKey]);
    }
    if (!rawPrice) {
      const priceVal = Object.values(row).map(v => this.parsePriceNumber(v)).find(p => p !== null);
      if (priceVal) rawPrice = priceVal;
    }

    const detectedBrand = String(find('brand', 'manufacturer', 'make') || '') || this.detectBrandFromName(finalName);

    const rawDesc = String(find('description', 'desc', 'product_description', 'details', 'long_description') || '');
    const cleanDesc = rawDesc && rawDesc.length >= 10
      ? rawDesc
      : `${finalName}${detectedBrand ? ` by ${detectedBrand}` : ''}. High quality, quality inspected. Fast doorstep delivery nationwide.`;

    const rawDiscount = num(find('discount_price', 'sale_price', 'discounted_price'));

    return {
      name: finalName,
      description: cleanDesc,
      price: rawPrice || 0,
      discount_price: (rawDiscount != null && rawPrice && rawDiscount < rawPrice) ? rawDiscount : null,
      currency: String(find('currency') || 'KES'),
      sku: String(find('sku', 'product_code', 'item_code') || ''),
      stock: rawStock !== null ? rawStock : 10,
      brand: detectedBrand,
      condition: (() => {
        const c = String(find('condition', 'product_condition', 'state') || '').toLowerCase();
        if (c.includes('refurbish') || c.includes('renew') || c.includes('ex-uk') || c.includes('used') || c.includes('second')) return 'refurbished';
        if (c.includes('new')) return 'brand_new';
        const scan = `${finalName} ${cleanDesc}`.toLowerCase();
        if (scan.includes('refurbish') || scan.includes('renewed') || scan.includes('ex-uk') || scan.includes('pre-owned') || scan.includes('grade a')) return 'refurbished';
        return 'brand_new';
      })(),
      warranty_period: int(find('warranty_period', 'warranty')),
      warranty_unit: String(find('warranty_unit') || 'months'),
      weight_kg: num(find('weight', 'weight_kg')),
      length_cm: num(find('length', 'length_cm')),
      width_cm: num(find('width', 'width_cm')),
      height_cm: num(find('height', 'height_cm')),
      category: String(find('category', 'main_category', 'cat', 'product_category', 'type') || ''),
      subcategory: String(find('subcategory', 'sub_category') || ''),
      sub_subcategory: String(find('sub_subcategory', 'sub_sub_category') || ''),
      main_image: String(mainImage || ''),
      image_url: String(mainImage || ''),
      images: gallery,
      tags: splitList(find('tags', 'keywords')),
      features: splitList(find('features', 'highlights')),
      barcode: String(find('barcode', 'ean', 'upc') || ''),
      specifications: (() => {
        const v = find('specifications', 'specs');
        if (!v) return {};
        if (typeof v === 'object') return v;
        try { return JSON.parse(v); } catch { return {}; }
      })(),
      attributes: (() => {
        let rawAttrs: Record<string, any> = {};
        const v = find('attributes');
        if (v) {
          if (typeof v === 'object') rawAttrs = { ...v };
          else { try { rawAttrs = JSON.parse(v); } catch {} }
        }
        const size = find('size', 'sizes', 'shoe_size', 'clothing_size');
        if (size && !rawAttrs['Size']) rawAttrs['Size'] = String(size);
        const color = find('color', 'colors', 'colour');
        if (color && !rawAttrs['Color']) rawAttrs['Color'] = String(color);
        const style = find('style', 'styles', 'item_style');
        if (style && !rawAttrs['Style']) rawAttrs['Style'] = String(style);
        const material = find('material', 'materials', 'fabric');
        if (material && !rawAttrs['Material']) rawAttrs['Material'] = String(material);
        const gender = find('gender', 'target_gender', 'sex');
        if (gender && !rawAttrs['Gender']) rawAttrs['Gender'] = String(gender);
        const ageGroup = find('age_group', 'age');
        if (ageGroup && !rawAttrs['Age Group']) rawAttrs['Age Group'] = String(ageGroup);
        return rawAttrs;
      })(),
    };
  }

  static buildInsertRow(vendorId: string, sessionId: string, source: string, row: Record<string, any>) {
    const mapped = this.mapImportFields(row);
    const detected = detectMainCategory(mapped.category, mapped.subcategory, mapped.name);
    const finalMainCat = detected.mainCategory || mapped.category || null;
    const finalSubCat = mapped.subcategory || detected.subcategory || null;
    const finalBrand = mapped.brand || this.detectBrandFromName(mapped.name || '');

    return {
      vendor_id: vendorId,
      session_id: sessionId,
      name: mapped.name || 'Unnamed Product',
      description: mapped.description || (mapped.name ? `${mapped.name}. High quality verified product.` : null),
      price: mapped.price || 0,
      discount_price: (mapped.discount_price != null && mapped.price && mapped.discount_price < mapped.price) ? mapped.discount_price : null,
      currency: mapped.currency || 'KES',
      sku: mapped.sku || null,
      stock: mapped.stock != null ? mapped.stock : 10,
      brand: finalBrand || null,
      condition: isElectronicsCategory(finalMainCat) ? (mapped.condition || 'brand_new') : null,
      warranty_period: mapped.warranty_period ?? null,
      warranty_unit: mapped.warranty_unit || 'months',
      weight_kg: (mapped.weight_kg && Number(mapped.weight_kg) > 0) ? Number(mapped.weight_kg) : 0.45,
      length_cm: (mapped.length_cm && Number(mapped.length_cm) > 0) ? Number(mapped.length_cm) : 19.0,
      width_cm: (mapped.width_cm && Number(mapped.width_cm) > 0) ? Number(mapped.width_cm) : 10.0,
      height_cm: (mapped.height_cm && Number(mapped.height_cm) > 0) ? Number(mapped.height_cm) : 3.5,
      category: finalMainCat,
      subcategory: finalSubCat,
      sub_subcategory: mapped.sub_subcategory || null,
      main_image: mapped.main_image || mapped.image_url || null,
      image_url: mapped.image_url || mapped.main_image || null,
      images: mapped.images || [],
      tags: mapped.tags || [],
      features: mapped.features || [],
      specifications: mapped.specifications || {},
      attributes: mapped.attributes || {},
      barcode: mapped.barcode || null,
      validation_errors: [],
      selected: true,
      source,
      raw_data: row,
    };
  }

  static async importFromCSV(vendorId: string, csvText: string, sessionId: string) {
    const rows = this.parseCSV(csvText);
    if (!rows || rows.length === 0) {
      throw new Error(
        "No products found in this CSV. If you used Web Scraper or Instant Data Scraper, make sure you ran it on the product listing or catalog page (e.g. /all) and exported as CSV."
      );
    }

    // Filter out rows that have no name, price, or image
    const validRows = rows.filter(r => {
      const mapped = this.mapImportFields(r);
      return (mapped.name && mapped.name !== 'Unnamed Product') || (mapped.price && mapped.price > 0) || mapped.main_image;
    });

    if (validRows.length === 0) {
      throw new Error(
        "The uploaded CSV does not appear to contain any product listings (names, prices, or images). Please check that you downloaded the product catalog."
      );
    }

    return this.bulkInsert(vendorId, sessionId, 'csv', validRows);
  }

  static async importFromJSON(vendorId: string, jsonData: any[], sessionId: string) {
    return this.bulkInsert(vendorId, sessionId, 'api', jsonData);
  }

  /** Chunked insert to avoid payload limits and UI freezes. */
  static async bulkInsert(vendorId: string, sessionId: string, source: string, rows: any[]) {
    if (!rows || rows.length === 0) return [];
    const CHUNK = 100;
    const out: any[] = [];
    for (let i = 0; i < rows.length; i += CHUNK) {
      const batch = rows.slice(i, i + CHUNK).map(r => this.buildInsertRow(vendorId, sessionId, source, r));
      const { data, error } = await supabase.from('imported_products').insert(batch).select();
      if (error) throw error;
      if (data) out.push(...data);
      // yield to UI between chunks
      await new Promise(res => setTimeout(res, 0));
    }
    return out;
  }

  static async importFromAPI(vendorId: string, apiUrl: string, sessionId: string) {
    let response: Response;
    try {
      response = await fetch(apiUrl, { method: 'GET', headers: { Accept: 'application/json' } });
    } catch {
      throw new Error('Could not fetch that URL. The endpoint may be blocking cross-origin requests or be private.');
    }
    if (!response.ok) throw new Error(`API returned ${response.status}`);
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('application/json')) {
      throw new Error('That link did not return JSON. Use an API endpoint that responds with application/json.');
    }
    let jsonData: any;
    try { jsonData = await response.json(); } catch { throw new Error('The API response was not valid JSON.'); }
    const items = Array.isArray(jsonData)
      ? jsonData
      : jsonData.products || jsonData.data || jsonData.items || [];
    if (!Array.isArray(items) || items.length === 0) throw new Error('No products found in API response');
    return this.importFromJSON(vendorId, items, sessionId);
  }

  static async importFromWooCommerce(
    vendorId: string,
    credentials: { storeUrl: string; consumerKey: string; consumerSecret: string },
    sessionId: string
  ) {
    const { data, error } = await supabase.functions.invoke('woocommerce-import', {
      body: {
        storeUrl: credentials.storeUrl,
        consumerKey: credentials.consumerKey,
        consumerSecret: credentials.consumerSecret,
      },
    });

    if (error) {
      throw new Error(error.message || 'Could not connect to that WooCommerce store.');
    }

    if (data?.error) {
      throw new Error(data.error);
    }

    const products = data?.products || [];
    if (!Array.isArray(products) || products.length === 0) {
      throw new Error('No products were found in that WooCommerce store.');
    }

    return this.bulkInsert(vendorId, sessionId, 'woocommerce', products);
  }

  static async getImportedProducts(vendorId: string, sessionId: string): Promise<ImportedProduct[]> {
    const { data, error } = await supabase
      .from('imported_products')
      .select('*')
      .eq('vendor_id', vendorId)
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return data || [];
  }

  static async toggleSelection(id: string, selected: boolean) {
    return await supabase.from('imported_products').update({ selected }).eq('id', id);
  }

  static async updateImportedProduct(id: string, updates: Partial<ImportedProduct>) {
    return await supabase.from('imported_products').update(updates).eq('id', id);
  }

  /** Bulk patch many ids with same fields. */
  static async bulkUpdate(ids: string[], updates: Partial<ImportedProduct>) {
    if (ids.length === 0) return;
    return await supabase.from('imported_products').update(updates).in('id', ids);
  }

  static async deleteSession(vendorId: string, sessionId: string) {
    return await supabase
      .from('imported_products')
      .delete()
      .eq('vendor_id', vendorId)
      .eq('session_id', sessionId);
  }

  static async deleteRow(id: string) {
    return await supabase.from('imported_products').delete().eq('id', id);
  }

  /** Upload one file -> URL. */
  static async uploadImage(file: File): Promise<string> {
    const res = await ImageUploadService.uploadImage(file, 'product-images');
    if (!res?.url) throw new Error('Image upload failed');
    return res.url;
  }

  /** Validate a single staged product against required-publish rules. */
  static validate(p: ImportedProduct): string[] {
    const errors: string[] = [];
    if (!p.name || p.name.trim().length < 2) errors.push('Name is required');
    if (!p.description || p.description.trim().length < 10) errors.push('Description is too short (min 10 chars)');
    if (!p.price || p.price <= 0) errors.push('Price must be greater than 0');
    if (p.stock == null || p.stock < 0) errors.push('Stock must be 0 or more');
    if (!p.category) errors.push('Main category is required');
    const hasMain = p.main_image || p.image_url;
    if (!hasMain) errors.push('Main image is required');
    if (p.discount_price != null && p.discount_price >= p.price) errors.push('Discount price must be less than price');
    return errors;
  }

  static async getSessionProducts(vendorId: string, sessionId: string) {
    const { data, error } = await supabase
      .from('imported_products')
      .select('*')
      .eq('vendor_id', vendorId)
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return data || [];
  }

  static async submitSelectedProducts(vendorId: string, sessionId: string) {
    const { data: selected, error: fetchError } = await supabase
      .from('imported_products')
      .select('*')
      .eq('vendor_id', vendorId)
      .eq('session_id', sessionId)
      .eq('selected', true);

    if (fetchError) throw fetchError;
    if (!selected || selected.length === 0) throw new Error('No products selected');

    // Validate every row server-side as well
    const invalid = selected
      .map(p => ({ id: p.id, name: p.name, errors: this.validate(p) }))
      .filter(p => p.errors.length > 0);
    if (invalid.length > 0) {
      const msg = invalid.slice(0, 3).map(p => `${p.name}: ${p.errors[0]}`).join('; ');
      throw new Error(`${invalid.length} product(s) have issues. Fix: ${msg}`);
    }

    const products = selected.map(p => {
      const detected = detectMainCategory(p.category, p.subcategory, p.name);
      const finalMainCat = p.category || detected.mainCategory;
      const finalSubCat = p.subcategory || detected.subcategory || 'Other';

      // Always guarantee positive non-null shipping measurements to satisfy DB constraint
      const isTech = (finalMainCat || '').toLowerCase().includes('electron') || (p.name || '').toLowerCase().includes('phone') || (p.name || '').toLowerCase().includes('pixel');
      const defaultWeight = isTech ? 0.45 : 0.5;
      const defaultLength = isTech ? 19.0 : 20.0;
      const defaultWidth = isTech ? 10.0 : 15.0;
      const defaultHeight = isTech ? 3.5 : 5.0;

      const safeWeight = (p.weight_kg && Number(p.weight_kg) > 0) ? Number(p.weight_kg) : defaultWeight;
      const safeLength = (p.length_cm && Number(p.length_cm) > 0) ? Number(p.length_cm) : defaultLength;
      const safeWidth = (p.width_cm && Number(p.width_cm) > 0) ? Number(p.width_cm) : defaultWidth;
      const safeHeight = (p.height_cm && Number(p.height_cm) > 0) ? Number(p.height_cm) : defaultHeight;

      return {
        vendor_id: vendorId,
        name: p.name,
        description: p.description || '',
        price: p.price || 0,
        original_price: p.discount_price ? p.price : null,
        currency: p.currency || 'KES',
        sku: p.sku || null,
        brand: p.brand || null,
        stock_quantity: p.stock || 0,
        category: finalMainCat,
        subcategory: finalSubCat,
        sub_subcategory: p.sub_subcategory || '',
        main_category: finalMainCat,
        main_image: p.main_image || p.image_url || '',
        images: p.images && p.images.length
          ? (p.main_image && !p.images.includes(p.main_image) ? [p.main_image, ...p.images] : p.images)
          : (p.main_image ? [p.main_image] : []),
        tags: p.tags || [],
        specifications: {
          ...(p.specifications || {}),
          condition: isElectronicsCategory(finalMainCat) ? (p.condition || 'brand_new') : null,
          attributes: p.attributes || {}
        },
        weight_kg: safeWeight,
        length_cm: safeLength,
        width_cm: safeWidth,
        height_cm: safeHeight,
        warranty_period: p.warranty_period ?? null,
        warranty_unit: p.warranty_unit || null,
        has_warranty: !!p.warranty_period,
        commission_percentage: CommissionService.getCategoryCommissionRate(finalMainCat, finalSubCat),
        status: 'pending',
        is_active: false,
      };
    });

    // Chunk inserts for large submissions
    const CHUNK = 50;
    const inserted: any[] = [];
    for (let i = 0; i < products.length; i += CHUNK) {
      const { data, error } = await supabase.from('products').insert(products.slice(i, i + CHUNK)).select();
      if (error) throw error;
      if (data) inserted.push(...data);
    }

    // Also persist attributes into product_attributes table
    if (inserted && inserted.length > 0) {
      const attributeRows: any[] = [];
      inserted.forEach((prod, idx) => {
        const original = selected[idx];
        const cond = original?.condition || 'brand_new';
        if (isElectronicsCategory(prod.category, prod.main_category) && cond) {
          attributeRows.push({
            product_id: prod.id,
            attribute_name: 'Condition',
            attribute_value: cond === 'refurbished' ? 'Refurbished' : 'Brand New'
          });
        }
        if (original && original.attributes && typeof original.attributes === 'object') {
          Object.entries(original.attributes).forEach(([attrName, attrVal]) => {
            if (attrVal !== undefined && attrVal !== null && String(attrVal).trim() !== '' && String(attrName).toLowerCase() !== 'condition') {
              attributeRows.push({
                product_id: prod.id,
                attribute_name: String(attrName).trim(),
                attribute_value: String(attrVal).trim()
              });
            }
          });
        }
      });

      if (attributeRows.length > 0) {
        try {
          await (supabase as any).from('product_attributes').insert(attributeRows);
        } catch (attrErr) {
          console.warn('Could not insert product attributes for imported products:', attrErr);
        }
      }
    }

    await this.deleteSession(vendorId, sessionId);
    return inserted;
  }
}
