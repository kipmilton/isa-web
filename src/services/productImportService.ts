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
  condition?: string;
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

  static parseCSV(text: string): Array<Record<string, string>> {
    const lines = text.replace(/\r\n/g, '\n').trim().split('\n');
    if (lines.length < 2) return [];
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
    const headers = parseLine(lines[0]);
    return lines.slice(1).filter(l => l.trim()).map(line => {
      const values = parseLine(line);
      const row: Record<string, string> = {};
      headers.forEach((h, i) => { row[h] = values[i] ?? ''; });
      return row;
    });
  }

  static mapImportFields(row: Record<string, any>): Partial<ImportedProduct> {
    const find = (...keys: string[]): any => {
      for (const key of keys) {
        const k = Object.keys(row).find(rk => rk.toLowerCase().trim() === key.toLowerCase());
        if (k && row[k] !== undefined && row[k] !== null && row[k] !== '') return row[k];
      }
      return '';
    };
    const num = (v: any): number | null => {
      if (v === '' || v == null) return null;
      const n = parseFloat(String(v).replace(/[^0-9.\-]/g, ''));
      return Number.isFinite(n) ? n : null;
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

    const mainImage = find('main_image', 'image', 'image_url', 'img', 'photo', 'picture', 'thumbnail', 'src', 'img_src', 'image_src');
    const galleryRaw = find('images', 'gallery', 'image_urls', 'photos');
    let gallery: string[] = [];
    if (Array.isArray(galleryRaw)) gallery = galleryRaw.filter(Boolean).map(String);
    else if (galleryRaw) gallery = splitList(galleryRaw);

    const rawStock = int(find('stock', 'quantity', 'stock_quantity', 'qty', 'inventory'));

    return {
      name: String(find('name', 'product_name', 'title', 'item_name', 'product', 'heading', 'model') || 'Unnamed Product'),
      description: String(find('description', 'desc', 'product_description', 'details', 'long_description') || ''),
      price: num(find('price', 'cost', 'amount', 'unit_price', 'selling_price', 'price_text', 'kes', 'ksh')) || 0,
      discount_price: num(find('discount_price', 'sale_price', 'discounted_price')),
      currency: String(find('currency') || 'KES'),
      sku: String(find('sku', 'product_code', 'item_code') || ''),
      stock: rawStock !== null ? rawStock : 10,
      brand: String(find('brand', 'manufacturer', 'make') || ''),
      condition: (() => {
        const c = String(find('condition', 'product_condition', 'state') || '').toLowerCase();
        if (c.includes('refurbish') || c.includes('renew') || c.includes('ex-uk') || c.includes('used')) return 'refurbished';
        if (c.includes('new')) return 'brand_new';
        return c || 'brand_new';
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
        // Extract size, color, style, material, gender from explicit columns if present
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
    const detected = detectMainCategory(mapped.category, mapped.name);
    const finalMainCat = detected.main_category || mapped.category || null;
    const finalSubCat = mapped.subcategory || detected.subcategory || null;
    return {
      vendor_id: vendorId,
      session_id: sessionId,
      name: mapped.name || 'Unnamed',
      description: mapped.description || null,
      price: mapped.price || 0,
      discount_price: mapped.discount_price ?? null,
      currency: mapped.currency || 'KES',
      sku: mapped.sku || null,
      stock: mapped.stock || 0,
      brand: mapped.brand || null,
      condition: mapped.condition || 'new',
      warranty_period: mapped.warranty_period ?? null,
      warranty_unit: mapped.warranty_unit || 'months',
      weight_kg: mapped.weight_kg ?? null,
      length_cm: mapped.length_cm ?? null,
      width_cm: mapped.width_cm ?? null,
      height_cm: mapped.height_cm ?? null,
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
      selected: false,
      source,
      raw_data: row,
    };
  }

  static async importFromCSV(vendorId: string, csvText: string, sessionId: string) {
    const rows = this.parseCSV(csvText);
    return this.bulkInsert(vendorId, sessionId, 'csv', rows);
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
      const detected = detectMainCategory(p.category, p.name);
      const finalMainCat = detected.main_category || p.category || '';
      const finalSubCat = p.subcategory || detected.subcategory || '';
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
        attributes: p.attributes || {}
      },
      weight_kg: p.weight_kg ?? null,
      length_cm: p.length_cm ?? null,
      width_cm: p.width_cm ?? null,
      height_cm: p.height_cm ?? null,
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
        if (original && original.attributes && typeof original.attributes === 'object') {
          Object.entries(original.attributes).forEach(([attrName, attrVal]) => {
            if (attrVal !== undefined && attrVal !== null && String(attrVal).trim() !== '') {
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
