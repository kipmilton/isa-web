import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, X, Tag, Sparkles } from "lucide-react";
import { ProductAttribute } from "@/types/product";

interface ProductAttributesProps {
  category: string;
  subcategory?: string;
  attributes: ProductAttribute[];
  onAttributesChange: (attributes: Omit<ProductAttribute, 'id' | 'product_id' | 'created_at' | 'updated_at'>[]) => void;
}

interface AttributeField {
  name: string;
  type: 'text' | 'select' | 'multi_suggest';
  options?: string[];
  placeholder?: string;
  required?: boolean;
}

const ProductAttributes = ({ 
  category, 
  subcategory, 
  attributes, 
  onAttributesChange 
}: ProductAttributesProps) => {
  const [localAttributes, setLocalAttributes] = useState<Omit<ProductAttribute, 'id' | 'product_id' | 'created_at' | 'updated_at'>[]>([]);
  const [customAttributeName, setCustomAttributeName] = useState("");
  const [customAttributeValue, setCustomAttributeValue] = useState("");

  // Define attribute fields based on category and subcategory
  const getAttributeFields = (): AttributeField[] => {
    const catLower = (category || "").toLowerCase();
    const subLower = (subcategory || "").toLowerCase();

    // 1. Swimwear Category
    if (catLower.includes("swimwear") || subLower.includes("swimwear") || subLower.includes("swimsuit")) {
      return [
        { 
          name: "Size", 
          type: "multi_suggest", 
          options: ["2T", "3T", "4T", "5T", "6", "7", "8", "10", "12", "14", "16", "XS", "S", "M", "L", "XL", "XXL", "28", "30", "32", "34", "36", "38", "40", "Free Size"], 
          placeholder: "e.g. 2T, 4T, 6, 8, 10, 12, 14 or S, M, L", 
          required: true 
        },
        { 
          name: "Color", 
          type: "text", 
          placeholder: "e.g. Vibrant Multi, Black, Navy, Floral", 
          required: true 
        },
        { 
          name: "Style", 
          type: "select", 
          options: ["One Piece", "Two Piece", "Bikini", "Tankini", "Swim Dress", "Cover-up / Sarong", "Swim Trunks", "Board Shorts", "Rash Guard", "Swim Diaper", "Jammers"],
          required: true
        },
        { 
          name: "Material", 
          type: "select", 
          options: ["Nylon / Spandex (Elastane)", "Polyester / Spandex", "Quick-Dry Fabric", "Chlorine Resistant", "UV50+ Protection Fabric", "Neoprene"] 
        },
        { 
          name: "Gender", 
          type: "select", 
          options: ["Girls", "Women", "Boys", "Men", "Kids Unisex", "Adult Unisex", "Baby"] 
        },
        { 
          name: "Age Group", 
          type: "select", 
          options: ["Baby / Infant (0-24M)", "Toddler (2T-5T)", "Kids (6-14Y)", "Teen", "Adult"] 
        }
      ];
    }

    // 2. Baby & Kids Category
    if (catLower.includes("baby") || catLower.includes("kids") || subLower.includes("kids") || subLower.includes("baby") || subLower.includes("girls") || subLower.includes("boys")) {
      return [
        { 
          name: "Size", 
          type: "multi_suggest", 
          options: ["0-3M", "3-6M", "6-9M", "9-12M", "12-18M", "18-24M", "2T", "3T", "4T", "5T", "6", "7", "8", "10", "12", "14", "16"], 
          placeholder: "e.g. 2T, 4T, 6, 8, 10, 12", 
          required: true 
        },
        { 
          name: "Color", 
          type: "text", 
          placeholder: "e.g. Multi-color, Pink, Blue, Yellow", 
          required: true 
        },
        { 
          name: "Style", 
          type: "text", 
          placeholder: "e.g. One-Piece, Romper, Two-Piece, Casual, Party" 
        },
        { 
          name: "Material", 
          type: "select", 
          options: ["100% Organic Cotton", "Cotton Blend", "Fleece", "Nylon / Spandex", "Polyester", "Denim"] 
        },
        { 
          name: "Gender", 
          type: "select", 
          options: ["Girls", "Boys", "Unisex", "Baby"] 
        },
        { 
          name: "Age Group", 
          type: "select", 
          options: ["Infant (0-12M)", "Toddler (1-3Y)", "Kids (4-12Y)", "Teen (13-16Y)"] 
        }
      ];
    }

    // 3. Fashion Category
    if (catLower.includes("fashion") || catLower.includes("clothing") || catLower.includes("apparel")) {
      // Shoes / Footwear
      if (subLower.includes("shoes") || subLower.includes("footwear") || subLower.includes("sneakers") || subLower.includes("boots")) {
        return [
          { 
            name: "Shoe Size", 
            type: "multi_suggest", 
            options: ["3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "EU 36", "EU 37", "EU 38", "EU 39", "EU 40", "EU 41", "EU 42", "EU 43", "EU 44", "EU 45"], 
            placeholder: "e.g. 7, 8, 9, 10 or EU 40, 41, 42", 
            required: true 
          },
          { name: "Color", type: "text", placeholder: "e.g. Black, White, Brown", required: true },
          { name: "Material", type: "select", options: ["Genuine Leather", "Synthetic Leather", "Canvas", "Mesh / Fabric", "Suede", "Rubber"] },
          { name: "Style", type: "select", options: ["Sneakers", "Formal / Oxford", "Loafers", "Boots", "Sandals", "Heels", "Flats", "Slippers", "Running / Sports"] },
          { name: "Gender", type: "select", options: ["Men", "Women", "Unisex", "Boys", "Girls"] }
        ];
      }

      // General Clothing / Apparel
      return [
        { 
          name: "Size", 
          type: "multi_suggest", 
          options: ["XS", "S", "M", "L", "XL", "XXL", "XXXL", "28", "30", "32", "34", "36", "38", "40", "Free Size", "Plus Size"], 
          placeholder: "e.g. S, M, L, XL or 32, 34, 36", 
          required: true 
        },
        { name: "Color", type: "text", placeholder: "e.g. Navy Blue, Black, Wine Red", required: true },
        { name: "Style", type: "select", options: ["Casual", "Formal / Business", "Sportswear", "Evening / Party", "Streetwear", "Vintage", "Boho", "Slim Fit", "Oversized"] },
        { name: "Material", type: "select", options: ["100% Cotton", "Cotton Blend", "Polyester", "Silk", "Linen", "Denim", "Wool", "Rayon / Viscose", "Spandex / Elastane"] },
        { name: "Clothing Type", type: "select", options: ["T-Shirt", "Shirt", "Dress", "Pants / Trousers", "Jeans", "Skirt", "Jacket", "Coat", "Sweater", "Hoodie", "Blazer", "Shorts"] },
        { name: "Gender", type: "select", options: ["Men", "Women", "Unisex", "Boys", "Girls"] },
        { name: "Age Group", type: "select", options: ["Adult", "Teen", "Kids", "Toddler"] }
      ];
    }

    // 4. Sports & Outdoors
    if (catLower.includes("sports") || catLower.includes("outdoor") || catLower.includes("fitness")) {
      return [
        { 
          name: "Size", 
          type: "multi_suggest", 
          options: ["XS", "S", "M", "L", "XL", "XXL", "One Size", "Standard"], 
          placeholder: "e.g. S, M, L or One Size" 
        },
        { name: "Color", type: "text", placeholder: "e.g. Black / Neon Green" },
        { name: "Style", type: "select", options: ["Athletic", "Compression", "Dry-Fit", "Loose Fit", "Waterproof", "Thermal"] },
        { name: "Material", type: "select", options: ["Polyester / Spandex", "Moisture-Wicking Fabric", "Nylon", "Neoprene", "Cotton", "Gore-Tex"] },
        { name: "Gender", type: "select", options: ["Men", "Women", "Unisex", "Kids"] }
      ];
    }

    // 5. Beauty & Personal Care
    if (catLower.includes("beauty") || catLower.includes("personal care") || catLower.includes("cosmetic") || catLower.includes("fragrance")) {
      return [
        { 
          name: "Volume / Net Weight", 
          type: "select", 
          options: ["15ml", "30ml", "50ml", "75ml", "100ml", "150ml", "200ml", "250ml", "500ml", "50g", "100g", "200g", "250g", "500g", "1kg"] 
        },
        { name: "Shade / Scent", type: "text", placeholder: "e.g. Vanilla Musk, Nude 02, Matte Red" },
        { name: "Skin / Hair Type", type: "select", options: ["All Skin Types", "Sensitive Skin", "Dry Skin", "Oily Skin", "Combination Skin", "All Hair Types", "Curly Hair", "Dry Damaged Hair"] },
        { name: "Formulation", type: "select", options: ["Liquid", "Cream", "Serum", "Gel", "Powder", "Spray", "Oil", "Lotion", "Stick"] }
      ];
    }

    // Default general attributes for any other category
    return [
      { name: "Color", type: "text", placeholder: "e.g. Black, Silver, White" },
      { name: "Size / Dimensions", type: "text", placeholder: "e.g. Standard, Large, 12x18 inch" },
      { name: "Material", type: "text", placeholder: "e.g. Stainless Steel, Wood, Plastic, Fabric" },
      { name: "Style", type: "text", placeholder: "e.g. Modern, Minimalist, Classic" }
    ];
  };

  const attributeFields = getAttributeFields();

  useEffect(() => {
    // Initialize local attributes from props
    if (attributes && attributes.length > 0) {
      setLocalAttributes(attributes.map(attr => ({
        attribute_name: attr.attribute_name,
        attribute_value: attr.attribute_value
      })));
    }
  }, [attributes]);

  useEffect(() => {
    // Notify parent of changes
    onAttributesChange(localAttributes);
  }, [localAttributes, onAttributesChange]);

  const addAttribute = (name: string, value: string) => {
    if (!name.trim() || !value.trim()) return;
    
    // If attribute exists, update it; otherwise append
    setLocalAttributes(prev => {
      const existingIndex = prev.findIndex(a => a.attribute_name.toLowerCase() === name.trim().toLowerCase());
      if (existingIndex >= 0) {
        const next = [...prev];
        next[existingIndex] = { attribute_name: name.trim(), attribute_value: value.trim() };
        return next;
      }
      return [...prev, { attribute_name: name.trim(), attribute_value: value.trim() }];
    });
  };

  const removeAttribute = (name: string) => {
    setLocalAttributes(prev => prev.filter(attr => attr.attribute_name !== name));
  };

  const updateAttribute = (name: string, value: string) => {
    if (!value || value.trim() === "") {
      removeAttribute(name);
      return;
    }
    setLocalAttributes(prev => {
      const exists = prev.some(a => a.attribute_name === name);
      if (exists) {
        return prev.map(attr => attr.attribute_name === name ? { ...attr, attribute_value: value } : attr);
      }
      return [...prev, { attribute_name: name, attribute_value: value }];
    });
  };

  const handleMultiSuggestToggle = (fieldName: string, option: string) => {
    const existing = localAttributes.find(a => a.attribute_name === fieldName);
    let currentValues = existing?.attribute_value ? existing.attribute_value.split(',').map(s => s.trim()).filter(Boolean) : [];
    
    if (currentValues.includes(option)) {
      currentValues = currentValues.filter(v => v !== option);
    } else {
      currentValues.push(option);
    }

    if (currentValues.length === 0) {
      removeAttribute(fieldName);
    } else {
      updateAttribute(fieldName, currentValues.join(', '));
    }
  };

  const addCustomAttribute = () => {
    if (!customAttributeName.trim() || !customAttributeValue.trim()) return;
    addAttribute(customAttributeName, customAttributeValue);
    setCustomAttributeName("");
    setCustomAttributeValue("");
  };

  return (
    <Card className="border-slate-200">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Tag className="w-4 h-4 text-primary" />
            Product Attributes & Variations (Size, Color, Style)
          </CardTitle>
          <Badge variant="outline" className="text-xs bg-slate-50">
            {category || "General"}
          </Badge>
        </div>
        <CardDescription className="text-xs text-slate-500">
          Specify variants like sizes (e.g. 2T, 4T, 6, 8, 10, 12, 14), colors, materials, and styles to allow customers to select options on the product page.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Predefined Category Attributes */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {attributeFields.map((field) => {
            const existingAttribute = localAttributes.find(attr => attr.attribute_name === field.name);
            const currentValue = existingAttribute?.attribute_value || "";

            return (
              <div key={field.name} className="space-y-1.5 p-3 rounded-lg bg-slate-50/60 border border-slate-100">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold text-slate-800 flex items-center gap-1">
                    {field.name}
                    {field.required && <span className="text-red-500">*</span>}
                  </Label>
                  {currentValue && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-5 px-1.5 text-xs text-slate-400 hover:text-red-600"
                      onClick={() => removeAttribute(field.name)}
                    >
                      Clear
                    </Button>
                  )}
                </div>
                
                {field.type === 'select' ? (
                  <Select
                    value={currentValue}
                    onValueChange={(value) => updateAttribute(field.name, value)}
                  >
                    <SelectTrigger className="bg-white text-xs h-9">
                      <SelectValue placeholder={`Select ${field.name}`} />
                    </SelectTrigger>
                    <SelectContent>
                      {field.options?.map((option) => (
                        <SelectItem key={option} value={option} className="text-xs">
                          {option}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : field.type === 'multi_suggest' ? (
                  <div className="space-y-2">
                    <Input
                      value={currentValue}
                      onChange={(e) => updateAttribute(field.name, e.target.value)}
                      placeholder={field.placeholder || `Enter ${field.name}`}
                      className="bg-white text-xs h-9"
                    />
                    {field.options && field.options.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        <span className="text-[10px] text-slate-500 flex items-center gap-0.5 mr-1">
                          <Sparkles className="w-3 h-3 text-amber-500" /> Click to add:
                        </span>
                        {field.options.map((opt) => {
                          const isSelected = currentValue.split(',').map(s => s.trim()).includes(opt);
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => handleMultiSuggestToggle(field.name, opt)}
                              className={`text-[11px] px-2 py-0.5 rounded border transition-colors ${
                                isSelected
                                  ? "bg-primary text-white border-primary font-medium"
                                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <Input
                    value={currentValue}
                    onChange={(e) => updateAttribute(field.name, e.target.value)}
                    placeholder={field.placeholder || `Enter ${field.name}`}
                    className="bg-white text-xs h-9"
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Custom Attribute Creator */}
        <div className="border-t border-slate-100 pt-3">
          <Label className="text-xs font-semibold text-slate-700">Add Custom Attribute</Label>
          <div className="flex gap-2 mt-1.5">
            <Input
              value={customAttributeName}
              onChange={(e) => setCustomAttributeName(e.target.value)}
              placeholder="Attribute Name (e.g. Sleeve Length, Pattern, Fit)"
              className="bg-white text-xs h-9 flex-1"
            />
            <Input
              value={customAttributeValue}
              onChange={(e) => setCustomAttributeValue(e.target.value)}
              placeholder="Value (e.g. Sleeveless, Geometric Print, Regular)"
              className="bg-white text-xs h-9 flex-1"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addCustomAttribute}
              disabled={!customAttributeName.trim() || !customAttributeValue.trim()}
              className="h-9"
            >
              <Plus className="w-4 h-4 mr-1" /> Add
            </Button>
          </div>
        </div>

        {/* Display Current Attributes Badges */}
        {localAttributes.length > 0 && (
          <div className="border-t border-slate-100 pt-3">
            <Label className="text-xs font-semibold text-slate-600">Configured Attributes for this Product:</Label>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {localAttributes.map((attr) => (
                <Badge key={attr.attribute_name} variant="secondary" className="text-xs py-1 px-2.5 bg-blue-50 text-blue-900 border border-blue-200 flex items-center gap-1.5">
                  <span className="font-semibold">{attr.attribute_name}:</span>
                  <span>{attr.attribute_value}</span>
                  <button
                    type="button"
                    className="ml-1 text-slate-400 hover:text-red-600"
                    onClick={() => removeAttribute(attr.attribute_name)}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default ProductAttributes;