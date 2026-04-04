// @ts-nocheck
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Edit, Trash2, ChevronRight, FolderTree } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { CategoryService, Category } from "@/services/categoryService";

const AdminCategories = () => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [tree, setTree] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [formData, setFormData] = useState({ name: '', parent_id: '', level: 1 });
  const { toast } = useToast();

  useEffect(() => { loadCategories(); }, []);

  const loadCategories = async () => {
    setLoading(true);
    const cats = await CategoryService.getAllCategories();
    setCategories(cats);
    setTree(CategoryService.buildTree(cats));
    setLoading(false);
  };

  const handleSave = async () => {
    if (!formData.name.trim()) { toast({ title: "Error", description: "Name is required", variant: "destructive" }); return; }
    try {
      if (editingCategory) {
        await CategoryService.updateCategory(editingCategory.id, { name: formData.name, parent_id: formData.parent_id || null });
      } else {
        const parentId = formData.parent_id || null;
        const parentLevel = parentId ? (categories.find(c => c.id === parentId)?.level || 0) : 0;
        await CategoryService.createCategory(formData.name, parentId, parentLevel + 1);
      }
      toast({ title: "Success", description: `Category ${editingCategory ? 'updated' : 'created'}` });
      setShowDialog(false);
      setEditingCategory(null);
      setFormData({ name: '', parent_id: '', level: 1 });
      loadCategories();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this category and all its children?')) return;
    try {
      await CategoryService.deleteCategory(id);
      toast({ title: "Deleted" });
      loadCategories();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const openEdit = (cat: Category) => {
    setEditingCategory(cat);
    setFormData({ name: cat.name, parent_id: cat.parent_id || '', level: cat.level || 1 });
    setShowDialog(true);
  };

  const openCreate = (parentId?: string) => {
    setEditingCategory(null);
    setFormData({ name: '', parent_id: parentId || '', level: 1 });
    setShowDialog(true);
  };

  const renderCategory = (cat: Category, depth: number = 0) => (
    <div key={cat.id}>
      <div className={`flex items-center justify-between py-2 px-3 hover:bg-muted/50 rounded ${depth > 0 ? 'border-l-2 border-muted' : ''}`}
        style={{ marginLeft: depth * 24 }}>
        <div className="flex items-center gap-2">
          {cat.children && cat.children.length > 0 && <ChevronRight className="w-4 h-4 text-muted-foreground" />}
          <FolderTree className="w-4 h-4 text-muted-foreground" />
          <span className="font-medium text-sm">{cat.name}</span>
          <Badge variant="outline" className="text-xs">Level {cat.level || depth + 1}</Badge>
          {cat.children && <span className="text-xs text-muted-foreground">({cat.children.length} sub)</span>}
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => openCreate(cat.id)}><Plus className="w-3 h-3" /></Button>
          <Button variant="ghost" size="sm" onClick={() => openEdit(cat)}><Edit className="w-3 h-3" /></Button>
          <Button variant="ghost" size="sm" className="text-destructive" onClick={() => handleDelete(cat.id)}><Trash2 className="w-3 h-3" /></Button>
        </div>
      </div>
      {cat.children?.map(child => renderCategory(child, depth + 1))}
    </div>
  );

  const mainCategories = categories.filter(c => !c.parent_id);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Category Management</h2>
          <p className="text-muted-foreground">Manage product categories with 3-level hierarchy</p>
        </div>
        <Button onClick={() => openCreate()}><Plus className="w-4 h-4 mr-2" /> Add Category</Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Category Tree ({categories.length} total)</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? <p>Loading...</p> : tree.length === 0 ? <p className="text-muted-foreground">No categories yet.</p> :
            tree.map(cat => renderCategory(cat, 0))
          }
        </CardContent>
      </Card>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingCategory ? 'Edit Category' : 'Add Category'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Category Name</Label>
              <Input value={formData.name} onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))} placeholder="Enter category name" />
            </div>
            <div>
              <Label>Parent Category (optional)</Label>
              <Select value={formData.parent_id || 'none'} onValueChange={(v) => setFormData(prev => ({ ...prev, parent_id: v === 'none' ? '' : v }))}>
                <SelectTrigger><SelectValue placeholder="None (Main Category)" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None (Main Category)</SelectItem>
                  {categories.filter(c => (c.level || 1) < 3).map(c => (
                    <SelectItem key={c.id} value={c.id}>
                      {'—'.repeat((c.level || 1) - 1)} {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setShowDialog(false)} className="flex-1">Cancel</Button>
              <Button onClick={handleSave} className="flex-1">Save</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminCategories;
