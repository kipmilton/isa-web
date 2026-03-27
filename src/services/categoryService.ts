// @ts-nocheck
import { supabase } from "@/integrations/supabase/client";

export interface Category {
  id: string;
  name: string;
  parent_id: string | null;
  level: number;
  is_active: boolean;
  sort_order: number;
  description?: string;
  image_url?: string;
  created_at: string;
  children?: Category[];
}

export class CategoryService {
  static async getCategories(): Promise<Category[]> {
    const { data, error } = await supabase
      .from('product_categories')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (error) { console.error('Error:', error); return []; }
    return data || [];
  }

  static async getAllCategories(): Promise<Category[]> {
    const { data, error } = await supabase
      .from('product_categories')
      .select('*')
      .order('sort_order', { ascending: true });
    if (error) { console.error('Error:', error); return []; }
    return data || [];
  }

  static buildTree(categories: Category[]): Category[] {
    const map = new Map<string, Category>();
    const roots: Category[] = [];

    categories.forEach(cat => {
      map.set(cat.id, { ...cat, children: [] });
    });

    categories.forEach(cat => {
      const node = map.get(cat.id)!;
      if (cat.parent_id && map.has(cat.parent_id)) {
        map.get(cat.parent_id)!.children!.push(node);
      } else {
        roots.push(node);
      }
    });

    return roots;
  }

  static async createCategory(name: string, parentId: string | null, level: number) {
    const { data, error } = await supabase
      .from('product_categories')
      .insert({ name, parent_id: parentId, level, is_active: true, sort_order: 0 })
      .select();
    if (error) throw error;
    return data;
  }

  static async updateCategory(id: string, updates: Partial<Category>) {
    const { data, error } = await supabase
      .from('product_categories')
      .update(updates)
      .eq('id', id)
      .select();
    if (error) throw error;
    return data;
  }

  static async deleteCategory(id: string) {
    // First delete children
    await supabase.from('product_categories').delete().eq('parent_id', id);
    const { error } = await supabase.from('product_categories').delete().eq('id', id);
    if (error) throw error;
  }

  static getSubcategories(categories: Category[], parentId: string): Category[] {
    return categories.filter(c => c.parent_id === parentId);
  }

  static getMainCategories(categories: Category[]): Category[] {
    return categories.filter(c => !c.parent_id);
  }
}
