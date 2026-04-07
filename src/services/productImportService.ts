// @ts-nocheck
import { supabase } from "@/integrations/supabase/client";

export interface ImportedProduct {
  id: string;
  vendor_id: string;
  session_id: string;
  name: string;
  description?: string;
  price: number;
  stock: number;
  category?: string;
  subcategory?: string;
  sub_subcategory?: string;
  image_url?: string;
  images?: string[];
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
    const lines = text.trim().split('\n');
    if (lines.length < 2) return [];
    const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
    return lines.slice(1).map(line => {
      const values = line.split(',').map(v => v.trim().replace(/"/g, ''));
      const row: Record<string, string> = {};
      headers.forEach((h, i) => { row[h] = values[i] || ''; });
      return row;
    });
  }

  static mapImportFields(row: Record<string, string>): Partial<ImportedProduct> {
    const nameKeys = ['name', 'product_name', 'title', 'item_name', 'product'];
    const priceKeys = ['price', 'cost', 'amount', 'unit_price', 'selling_price'];
    const stockKeys = ['stock', 'quantity', 'stock_quantity', 'qty', 'inventory'];
    const categoryKeys = ['category', 'cat', 'product_category', 'type'];
    const descKeys = ['description', 'desc', 'product_description', 'details'];
    const imageKeys = ['image', 'image_url', 'img', 'photo', 'picture', 'main_image'];

    const findValue = (keys: string[]) => {
      for (const key of keys) {
        const found = Object.keys(row).find(k => k.toLowerCase() === key.toLowerCase());
        if (found && row[found]) return row[found];
      }
      return '';
    };

    return {
      name: findValue(nameKeys) || 'Unnamed Product',
      price: parseFloat(findValue(priceKeys)) || 0,
      stock: parseInt(findValue(stockKeys)) || 0,
      category: findValue(categoryKeys) || '',
      description: findValue(descKeys) || '',
      image_url: findValue(imageKeys) || '',
    };
  }

  static async importFromCSV(vendorId: string, csvText: string, sessionId: string) {
    const rows = this.parseCSV(csvText);
    const products = rows.map(row => {
      const mapped = this.mapImportFields(row);
      return {
        vendor_id: vendorId,
        session_id: sessionId,
        name: mapped.name || 'Unnamed',
        description: mapped.description || null,
        price: mapped.price || 0,
        stock: mapped.stock || 0,
        category: mapped.category || null,
        image_url: mapped.image_url || null,
        images: [],
        selected: false,
        source: 'csv',
        raw_data: row,
      };
    });

    const { data, error } = await supabase
      .from('imported_products')
      .insert(products)
      .select();
    if (error) throw error;
    return data;
  }

  static async importFromJSON(vendorId: string, jsonData: any[], sessionId: string) {
    const products = jsonData.map(item => {
      const mapped = this.mapImportFields(item);
      return {
        vendor_id: vendorId,
        session_id: sessionId,
        name: mapped.name || item.name || 'Unnamed',
        description: mapped.description || item.description || null,
        price: mapped.price || item.price || 0,
        stock: mapped.stock || item.stock || 0,
        category: mapped.category || item.category || null,
        image_url: mapped.image_url || item.image_url || item.image || null,
        images: item.images || [],
        selected: false,
        source: 'api',
        raw_data: item,
      };
    });

    const { data, error } = await supabase
      .from('imported_products')
      .insert(products)
      .select();
    if (error) throw error;
    return data;
  }

  static async importFromAPI(vendorId: string, apiUrl: string, sessionId: string) {
    let response: Response;

    try {
      response = await fetch(apiUrl, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
      });
    } catch (error: any) {
      throw new Error(
        'Could not fetch that URL from the browser. The endpoint may be blocking cross-origin requests (CORS) or may not be publicly accessible.'
      );
    }

    if (!response.ok) {
      throw new Error(`API returned ${response.status}`);
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('application/json')) {
      throw new Error(
        'That link did not return JSON. Please use a product API endpoint that responds with application/json, not a normal website page.'
      );
    }

    let jsonData: any;
    try {
      jsonData = await response.json();
    } catch {
      throw new Error('The API response was not valid JSON.');
    }

    const items = Array.isArray(jsonData) ? jsonData : jsonData.products || jsonData.data || jsonData.items || [];
    if (!Array.isArray(items) || items.length === 0) throw new Error('No products found in API response');
    return this.importFromJSON(vendorId, items, sessionId);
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
    return await supabase
      .from('imported_products')
      .update({ selected })
      .eq('id', id);
  }

  static async updateImportedProduct(id: string, updates: Partial<ImportedProduct>) {
    return await supabase
      .from('imported_products')
      .update(updates)
      .eq('id', id);
  }

  static async deleteSession(vendorId: string, sessionId: string) {
    return await supabase
      .from('imported_products')
      .delete()
      .eq('vendor_id', vendorId)
      .eq('session_id', sessionId);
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

    const products = selected.map(p => ({
      vendor_id: vendorId,
      name: p.name,
      description: p.description || '',
      price: p.price || 0,
      stock_quantity: p.stock || 0,
      category: p.category || '',
      subcategory: p.subcategory || '',
      main_image: p.image_url || '',
      images: p.images || [],
      status: 'pending',
      is_active: false,
    }));

    const { data, error } = await supabase.from('products').insert(products).select();
    if (error) throw error;

    // Cleanup imported products for this session
    await this.deleteSession(vendorId, sessionId);
    return data;
  }
}
