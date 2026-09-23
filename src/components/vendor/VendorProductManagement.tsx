// @ts-nocheck
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { 
  Plus, 
  Edit, 
  Trash2, 
  Eye, 
  Search, 
  Package, 
  Loader2,
  AlertCircle
} from "lucide-react";
import { Product, ProductAttribute, ProductImage } from "@/types/product";
import { ProductService } from "@/services/productService";
import { CommissionService, CommissionInfo } from "@/services/commissionService";
import { useToast } from "@/hooks/use-toast";
import { useConfetti } from "@/contexts/ConfettiContext";
import { useNavigate } from "react-router-dom";
import ImageUpload from "./ImageUpload";
import ProductAttributes from "./ProductAttributes";
import ProductImageFallback from "@/components/ProductImageFallback";
import { normalizeAppAssetUrl } from "@/lib/appConfig";

interface VendorProductManagementProps {
  user: any;
  isFullPage?: boolean;
}

interface ProductFormData {
  name: string;
  description: string;
  price: number;
  original_price?: number;
  category: string;
  subcategory?: string;
  brand?: string;
  brand_level?: "entry" | "medium" | "high";
  stock_quantity: number;
  sku?: string;
  tags: string[];
  specifications: Record<string, any>;
  is_featured: boolean;
  is_active: boolean;
  main_image?: string;
  images?: string[];
  commission_percentage?: number;
  status?: "pending" | "approved" | "rejected";
  rejection_reason?: string | null;
  return_eligible?: boolean;
  return_policy_guidelines?: string;
  return_policy_reason?: string;
  weight_kg?: number;
  length_cm?: number;
  width_cm?: number;
  height_cm?: number;
  warranty_period?: number;
  warranty_unit?: 'months' | 'years';
  has_warranty?: boolean;
  delivery_methods?: string[];
  materials?: string[];
  display_resolution?: string;
  display_size_inch?: number;
  hdd_size?: string;
  memory_capacity_gb?: number;
  modem_type?: string;
  mount_type?: string;
  plug_type?: string;
  system_memory?: string;
  voltage?: string;
  battery_capacity_mah?: number;
  connection_gender?: string;
  cpu_manufacturer?: string;
  graphics_memory_gb?: number;
  memory_technology?: string;
  panel_type?: string;
  processor_type?: string;
  storage_capacity_gb?: number;
}

export interface CategoryNode {
  name: string;
  sub?: CategoryNode[];
  extraFields?: string[];
}

export const CATEGORY_TREE: CategoryNode[] = [
  { 
    name: "Electronics", 
    sub: [
      { 
        name: "Mobile Phones & Tablets", 
        sub: [
          { name: "Smartphones" },
          { name: "Feature Phones" },
          { name: "Tablets" },
          { 
            name: "Phone Accessories", 
            sub: [
              { name: "Chargers" },
              { name: "Cases & Covers" },
              { name: "Screen Protectors" },
              { name: "Power Banks" }
            ] 
          }
        ] 
      },
      { 
        name: "Computers & Laptops", 
        sub: [
          { name: "Laptops" },
          { name: "Desktop Computers" },
          { name: "Computer Accessories" }
        ] 
      },
      { 
        name: "Audio & Video", 
        sub: [
          { name: "Headphones" },
          { name: "Speakers" },
          { name: "TVs & Monitors" }
        ] 
      },
      { 
        name: "Gaming", 
        sub: [
          { name: "Gaming Consoles" },
          { name: "Gaming Accessories" }
        ] 
      }
    ], 
    extraFields: ["RAM", "Storage", "Processor", "Display Size"] 
  },
  { 
    name: "Fashion", 
    sub: [
      { 
        name: "Men's Clothing", 
        sub: [
          { name: "T-Shirts" }, { name: "Shirts" }, { name: "Jeans" }, { name: "Pants" }, { name: "Jackets" }, { name: "Suits" }
        ] 
      },
      { 
        name: "Women's Clothing", 
        sub: [
          { name: "Dresses" }, { name: "Tops" }, { name: "Skirts" }, { name: "Jeans" }, { name: "Pants" }, { name: "Jackets" }
        ] 
      },
      { 
        name: "Shoes", 
        sub: [
          { name: "Men's Shoes" }, { name: "Women's Shoes" }, { name: "Sports Shoes" }
        ] 
      },
      { 
        name: "Accessories", 
        sub: [
          { name: "Bags" }, { name: "Watches" }, { name: "Jewelry" }, { name: "Belts" }
        ] 
      }
    ] 
  },
  { 
    name: "Swimwear", 
    sub: [
      { 
        name: "Women's Swimwear", 
        sub: [
          { name: "One-Piece Swimsuits" }, { name: "Bikinis" }, { name: "Tankinis" }, { name: "Swim Dresses" }, { name: "Cover-ups & Sarongs" }, { name: "Plus Size Swimwear" }, { name: "Maternity Swimwear" }
        ] 
      },
      { 
        name: "Men's Swimwear", 
        sub: [
          { name: "Swim Trunks" }, { name: "Board Shorts" }, { name: "Briefs" }, { name: "Jammers" }
        ] 
      },
      { 
        name: "Kids' Swimwear", 
        sub: [
          { name: "Girls' Swimsuits" }, { name: "One-Piece" }, { name: "Two-Piece" }, { name: "Boys' Swimsuits" }, { name: "Swim Shorts" }, { name: "Rash Guards" }, { name: "Swim Diapers" }
        ] 
      },
      { 
        name: "Accessories", 
        sub: [
          { name: "Swimming Goggles" }, { name: "Swim Caps" }, { name: "Beach Towels" }, { name: "Flip-Flops" }, { name: "Swim Bags" }, { name: "UV Protection Swimwear" }
        ] 
      }
    ] 
  },
  { 
    name: "Home & Garden", 
    sub: [
      { 
        name: "Furniture", 
        sub: [
          { name: "Living Room" }, { name: "Bedroom" }, { name: "Kitchen & Dining" }, { name: "Office" }
        ] 
      },
      { 
        name: "Decor", 
        sub: [
          { name: "Wall Art" }, { name: "Cushions & Throws" }, { name: "Vases & Planters" }
        ] 
      },
      { 
        name: "Kitchen", 
        sub: [
          { name: "Cookware" }, { name: "Small Appliances" }, { name: "Kitchen Accessories" }
        ] 
      },
      { 
        name: "Garden", 
        sub: [
          { name: "Plants" }, { name: "Garden Tools" }, { name: "Outdoor Furniture" }
        ] 
      }
    ] 
  },
  { 
    name: "Sports & Outdoors", 
    sub: [
      { 
        name: "Fitness", 
        sub: [
          { name: "Gym Equipment" }, { name: "Yoga & Pilates" }, { name: "Running" }
        ] 
      },
      { 
        name: "Team Sports", 
        sub: [
          { name: "Football" }, { name: "Basketball" }, { name: "Cricket" }
        ] 
      },
      { 
        name: "Outdoor Activities", 
        sub: [
          { name: "Camping" }, { name: "Hiking" }, { name: "Cycling" }
        ] 
      },
      { 
        name: "Water Sports", 
        sub: [
          { name: "Swimming" }, { name: "Fishing" }
        ] 
      }
    ] 
  },
  { 
    name: "Books & Media", 
    sub: [
      { 
        name: "Books", 
        sub: [
          { name: "Fiction" }, { name: "Non-Fiction" }, { name: "Academic" }, { name: "Children's Books" }
        ] 
      },
      { 
        name: "Music", 
        sub: [
          { name: "CDs" }, { name: "Vinyl Records" }
        ] 
      },
      { 
        name: "Movies & TV", 
        sub: [
          { name: "DVDs" }, { name: "Blu-rays" }
        ] 
      },
      { 
        name: "Gaming", 
        sub: [
          { name: "Video Games" }, { name: "Board Games" }
        ] 
      }
    ] 
  },
  { 
    name: "Toys & Games", 
    sub: [
      { 
        name: "Educational Toys", 
        sub: [
          { name: "STEM Toys" }, { name: "Learning Toys" }
        ] 
      },
      { 
        name: "Action Figures", 
        sub: [
          { name: "Superheroes" }, { name: "Anime & Manga" }
        ] 
      },
      { 
        name: "Dolls", 
        sub: [
          { name: "Fashion Dolls" }, { name: "Baby Dolls" }
        ] 
      },
      { 
        name: "Building Sets", 
        sub: [
          { name: "LEGO" }, { name: "Other Building Sets" }
        ] 
      },
      { 
        name: "Arts & Crafts", 
        sub: [
          { name: "Drawing & Painting" }, { name: "Craft Kits" }
        ] 
      },
      { 
        name: "Outdoor Toys", 
        sub: [
          { name: "Ride-On Toys" }, { name: "Play Equipment" }
        ] 
      }
    ] 
  },
  { 
    name: "Health & Wellness", 
    sub: [
      { 
        name: "Vitamins & Supplements", 
        sub: [
          { name: "Multivitamins" }, { name: "Protein Supplements" }, { name: "Herbal Supplements" }
        ] 
      },
      { 
        name: "Medical Devices", 
        sub: [
          { name: "Blood Pressure Monitors" }, { name: "Thermometers" }, { name: "First Aid" }
        ] 
      },
      { 
        name: "Fitness Equipment", 
        sub: [
          { name: "Cardio Equipment" }, { name: "Strength Training" }, { name: "Yoga Equipment" }
        ] 
      },
      { 
        name: "Personal Care", 
        sub: [
          { name: "Hair Removal" }, { name: "Oral Care" }, { name: "Skin Care" }
        ] 
      }
    ] 
  },
  { 
    name: "Baby & Kids", 
    sub: [
      { 
        name: "Baby Clothing", 
        sub: [
          { name: "Newborn (0-3 months)" }, { name: "3-6 months" }, { name: "6-12 months" }, { name: "12-24 months" }
        ] 
      },
      { 
        name: "Kids Clothing", 
        sub: [
          { name: "Boys (2-8 years)" }, { name: "Girls (2-8 years)" }, { name: "Boys (8-16 years)" }, { name: "Girls (8-16 years)" }
        ] 
      },
      { 
        name: "Baby Care", 
        sub: [
          { name: "Diapers & Wipes" }, { name: "Baby Food" }, { name: "Baby Bath & Skincare" }
        ] 
      },
      { 
        name: "Baby Gear", 
        sub: [
          { name: "Strollers" }, { name: "Car Seats" }, { name: "High Chairs" }
        ] 
      },
      { 
        name: "Toys", 
        sub: [
          { name: "Baby Toys" }, { name: "Educational Toys" }, { name: "Outdoor Toys" }
        ] 
      }
    ] 
  },
  { 
    name: "Pet Supplies", 
    sub: [
      { 
        name: "Dogs", 
        sub: [
          { name: "Food" }, { name: "Toys" }, { name: "Grooming" }, { name: "Health & Care" }
        ] 
      },
      { 
        name: "Cats", 
        sub: [
          { name: "Food" }, { name: "Toys" }, { name: "Grooming" }, { name: "Health & Care" }
        ] 
      },
      { 
        name: "Other Pets", 
        sub: [
          { name: "Birds" }, { name: "Fish" }, { name: "Small Animals" }
        ] 
      },
      { 
        name: "Pet Accessories", 
        sub: [
          { name: "Beds & Furniture" }, { name: "Collars & Leashes" }, { name: "Carriers & Travel" }
        ] 
      }
    ] 
  },
  { 
    name: "Beauty & Personal Care", 
    sub: [
      { 
        name: "Skincare", 
        sub: [
          { name: "Face Care" }, { name: "Body Care" }, { name: "Sun Care" }
        ] 
      },
      { 
        name: "Makeup", 
        sub: [
          { name: "Face Makeup" }, { name: "Eye Makeup" }, { name: "Lip Makeup" }
        ] 
      },
      { 
        name: "Hair Care", 
        sub: [
          { name: "Shampoo & Conditioner" }, { name: "Hair Styling" }, { name: "Hair Accessories" }
        ] 
      },
      { 
        name: "Fragrances", 
        sub: [
          { name: "Men's Fragrances" }, { name: "Women's Fragrances" }
        ] 
      },
      { 
        name: "Personal Care", 
        sub: [
          { name: "Oral Care" }, { name: "Bath & Body" }
        ] 
      }
    ] 
  },
  { 
    name: "Tools & Home Improvement", 
    sub: [
      { name: "Power Tools" }, { name: "Hand Tools" }, { name: "Plumbing Supplies" }, { name: "Electrical Fixtures" }, { name: "Paint & Wall Treatments" }
    ] 
  },
  { 
    name: "Automotive", 
    sub: [
      { 
        name: "Car Parts", 
        sub: [
          { name: "Engine Parts" }, { name: "Brake System" }, { name: "Suspension" }, { name: "Electrical" }
        ] 
      },
      { 
        name: "Car Accessories", 
        sub: [
          { name: "Interior" }, { name: "Exterior" }, { name: "Audio & Video" }
        ] 
      },
      { 
        name: "Motorcycle Parts", 
        sub: [
          { name: "Engine Parts" }, { name: "Body Parts" }, { name: "Accessories" }
        ] 
      },
      { 
        name: "Tools & Equipment", 
        sub: [
          { name: "Hand Tools" }, { name: "Power Tools" }, { name: "Diagnostic Tools" }
        ] 
      }
    ] 
  },
  { 
    name: "Travel & Luggage", 
    sub: [
      { name: "Suitcases" }, { name: "Travel Backpacks" }, { name: "Duffel Bags" }, { name: "Travel Accessories" }
    ] 
  },
  { 
    name: "Groceries", 
    sub: [
      { 
        name: "Beverages", 
        sub: [
          { name: "Water" }, { name: "Juice" }, { name: "Soft Drinks" }
        ] 
      },
      { 
        name: "Dry Foods", 
        sub: [
          { name: "Rice" }, { name: "Pasta" }, { name: "Cereals" }, { name: "Snacks" }
        ] 
      },
      { 
        name: "Spices & Condiments", 
        sub: [
          { name: "Household Essentials" }, { name: "Tissue Paper" }, { name: "Detergents" }, { name: "Cleaning Products" }
        ] 
      }
    ] 
  },
  { 
    name: "Office & Industrial", 
    sub: [
      { name: "Office Furniture" }, { name: "Printers & Toners" }, { name: "Office Electronics" }, { name: "Packaging Materials" }, { name: "Safety & Security Equipment" }
    ] 
  },
  { 
    name: "Alcoholic Beverages", 
    sub: [
      { 
        name: "Beer", 
        sub: [
          { name: "Lager" }, { name: "Stout" }, { name: "Ale" }, { name: "Craft Beer" }, { name: "Non-Alcoholic Beer" }
        ] 
      },
      { 
        name: "Wine", 
        sub: [
          { name: "Red Wine" }, { name: "Merlot" }, { name: "Cabernet Sauvignon" }, { name: "Shiraz" }, { name: "White Wine" }, { name: "Chardonnay" }, { name: "Sauvignon Blanc" }, { name: "Rosé Wine" }, { name: "Sparkling Wine" }, { name: "Champagne" }, { name: "Prosecco" }, { name: "Fortified Wine" }, { name: "Port" }, { name: "Sherry" }
        ] 
      },
      { 
        name: "Spirits", 
        sub: [
          { name: "Whisky" }, { name: "Scotch Whisky" }, { name: "Bourbon" }, { name: "Irish Whiskey" }, { name: "Vodka" }, { name: "Gin" }
        ] 
      },
      { 
        name: "Alcohol Gift Sets & Accessories", 
        sub: [
          { name: "Gift Packs (Assorted)" }, { name: "Wine Openers" }, { name: "Hip Flasks" }, { name: "Whiskey Stones" }, { name: "Bar Sets & Glassware" }
        ] 
      }
    ] 
  }
];

const INITIAL_FORM_STATE: ProductFormData = {
  name: "",
  description: "",
  price: 0,
  original_price: undefined,
  category: "",
  subcategory: "",
  brand: "",
  brand_level: "entry",
  stock_quantity: 0,
  sku: "",
  tags: [],
  specifications: {},
  is_featured: false,
  is_active: true,
  main_image: "",
  images: [],
  commission_percentage: undefined,
  return_eligible: true,
  return_policy_guidelines: "",
  return_policy_reason: "",
  weight_kg: undefined,
  length_cm: undefined,
  width_cm: undefined,
  height_cm: undefined,
  warranty_period: undefined,
  warranty_unit: undefined,
  has_warranty: false,
  delivery_methods: [],
  materials: [],
  display_resolution: "",
  display_size_inch: undefined,
  hdd_size: "",
  memory_capacity_gb: undefined,
  modem_type: "",
  mount_type: "",
  plug_type: "",
  system_memory: "",
  voltage: "",
  battery_capacity_mah: undefined,
  connection_gender: "",
  cpu_manufacturer: "",
  graphics_memory_gb: undefined,
  memory_technology: "",
  panel_type: "",
  processor_type: "",
  storage_capacity_gb: undefined
};

const VendorProductManagement = ({ user, isFullPage = false }: VendorProductManagementProps) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [statusFilter, setStatusFilter] = useState('All');
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  
  const { toast } = useToast();
  const { triggerConfetti } = useConfetti();
  const navigate = useNavigate();

  const [formData, setFormData] = useState<ProductFormData>(INITIAL_FORM_STATE);
  const [productAttributes, setProductAttributes] = useState<Omit<ProductAttribute, 'id' | 'product_id' | 'created_at' | 'updated_at'>[]>([]);
  const [productImages, setProductImages] = useState<Omit<ProductImage, 'id' | 'product_id' | 'created_at' | 'updated_at'>[]>([]);
  const [tagInput, setTagInput] = useState("");

  const [mainCategory, setMainCategory] = useState<string>("");
  const [subCategory, setSubCategory] = useState<string>("");
  const [subSubCategory, setSubSubCategory] = useState<string>("");
  const [extraFields, setExtraFields] = useState<{ [key: string]: string }>({});

  const [commissionInfo, setCommissionInfo] = useState<CommissionInfo | null>(null);
  const [banReasonDialogOpen, setBanReasonDialogOpen] = useState(false);
  const [banReasonText, setBanReasonText] = useState("");

  const formatMoneyValue = (value?: number | null) => (typeof value === "number" ? value : 0).toFixed(2);

  const getSubcategories = (main: string) => {
    const node = CATEGORY_TREE.find(cat => cat.name === main);
    return node?.sub || [];
  };

  const getSubSubcategories = (main: string, sub: string) => {
    const node = CATEGORY_TREE.find(cat => cat.name === main)?.sub?.find(s => s.name === sub);
    return node?.sub || [];
  };

  const getExtraFields = (main: string) => {
    const node = CATEGORY_TREE.find(cat => cat.name === main);
    return node?.extraFields || [];
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const result = await ProductService.getProductsByVendor(user.id);
      if (result.error) {
        toast({
          title: "Error",
          description: "Failed to load products",
          variant: "destructive"
        });
      } else {
        setProducts((result.data || []) as Product[]);
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load products",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const calculateCommission = async () => {
      if (mainCategory && formData.price > 0) {
        const categoryPath = CommissionService.buildCategoryPath(mainCategory, subCategory, subSubCategory);
        const commission = await CommissionService.getCommissionInfo(user.id, categoryPath, formData.price);
        setCommissionInfo(commission);
      } else {
        setCommissionInfo(null);
      }
    };
    calculateCommission();
  }, [mainCategory, subCategory, subSubCategory, formData.price, user.id]);

  const resetForm = () => {
    setFormData(INITIAL_FORM_STATE);
    setTagInput("");
    setMainCategory("");
    setSubCategory("");
    setSubSubCategory("");
    setExtraFields({});
    setProductAttributes([]);
    setProductImages([]);
    setCommissionInfo(null);
  };

  const handleEdit = (product: Product) => {
    setEditingProduct(product);

    // Normalize images from product
    let initialImages: string[] = [];
    if (Array.isArray(product.images)) {
      initialImages = product.images.filter(Boolean).map(normalizeAppAssetUrl);
    } else if (typeof product.images === 'string') {
      try {
        const parsed = JSON.parse(product.images);
        if (Array.isArray(parsed)) {
          initialImages = parsed.filter(Boolean).map(normalizeAppAssetUrl);
        } else if (product.images.trim()) {
          initialImages = [normalizeAppAssetUrl(product.images.trim())];
        }
      } catch {
        if (product.images.trim()) {
          initialImages = [normalizeAppAssetUrl(product.images.trim())];
        }
      }
    }
    if (initialImages.length === 0 && product.main_image) {
      initialImages = [normalizeAppAssetUrl(product.main_image)];
    }
    if (initialImages.length === 0 && (product as any).image_url) {
      initialImages = [normalizeAppAssetUrl((product as any).image_url)];
    }

    const primaryImage = product.main_image 
      ? normalizeAppAssetUrl(product.main_image) 
      : (initialImages[0] || "");

    setFormData({
      name: product.name || "",
      description: product.description || "",
      price: product.price || 0,
      original_price: product.original_price || undefined,
      category: product.category || "",
      subcategory: product.subcategory || "",
      brand: product.brand || "",
      brand_level: (product.brand_level as any) || "entry",
      stock_quantity: product.stock_quantity || 0,
      sku: product.sku || "",
      tags: product.tags || [],
      specifications: product.specifications || {},
      is_featured: product.is_featured || false,
      is_active: product.is_active !== undefined ? product.is_active : true,
      main_image: primaryImage,
      images: initialImages,
      commission_percentage: product.commission_percentage || undefined,
      return_eligible: product.return_eligible !== undefined ? product.return_eligible : true,
      return_policy_guidelines: product.return_policy_guidelines || "",
      return_policy_reason: product.return_policy_reason || "",
      weight_kg: product.weight_kg || undefined,
      length_cm: product.length_cm || undefined,
      width_cm: product.width_cm || undefined,
      height_cm: product.height_cm || undefined,
      warranty_period: product.warranty_period || undefined,
      warranty_unit: (product.warranty_unit as any) || undefined,
      has_warranty: product.has_warranty || false,
      delivery_methods: Array.isArray(product.delivery_methods) ? product.delivery_methods : [],
      materials: Array.isArray(product.materials) ? product.materials : [],
      display_resolution: product.display_resolution || "",
      display_size_inch: product.display_size_inch || undefined,
      hdd_size: product.hdd_size || "",
      memory_capacity_gb: product.memory_capacity_gb || undefined,
      modem_type: product.modem_type || "",
      mount_type: product.mount_type || "",
      plug_type: product.plug_type || "",
      system_memory: product.system_memory || "",
      voltage: product.voltage || "",
      battery_capacity_mah: product.battery_capacity_mah || undefined,
      connection_gender: product.connection_gender || "",
      cpu_manufacturer: product.cpu_manufacturer || "",
      graphics_memory_gb: product.graphics_memory_gb || undefined,
      memory_technology: product.memory_technology || "",
      panel_type: product.panel_type || "",
      processor_type: product.processor_type || "",
      storage_capacity_gb: product.storage_capacity_gb || undefined
    });

    setProductImages(initialImages.map((url, idx) => ({
      image_url: url,
      image_description: `Image ${idx + 1}`,
      display_order: idx,
      is_main_image: idx === 0
    })));

    setMainCategory(product.category || "");
    setSubCategory(product.subcategory || "");
    setSubSubCategory(product.sub_subcategory || "");

    if (product.category === 'Electronics') {
      setExtraFields({
        'RAM': product.ram || '',
        'Storage': product.storage || '',
        'Processor': product.processor || '',
        'Display Size': product.display_size || ''
      });
      setProductAttributes([]);
    } else {
      setExtraFields({});
      if (product.id) {
        ProductService.getProductAttributes(product.id).then((attrs) => {
          const list = Array.isArray(attrs) ? attrs : (attrs as any)?.data || [];
          setProductAttributes(list);
        }).catch(() => {
          setProductAttributes([]);
        });
      } else {
        setProductAttributes([]);
      }
    }

    if (product.id) {
      ProductService.getProductImages(product.id).then((imgs) => {
        if (imgs && imgs.length > 0) {
          const loadedUrls = imgs.map((img: any) => normalizeAppAssetUrl(img.image_url)).filter(Boolean);
          if (loadedUrls.length > 0) {
            setFormData(prev => ({
              ...prev,
              images: Array.from(new Set([...(prev.images || []), ...loadedUrls])),
              main_image: prev.main_image || loadedUrls[0]
            }));
            setProductImages(imgs.map((img: any, idx: number) => ({
              image_url: normalizeAppAssetUrl(img.image_url),
              image_description: img.image_description || `Image ${idx + 1}`,
              display_order: typeof img.display_order === 'number' ? img.display_order : idx,
              is_main_image: img.is_main_image || idx === 0
            })));
          }
        }
      }).catch(err => console.error("Error loading product images on edit:", err));
    }

    if (!isFullPage) {
      setShowAddDialog(true);
    }
  };

  const handleDelete = async (productId: string) => {
    if (!confirm("Are you sure you want to delete this product?")) return;

    try {
      const result = await ProductService.deleteProduct(productId);
      if (result.error) {
        throw new Error(result.error.message);
      }
      toast({
        title: "Success",
        description: "Product deleted successfully"
      });
      fetchProducts();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete product",
        variant: "destructive"
      });
    }
  };

  const addTag = () => {
    const trimmed = tagInput.trim();
    if (trimmed && !formData.tags.includes(trimmed)) {
      setFormData(prev => ({
        ...prev,
        tags: [...prev.tags, trimmed]
      }));
      setTagInput("");
    }
  };

  const removeTag = (tagToRemove: string) => {
    setFormData(prev => ({
      ...prev,
      tags: prev.tags.filter(tag => tag !== tagToRemove)
    }));
  };

  const handleReorderImages = (orderedUrls: string[]) => {
    setFormData(prev => ({
      ...prev,
      images: orderedUrls,
      main_image: orderedUrls[0] || ""
    }));
    setProductImages(orderedUrls.map((url, idx) => ({
      image_url: url,
      image_description: `Image ${idx + 1}`,
      display_order: idx,
      is_main_image: idx === 0
    })));
  };

  const handleSetMainImage = (imageUrl: string) => {
    setFormData(prev => {
      const currentImgs = prev.images || [];
      const ordered = [imageUrl, ...currentImgs.filter(u => u !== imageUrl)];
      return {
        ...prev,
        main_image: imageUrl,
        images: ordered
      };
    });
    setProductImages(prev => {
      const target = prev.find(img => img.image_url === imageUrl);
      const rest = prev.filter(img => img.image_url !== imageUrl);
      if (!target) return prev;
      return [
        { ...target, is_main_image: true, display_order: 0 },
        ...rest.map((img, idx) => ({ ...img, is_main_image: false, display_order: idx + 1 }))
      ];
    });
  };

  const handleImageUpload = (result: any) => {
    if (result.error) {
      toast({
        title: "Upload Failed",
        description: result.error,
        variant: "destructive"
      });
      return;
    }

    const currentImages = formData.images || [];
    const newImages = [...currentImages, result.url];
    const isFirst = newImages.length === 1;

    setFormData(prev => ({
      ...prev,
      main_image: isFirst || !prev.main_image ? result.url : prev.main_image,
      images: newImages
    }));

    const newImage: Omit<ProductImage, 'id' | 'product_id' | 'created_at' | 'updated_at'> = {
      image_url: result.url,
      image_description: `Image ${newImages.length}`,
      display_order: newImages.length - 1,
      is_main_image: isFirst || !formData.main_image
    };

    setProductImages(prev => [...prev, newImage]);
  };

  const handleImageRemove = (imageUrl: string) => {
    const newImages = (formData.images || []).filter(img => img !== imageUrl);
    const newMain = formData.main_image === imageUrl
      ? (newImages[0] || "")
      : (newImages.includes(formData.main_image || "") ? (formData.main_image || "") : (newImages[0] || ""));

    setFormData(prev => ({
      ...prev,
      images: newImages,
      main_image: newMain
    }));

    setProductImages(prev => {
      const remaining = prev.filter(img => img.image_url !== imageUrl);
      return remaining.map((img, idx) => ({
        ...img,
        display_order: idx,
        is_main_image: img.image_url === newMain || (idx === 0 && !remaining.some(r => r.image_url === newMain))
      }));
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      toast({
        title: "Missing Name",
        description: "Please provide a product name",
        variant: "destructive"
      });
      return;
    }

    if (!mainCategory) {
      toast({
        title: "Missing Category",
        description: "Please select a main category",
        variant: "destructive"
      });
      return;
    }

    if (!formData.price || formData.price <= 0) {
      toast({
        title: "Invalid Price",
        description: "Please enter a valid selling price",
        variant: "destructive"
      });
      return;
    }

    if (!formData.images || formData.images.length < 3) {
      toast({
        title: "Images Required",
        description: "Please upload at least 3 product images",
        variant: "destructive"
      });
      return;
    }

    setSubmitting(true);

    try {
      const generatedSku = formData.sku?.trim() || ('SKU-' + Math.random().toString(36).substring(2, 9).toUpperCase());
      const allImages = (formData.images || []).filter(Boolean);
      const validMainImage = (formData.main_image && allImages.includes(formData.main_image))
        ? formData.main_image
        : (allImages[0] || "");
      const orderedImages = validMainImage
        ? [validMainImage, ...allImages.filter(img => img !== validMainImage)]
        : allImages;

      const productData: any = {
        name: formData.name.trim(),
        description: formData.description?.trim() || "",
        brand: formData.brand?.trim() || "",
        brand_level: formData.brand_level || "entry",
        price: parseFloat(formData.price.toString()),
        original_price: formData.original_price ? parseFloat(formData.original_price.toString()) : null,
        stock_quantity: parseInt(formData.stock_quantity.toString()) || 0,
        sku: generatedSku,
        category: mainCategory,
        main_category: mainCategory,
        subcategory: subCategory || null,
        sub_subcategory: subSubCategory || null,
        tags: formData.tags || [],
        specifications: formData.specifications || {},
        is_featured: Boolean(formData.is_featured),
        is_active: Boolean(formData.is_active),
        main_image: validMainImage,
        images: orderedImages,
        commission_percentage: commissionInfo?.rate ? parseFloat(commissionInfo.rate.toString()) : (formData.commission_percentage ? parseFloat(formData.commission_percentage.toString()) : CommissionService.getCategoryCommissionRate(mainCategory, subCategory)),
        vendor_id: user.id,
        status: 'pending',
        return_eligible: Boolean(formData.return_eligible),
        return_policy_guidelines: formData.return_policy_guidelines?.trim() || null,
        return_policy_reason: formData.return_policy_reason?.trim() || null,
        weight_kg: formData.weight_kg ? parseFloat(formData.weight_kg.toString()) : null,
        length_cm: formData.length_cm ? parseFloat(formData.length_cm.toString()) : null,
        width_cm: formData.width_cm ? parseFloat(formData.width_cm.toString()) : null,
        height_cm: formData.height_cm ? parseFloat(formData.height_cm.toString()) : null,
        has_warranty: Boolean(formData.has_warranty),
        warranty_period: formData.warranty_period ? parseInt(formData.warranty_period.toString()) : null,
        warranty_unit: formData.warranty_unit || null,
        delivery_methods: formData.delivery_methods || [],
        materials: formData.materials || [],
        ...(mainCategory === 'Electronics' ? {
          ram: extraFields['RAM'] || null,
          storage: extraFields['Storage'] || null,
          processor: extraFields['Processor'] || null,
          display_size: extraFields['Display Size'] || null,
          display_resolution: formData.display_resolution || null,
          display_size_inch: formData.display_size_inch || null,
          hdd_size: formData.hdd_size || null,
          memory_capacity_gb: formData.memory_capacity_gb || null,
          modem_type: formData.modem_type || null,
          mount_type: formData.mount_type || null,
          plug_type: formData.plug_type || null,
          system_memory: formData.system_memory || null,
          voltage: formData.voltage || null,
          battery_capacity_mah: formData.battery_capacity_mah || null,
          connection_gender: formData.connection_gender || null,
          cpu_manufacturer: formData.cpu_manufacturer || null,
          graphics_memory_gb: formData.graphics_memory_gb || null,
          memory_technology: formData.memory_technology || null,
          panel_type: formData.panel_type || null,
          processor_type: formData.processor_type || null,
          storage_capacity_gb: formData.storage_capacity_gb || null,
        } : {})
      };

      let productId: string;

      if (editingProduct) {
        const updates = { 
          ...productData,
          status: editingProduct.status === 'rejected' ? 'pending' : editingProduct.status,
          rejection_reason: editingProduct.status === 'rejected' ? null : editingProduct.rejection_reason
        };
        const result = await ProductService.updateProduct(editingProduct.id, updates, user.id);
        if (result.error) throw new Error(result.error.message);
        productId = editingProduct.id;
        toast({
          title: "Product Updated",
          description: "Your product was updated successfully"
        });
      } else {
        const result = await ProductService.createProduct(productData);
        if (result.error) throw new Error(result.error.message);
        productId = result.data[0]?.id;
        
        triggerConfetti({
          duration: 3500,
          particleCount: 100,
          colors: ['#4B5563', '#9CA3AF', '#D1D5DB', '#F3F4F6', '#111827']
        });

        toast({
          title: "Product Created",
          description: "Your product has been submitted for review"
        });
      }

      if (mainCategory !== 'Electronics' && productId) {
        await ProductService.updateProductAttributes(productId, productAttributes);
      }

      if (orderedImages.length > 0 && productId) {
        const syncImages = orderedImages.map((url, index) => ({
          image_url: url,
          image_description: `Image ${index + 1}`,
          display_order: index,
          is_main_image: index === 0 || url === validMainImage
        }));
        await ProductService.updateProductImages(productId, syncImages);
      }

      setProducts(prev => prev.map(p => {
        if (p.id === productId) {
          return {
            ...p,
            ...productData,
            main_image: validMainImage,
            images: orderedImages,
            product_images: orderedImages.map((url, idx) => ({
              id: `sync-${idx}`,
              product_id: productId,
              image_url: url,
              is_main_image: idx === 0 || url === validMainImage,
              display_order: idx,
              image_description: `Image ${idx + 1}`
            }))
          };
        }
        return p;
      }));

      setShowAddDialog(false);
      setEditingProduct(null);
      resetForm();
      fetchProducts();
      fetchProducts();

      if (isFullPage) {
        navigate('/vendor-dashboard?section=products');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to save product",
        variant: "destructive"
      });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredProducts = products.filter(product => {
    const matchesSearch = product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         product.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         product.brand?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === "All" || product.category === selectedCategory;
    const matchesStatus = statusFilter === 'All' || product.status === statusFilter;
    return matchesSearch && matchesCategory && matchesStatus;
  });

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency: 'KES',
      currencyDisplay: 'symbol',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(price).replace('KSh', 'Ksh');
  };

  const renderProductForm = () => (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* 1. Basic Information */}
      <div className="space-y-4">
        <div>
          <h3 className="text-base font-semibold text-gray-900">Basic Information</h3>
          <p className="text-xs text-gray-500">Provide the primary name, brand, and details for your item</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="name" className="text-sm font-medium">Product Name *</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
              placeholder="e.g. Wireless Noise-Cancelling Headphones"
              required
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="brand" className="text-sm font-medium">Brand Name</Label>
            <Input
              id="brand"
              value={formData.brand}
              onChange={(e) => setFormData(prev => ({ ...prev, brand: e.target.value }))}
              placeholder="e.g. Sony, Generic, In-House"
              className="mt-1"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="brand_level" className="text-sm font-medium">Brand Tier</Label>
            <Select 
              value={formData.brand_level || "entry"} 
              onValueChange={(value: "entry" | "medium" | "high") => setFormData(prev => ({ ...prev, brand_level: value }))}
            >
              <SelectTrigger className="mt-1">
                <SelectValue placeholder="Select tier" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="entry">Budget / Entry Level</SelectItem>
                <SelectItem value="medium">Mid-Range Quality</SelectItem>
                <SelectItem value="high">Premium / High-End</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div>
          <Label htmlFor="description" className="text-sm font-medium">Product Description</Label>
          <Textarea
            id="description"
            value={formData.description}
            onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
            placeholder="Describe key features, specs, materials, and condition..."
            rows={4}
            className="mt-1"
          />
        </div>
      </div>

      <div className="border-t border-gray-200" />

      {/* 2. Category & Specifications */}
      <div className="space-y-4">
        <div>
          <h3 className="text-base font-semibold text-gray-900">Category & Specifications</h3>
          <p className="text-xs text-gray-500">Categorize your product accurately to ensure customers find it</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <Label className="text-sm font-medium">Main Category *</Label>
            <Select 
              value={mainCategory} 
              onValueChange={(value) => {
                setMainCategory(value);
                setSubCategory("");
                setSubSubCategory("");
                setFormData(prev => ({ ...prev, category: value }));
              }}
            >
              <SelectTrigger className="mt-1">
                <SelectValue placeholder="Select Category" />
              </SelectTrigger>
              <SelectContent>
                {CATEGORY_TREE.map(cat => (
                  <SelectItem key={cat.name} value={cat.name}>{cat.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {mainCategory && getSubcategories(mainCategory).length > 0 && (
            <div>
              <Label className="text-sm font-medium">Subcategory</Label>
              <Select 
                value={subCategory} 
                onValueChange={(value) => {
                  setSubCategory(value);
                  setSubSubCategory("");
                  setFormData(prev => ({ ...prev, subcategory: value }));
                }}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select Subcategory" />
                </SelectTrigger>
                <SelectContent>
                  {getSubcategories(mainCategory).map(sub => (
                    <SelectItem key={sub.name} value={sub.name}>{sub.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {mainCategory && subCategory && getSubSubcategories(mainCategory, subCategory).length > 0 && (
            <div>
              <Label className="text-sm font-medium">Sub-Subcategory</Label>
              <Select 
                value={subSubCategory} 
                onValueChange={(value) => setSubSubCategory(value)}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select Sub-Subcategory" />
                </SelectTrigger>
                <SelectContent>
                  {getSubSubcategories(mainCategory, subCategory).map(subsub => (
                    <SelectItem key={subsub.name} value={subsub.name}>{subsub.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {/* Electronics Specifications */}
        {mainCategory === 'Electronics' && (
          <div className="space-y-4 pt-2 border-t border-gray-100">
            <Label className="text-sm font-semibold text-gray-800">Electronics Specifications</Label>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {getExtraFields(mainCategory).map(field => (
                <div key={field}>
                  <Label className="text-xs text-gray-600">{field}</Label>
                  <Input
                    type="text"
                    value={extraFields[field] || ''}
                    onChange={e => setExtraFields(prev => ({ ...prev, [field]: e.target.value }))}
                    placeholder={`e.g. ${field}`}
                    className="mt-1"
                  />
                </div>
              ))}
              
              <div>
                <Label htmlFor="display_resolution" className="text-xs text-gray-600">Display Resolution</Label>
                <Input
                  id="display_resolution"
                  value={formData.display_resolution || ""}
                  onChange={e => setFormData(prev => ({ ...prev, display_resolution: e.target.value }))}
                  placeholder="e.g. 1080p, 4K"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="display_size_inch" className="text-xs text-gray-600">Display Size (inches)</Label>
                <Input
                  id="display_size_inch"
                  type="number"
                  step="0.1"
                  value={formData.display_size_inch || ""}
                  onChange={e => setFormData(prev => ({ ...prev, display_size_inch: parseFloat(e.target.value) || undefined }))}
                  placeholder="e.g. 6.5, 55"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="battery_capacity_mah" className="text-xs text-gray-600">Battery (mAh)</Label>
                <Input
                  id="battery_capacity_mah"
                  type="number"
                  value={formData.battery_capacity_mah || ""}
                  onChange={e => setFormData(prev => ({ ...prev, battery_capacity_mah: parseInt(e.target.value) || undefined }))}
                  placeholder="e.g. 5000"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="plug_type" className="text-xs text-gray-600">Port / Plug Type</Label>
                <Select 
                  value={formData.plug_type || ""} 
                  onValueChange={(value) => setFormData(prev => ({ ...prev, plug_type: value }))}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Type-C">Type-C</SelectItem>
                    <SelectItem value="USB-A">USB-A</SelectItem>
                    <SelectItem value="Lightning">Lightning</SelectItem>
                    <SelectItem value="Micro-USB">Micro-USB</SelectItem>
                    <SelectItem value="Three-Pin UK">Three-Pin UK</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="voltage" className="text-xs text-gray-600">Operating Voltage</Label>
                <Input
                  id="voltage"
                  value={formData.voltage || ""}
                  onChange={e => setFormData(prev => ({ ...prev, voltage: e.target.value }))}
                  placeholder="e.g. 220V - 240V"
                  className="mt-1"
                />
              </div>
            </div>
          </div>
        )}

        {/* Product Attributes (Size, Color, Style, Material, Gender, etc.) */}
        {mainCategory && mainCategory !== 'Electronics' && (
          <div className="pt-2 border-t border-gray-100">
            <ProductAttributes
              category={mainCategory}
              subcategory={subCategory}
              attributes={productAttributes as any}
              onAttributesChange={setProductAttributes}
            />
          </div>
        )}

        {/* Home & Lifestyle Materials */}
        {(mainCategory === 'Home & Garden' || mainCategory === 'Furniture') && (
          <div className="space-y-2 pt-2 border-t border-gray-100">
            <Label className="text-sm font-semibold text-gray-800">Materials Used</Label>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
              {['Wood', 'Metal', 'Steel', 'Plastic', 'Glass', 'Fabric', 'Leather', 'Ceramic', 'Stone', 'Other'].map(material => (
                <label key={material} className="flex items-center space-x-2 text-sm text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    id={`material-${material}`}
                    checked={formData.materials?.includes(material) || false}
                    onChange={(e) => {
                      const materials = formData.materials || [];
                      if (e.target.checked) {
                        setFormData(prev => ({ ...prev, materials: [...materials, material] }));
                      } else {
                        setFormData(prev => ({ ...prev, materials: materials.filter(m => m !== material) }));
                      }
                    }}
                    className="rounded border-gray-300"
                  />
                  <span>{material}</span>
                </label>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-gray-200" />

      {/* 3. Media & Images */}
      <div className="space-y-4">
        <div>
          <h3 className="text-base font-semibold text-gray-900">Product Images & Tags</h3>
          <p className="text-xs text-gray-500">Upload at least 3 clear images. The first image is the primary display image.</p>
        </div>

        <ImageUpload
          onImageUpload={handleImageUpload}
          onImageRemove={handleImageRemove}
          onSetMainImage={handleSetMainImage}
          onReorderImages={handleReorderImages}
          existingImages={formData.images || []}
          mainImage={formData.main_image}
          multiple={true}
          maxImages={5}
        />
        {formData.images && formData.images.length > 0 && formData.images.length < 3 && (
          <p className="text-xs text-red-600">
            Please upload at least {3 - formData.images.length} more image(s) to reach the minimum of 3.
          </p>
        )}

        <div className="pt-2">
          <Label className="text-sm font-medium">Search Tags</Label>
          <div className="flex gap-2 mt-1 mb-2">
            <Input
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              placeholder="e.g. wireless, bluetooth, rechargeable"
              onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
            />
            <Button type="button" onClick={addTag} variant="outline" className="shrink-0">
              Add Tag
            </Button>
          </div>
          {formData.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {formData.tags.map((tag, index) => (
                <Badge 
                  key={index} 
                  variant="outline" 
                  className="bg-gray-50 border-gray-300 text-gray-800 cursor-pointer hover:bg-gray-100"
                  onClick={() => removeTag(tag)}
                >
                  {tag} ×
                </Badge>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-gray-200" />

      {/* 4. Pricing & Payout */}
      <div className="space-y-4">
        <div>
          <h3 className="text-base font-semibold text-gray-900">Pricing & Payout</h3>
          <p className="text-xs text-gray-500">Set the selling price and view your calculated earnings</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="price" className="text-sm font-medium">Selling Price (Ksh) *</Label>
            <div className="relative mt-1">
              <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 font-medium text-sm">Ksh</span>
              <Input
                id="price"
                type="number"
                min={0}
                value={formData.price || ""}
                onChange={e => setFormData(prev => ({ ...prev, price: parseFloat(e.target.value) || 0 }))}
                required
                placeholder="e.g. 2500"
                className="pl-12"
              />
            </div>
            {!mainCategory ? (
              <p className="text-xs text-amber-700 mt-1.5 font-medium">
                Select category above to view commission and payout amount.
              </p>
            ) : formData.price > 0 && commissionInfo ? (
              <p className="text-xs text-gray-700 mt-1.5">
                Amount you will receive: <span className="font-semibold text-gray-900">Ksh {formatMoneyValue(commissionInfo.vendor_earnings)}</span> (after {commissionInfo.rate}% commission)
              </p>
            ) : null}
          </div>
          <div>
            <Label htmlFor="original_price" className="text-sm font-medium">Original / Strikethrough Price (Ksh)</Label>
            <div className="relative mt-1">
              <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 font-medium text-sm">Ksh</span>
              <Input
                id="original_price"
                type="number"
                min={0}
                value={formData.original_price ?? ''}
                onChange={e => setFormData(prev => ({ ...prev, original_price: e.target.value ? parseFloat(e.target.value) : undefined }))}
                placeholder="e.g. 3000 (optional)"
                className="pl-12"
              />
            </div>
          </div>
        </div>

        {/* Clean Plain Earnings Breakdown Box */}
        {mainCategory && formData.price > 0 && commissionInfo ? (
          <div className="border border-gray-200 bg-gray-50 rounded-lg p-4 space-y-2">
            <div className="text-sm font-medium text-gray-900">Earnings Breakdown</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm pt-1">
              <div className="bg-white border border-gray-200 rounded p-2.5">
                <span className="text-xs text-gray-500 block">Product Price</span>
                <span className="font-semibold text-gray-900">Ksh {formData.price.toLocaleString()}</span>
              </div>
              <div className="bg-white border border-gray-200 rounded p-2.5">
                <span className="text-xs text-gray-500 block">Platform Commission ({commissionInfo.rate}%)</span>
                <span className="font-semibold text-gray-900">Ksh {formatMoneyValue(commissionInfo.myplug_commission)}</span>
              </div>
              <div className="bg-white border border-gray-200 rounded p-2.5">
                <span className="text-xs text-gray-500 block">Your Payout</span>
                <span className="font-semibold text-gray-900">Ksh {formatMoneyValue(commissionInfo.vendor_earnings)}</span>
              </div>
            </div>
          </div>
        ) : !mainCategory ? (
          <div className="border border-dashed border-gray-200 rounded-lg p-3 text-xs text-gray-500 bg-gray-50">
            Please select a main category above to view commission rates and your payout.
          </div>
        ) : null}
      </div>

      <div className="border-t border-gray-200" />

      {/* 5. Inventory & Shipping Specs */}
      <div className="space-y-4">
        <div>
          <h3 className="text-base font-semibold text-gray-900">Inventory & Package Dimensions</h3>
          <p className="text-xs text-gray-500">Specify stock availability and parcel physical measurements</p>
        </div>

        <div>
          <Label htmlFor="stock_quantity" className="text-sm font-medium">Stock Quantity *</Label>
          <Input
            id="stock_quantity"
            type="number"
            min={0}
            value={formData.stock_quantity || ""}
            onChange={e => setFormData(prev => ({ ...prev, stock_quantity: parseInt(e.target.value) || 0 }))}
            required
            placeholder="e.g. 20"
            className="mt-1"
          />
        </div>

        <div>
          <Label className="text-sm font-medium block mb-1">Package Dimensions & Weight</Label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <Label htmlFor="length_cm" className="text-xs text-gray-500">Length (cm)</Label>
              <Input
                id="length_cm"
                type="number"
                step="0.1"
                min={0}
                value={formData.length_cm || ""}
                onChange={e => setFormData(prev => ({ ...prev, length_cm: parseFloat(e.target.value) || undefined }))}
                placeholder="L"
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="width_cm" className="text-xs text-gray-500">Width (cm)</Label>
              <Input
                id="width_cm"
                type="number"
                step="0.1"
                min={0}
                value={formData.width_cm || ""}
                onChange={e => setFormData(prev => ({ ...prev, width_cm: parseFloat(e.target.value) || undefined }))}
                placeholder="W"
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="height_cm" className="text-xs text-gray-500">Height (cm)</Label>
              <Input
                id="height_cm"
                type="number"
                step="0.1"
                min={0}
                value={formData.height_cm || ""}
                onChange={e => setFormData(prev => ({ ...prev, height_cm: parseFloat(e.target.value) || undefined }))}
                placeholder="H"
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="weight_kg" className="text-xs text-gray-500">Weight (kg)</Label>
              <Input
                id="weight_kg"
                type="number"
                step="0.01"
                min={0}
                value={formData.weight_kg || ""}
                onChange={e => setFormData(prev => ({ ...prev, weight_kg: parseFloat(e.target.value) || undefined }))}
                placeholder="kg"
                className="mt-1"
              />
            </div>
          </div>
        </div>

        <div>
          <Label className="text-sm font-medium block mb-1">Preferred Delivery Method</Label>
          <Select
            value={formData.delivery_methods?.[0] || ''}
            onValueChange={value => {
              setFormData(prev => ({
                ...prev,
                delivery_methods: value ? [value] : []
              }));
            }}
          >
            <SelectTrigger className="mt-1">
              <SelectValue placeholder="Select delivery method" />
            </SelectTrigger>
            <SelectContent>
              {[
                { value: 'motorcycle', label: 'Motorcycle (Boda Boda) - Parcels, Food, Electronics, Fashion' },
                { value: 'bicycle', label: 'Bicycle Delivery - Small documents & lightweight items' },
                { value: 'car', label: 'Private Car / Taxi - Fragile or medium items' },
                { value: 'pickup', label: 'Pickup Truck - Bulky products & home furniture' },
                { value: 'truck', label: 'Commercial Truck - Heavy hardware & appliances' },
                { value: 'matatu', label: 'Matatu / Bus Parcel - Inter-county deliveries' }
              ].map(method => (
                <SelectItem key={method.value} value={method.value}>
                  {method.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="border-t border-gray-200" />

      {/* 6. Warranty & Return Policy */}
      <div className="space-y-4">
        <div>
          <h3 className="text-base font-semibold text-gray-900">Warranty & Returns</h3>
          <p className="text-xs text-gray-500">Define warranty cover and return eligibility for your buyers</p>
        </div>

        {/* Warranty */}
        <div className="space-y-3">
          <label className="flex items-center space-x-2 text-sm text-gray-800 cursor-pointer">
            <input
              type="checkbox"
              id="has_warranty"
              checked={formData.has_warranty || false}
              onChange={e => setFormData(prev => ({ ...prev, has_warranty: e.target.checked }))}
              className="rounded border-gray-300 w-4 h-4"
            />
            <span className="font-medium">This product includes a warranty</span>
          </label>
          
          {formData.has_warranty && (
            <div className="grid grid-cols-2 gap-3 pl-6">
              <div>
                <Label htmlFor="warranty_period" className="text-xs text-gray-500">Duration Number</Label>
                <Input
                  id="warranty_period"
                  type="number"
                  min={1}
                  value={formData.warranty_period || ""}
                  onChange={e => setFormData(prev => ({ ...prev, warranty_period: parseInt(e.target.value) || undefined }))}
                  placeholder="e.g. 6, 12"
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="warranty_unit" className="text-xs text-gray-500">Unit</Label>
                <Select 
                  value={formData.warranty_unit || "months"} 
                  onValueChange={(value: 'months' | 'years') => setFormData(prev => ({ ...prev, warranty_unit: value }))}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select unit" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="months">Months</SelectItem>
                    <SelectItem value="years">Years</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
        </div>

        {/* Return Policy */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between border border-gray-200 rounded-lg p-3 bg-white">
            <div>
              <Label htmlFor="return_eligible" className="text-sm font-medium cursor-pointer">Return Eligible</Label>
              <p className="text-xs text-gray-500">Allow customers to request returns within the standard policy window</p>
            </div>
            <Switch
              id="return_eligible"
              checked={formData.return_eligible ?? true}
              onCheckedChange={(checked) => setFormData(prev => ({ ...prev, return_eligible: checked }))}
            />
          </div>

          {formData.return_eligible ? (
            <div>
              <Label htmlFor="return_policy_guidelines" className="text-xs text-gray-600">Return Guidelines</Label>
              <Textarea
                id="return_policy_guidelines"
                value={formData.return_policy_guidelines || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, return_policy_guidelines: e.target.value }))}
                placeholder="e.g. Must be undamaged in original packaging with all tags attached."
                rows={2}
                className="mt-1"
              />
            </div>
          ) : (
            <div>
              <Label htmlFor="return_policy_reason" className="text-xs text-gray-600">Reason for No Returns</Label>
              <Textarea
                id="return_policy_reason"
                value={formData.return_policy_reason || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, return_policy_reason: e.target.value }))}
                placeholder="e.g. Personal hygiene item, perishable grocery, or custom-made item."
                rows={2}
                className="mt-1"
              />
            </div>
          )}
        </div>
      </div>

      {/* Form Action Buttons */}
      <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
        <Button 
          type="button" 
          variant="outline" 
          disabled={submitting}
          onClick={() => {
            if (isFullPage) {
              navigate('/vendor-dashboard?section=products');
            } else {
              setShowAddDialog(false);
              setEditingProduct(null);
              resetForm();
            }
          }}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={submitting} className="bg-gray-900 hover:bg-black text-white px-6">
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            editingProduct ? "Update Product" : "Create Product"
          )}
        </Button>
      </div>
    </form>
  );

  return (
    <div className="min-h-screen bg-white p-3 sm:p-6">
      <div className="max-w-4xl mx-auto">
        {/* Full Page Add/Edit Product Mode */}
        {isFullPage ? (
          <div className="border border-gray-200 rounded-lg bg-white p-4 sm:p-8 shadow-sm">
            <div className="mb-6">
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
                {editingProduct ? "Edit Product" : "Add New Product"}
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                Fill in the details below to publish your product to the marketplace.
              </p>
            </div>
            {renderProductForm()}
          </div>
        ) : (
          /* Products List View */
          <div>
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center mb-6 gap-3">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Product Management</h1>
                <p className="text-gray-500 text-sm">Manage your inventory and product listings</p>
              </div>
              <Button 
                onClick={() => {
                  setEditingProduct(null);
                  resetForm();
                  setShowAddDialog(true);
                }} 
                className="bg-gray-900 hover:bg-black text-white"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Product
              </Button>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-col sm:flex-row gap-3 mb-6">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  placeholder="Search products by name or brand..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger className="w-full sm:w-48">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Categories</SelectItem>
                  {CATEGORY_TREE.map(category => (
                    <SelectItem key={category.name} value={category.name}>{category.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-40">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Status</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Products Grid */}
            {loading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="w-6 h-6 animate-spin text-gray-500" />
                <span className="ml-2 text-sm text-gray-500">Loading products...</span>
              </div>
            ) : filteredProducts.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredProducts.map((product) => (
                  <Card key={product.id} className="border border-gray-200 bg-white overflow-hidden shadow-none hover:border-gray-300 transition-colors">
                    <div className="relative aspect-video bg-gray-100">
                      <ProductImageFallback
                        product={product}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-2 right-2 flex gap-1">
                        <Button
                          size="icon"
                          variant="secondary"
                          className="w-7 h-7 bg-white/90 hover:bg-white text-gray-700"
                          onClick={() => handleEdit(product)}
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="secondary"
                          className="w-7 h-7 bg-white/90 hover:bg-white text-red-600"
                          onClick={() => handleDelete(product.id)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                      <div className="absolute bottom-2 left-2">
                        <Badge 
                          variant="outline"
                          className={`text-xs capitalize font-medium ${
                            product.status === 'approved' 
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
                              : product.status === 'rejected'
                              ? 'bg-rose-50 text-rose-800 border-rose-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {product.status || 'pending'}
                        </Badge>
                      </div>
                    </div>
                    <CardContent className="p-3.5 space-y-1.5">
                      <h4 className="font-medium text-gray-900 line-clamp-1 text-sm">{product.name}</h4>
                      <p className="text-xs text-gray-500">{product.category || 'Uncategorized'}</p>
                      <div className="flex items-center justify-between pt-1">
                        <span className="font-semibold text-sm text-gray-900">{formatPrice(product.price)}</span>
                        <span className="text-xs text-gray-500">Stock: {product.stock_quantity || 0}</span>
                      </div>
                      {product.banned && product.banned_reason && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="p-0 h-auto text-xs text-red-600 hover:text-red-700 hover:bg-transparent"
                          onClick={() => {
                            setBanReasonText(product.banned_reason || "");
                            setBanReasonDialogOpen(true);
                          }}
                        >
                          <AlertCircle className="w-3.5 h-3.5 mr-1" />
                          View ban reason
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-16 border border-dashed border-gray-200 rounded-lg">
                <Package className="w-10 h-10 text-gray-400 mx-auto mb-3" />
                <h3 className="text-base font-medium text-gray-900 mb-1">No products found</h3>
                <p className="text-gray-500 text-sm mb-4">
                  {searchQuery || selectedCategory !== "All" || statusFilter !== "All"
                    ? "Try adjusting your search or filter criteria."
                    : "You have not listed any products yet."
                  }
                </p>
                <Button 
                  onClick={() => {
                    setEditingProduct(null);
                    resetForm();
                    setShowAddDialog(true);
                  }}
                  className="bg-gray-900 hover:bg-black text-white"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Your First Product
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Modal Dialog for Add/Edit (when invoked from products list) */}
        {!isFullPage && (
          <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-white p-6">
              <DialogHeader className="mb-4">
                <DialogTitle className="text-xl font-bold text-gray-900">
                  {editingProduct ? "Edit Product" : "Add New Product"}
                </DialogTitle>
                <DialogDescription className="text-xs text-gray-500">
                  Fill in all required fields below to publish or update your listing.
                </DialogDescription>
              </DialogHeader>
              {renderProductForm()}
            </DialogContent>
          </Dialog>
        )}

        {/* Ban Reason Dialog */}
        <Dialog open={banReasonDialogOpen} onOpenChange={setBanReasonDialogOpen}>
          <DialogContent className="bg-white">
            <DialogHeader>
              <DialogTitle className="text-gray-900">Ban Reason</DialogTitle>
              <DialogDescription className="sr-only">
                Details regarding why this product was disabled.
              </DialogDescription>
            </DialogHeader>
            <div className="py-2 text-sm text-red-700 whitespace-pre-line">
              {banReasonText}
            </div>
            <div className="flex justify-end pt-2">
              <Button variant="outline" onClick={() => setBanReasonDialogOpen(false)}>Close</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};

export default VendorProductManagement;
