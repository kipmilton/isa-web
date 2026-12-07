// @ts-nocheck
import { customerProductPrice } from "@/lib/productPricing";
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
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  Info,
  ShieldCheck,
  Truck,
  RotateCcw,
  Tag,
  DollarSign
} from "lucide-react";
import { Product, ProductAttribute, ProductImage } from "@/types/product";
import { ProductService } from "@/services/productService";
import { getFriendlyErrorMessage } from "@/lib/friendlyErrors";
import { CommissionService, CommissionInfo } from "@/services/commissionService";
import { useToast } from "@/hooks/use-toast";
import { useConfetti } from "@/contexts/ConfettiContext";
import { useNavigate } from "react-router-dom";
import { formatUserFriendlyError } from "@/utils/formatUserFriendlyError";
import ImageUpload from "./ImageUpload";
import ProductAttributes from "./ProductAttributes";
import ProductImageFallback from "@/components/ProductImageFallback";
import { normalizeAppAssetUrl } from "@/lib/appConfig";
import { VendorPlanService } from "@/services/vendorPlanService";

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
  sub_subcategory?: string;
  condition?: "brand_new" | "refurbished" | "";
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
        name: "Haircare", 
        sub: [
          { name: "Shampoo & Conditioner" }, { name: "Styling" }, { name: "Hair Treatments" }
        ] 
      },
      { 
        name: "Makeup", 
        sub: [
          { name: "Face" }, { name: "Eyes" }, { name: "Lips" }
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


// Keep the full taxonomy for existing products; offer only these categories to vendors.
const homeCategory = CATEGORY_TREE.find(category => category.name === "Home & Garden");
if (!CATEGORY_TREE.some(category => category.name === "Home & Living")) {
  CATEGORY_TREE.push({ name: "Home & Living", sub: homeCategory?.sub || [] });
}
if (!CATEGORY_TREE.some(category => category.name === "Baby & Kids")) {
  CATEGORY_TREE.push({ name: "Baby & Kids", sub: [
    { name: "Baby Clothing" }, { name: "Kids Clothing" }, { name: "Diapers & Wipes" },
    { name: "Baby Care" }, { name: "Baby Gear" }, { name: "Toys" }
  ] });
}

if (!CATEGORY_TREE.some(category => category.name === "Books")) {
  CATEGORY_TREE.push({ name: "Books", sub: [{ name: "Fiction" }, { name: "Non-fiction" }, { name: "Children's Books" }, { name: "Educational" }] });
}
if (!CATEGORY_TREE.some(category => category.name === "Books & Media")) {
  CATEGORY_TREE.push({ name: "Books & Media", sub: [{ name: "Books" }, { name: "Magazines" }, { name: "Music & Movies" }] });
}
const CUSTOM_CATEGORY = "__custom_category__";
export const VENDOR_CATEGORY_TREE = [...CATEGORY_TREE];

const INITIAL_FORM_STATE: ProductFormData = {
  name: "",
  description: "",
  price: 0,
  original_price: undefined,
  category: "",
  subcategory: "",
  sub_subcategory: "",
  condition: "",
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

const FORM_STEPS = [
  { id: 0, label: "Basics", sub: "Name & description" },
  { id: 1, label: "Category", sub: "Tags & placement" },
  { id: 2, label: "Images", sub: "Photos" },
  { id: 3, label: "Pricing", sub: "Price & stock" },
  { id: 4, label: "Shipping", sub: "Delivery & returns" },
  { id: 5, label: "Review", sub: "Publish" },
];

const VendorProductManagement = ({ user, isFullPage = false }: VendorProductManagementProps) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [statusFilter, setStatusFilter] = useState('All');
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [currentStep, setCurrentStep] = useState<number>(0);
  
  const { toast } = useToast();
  const { triggerConfetti } = useConfetti();
  const navigate = useNavigate();

  const [formData, setFormData] = useState<ProductFormData>(INITIAL_FORM_STATE);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [priceIncludesVat, setPriceIncludesVat] = useState(true);
  const sellingPrice = customerProductPrice(Math.max(0, Number(formData.price) || 0), priceIncludesVat);
  const [productAttributes, setProductAttributes] = useState<Omit<ProductAttribute, 'id' | 'product_id' | 'created_at' | 'updated_at'>[]>([]);
  const [productImages, setProductImages] = useState<Omit<ProductImage, 'id' | 'product_id' | 'created_at' | 'updated_at'>[]>([]);
  const [tagInput, setTagInput] = useState("");

  const [mainCategory, setMainCategory] = useState<string>("");
  const [customMainCategory, setCustomMainCategory] = useState("");
  const [subCategory, setSubCategory] = useState<string>("");
  const [subSubCategory, setSubSubCategory] = useState<string>("");
  const categoryName = mainCategory === CUSTOM_CATEGORY ? customMainCategory.trim() : mainCategory;
  const [extraFields, setExtraFields] = useState<{ [key: string]: string }>({});

  const [commissionInfo, setCommissionInfo] = useState<CommissionInfo | null>(null);
  const [banReasonDialogOpen, setBanReasonDialogOpen] = useState(false);
  const [banReasonText, setBanReasonText] = useState("");

  const formatPrice = (price: number) => {
    return `KSh ${price.toLocaleString()}`;
  };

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
      if (categoryName && sellingPrice > 0) {
        const categoryPath = CommissionService.buildCategoryPath(categoryName, subCategory, subSubCategory);
        const commission = await CommissionService.getCommissionInfo(user.id, categoryPath, sellingPrice);
        setCommissionInfo(commission);
      } else {
        setCommissionInfo(null);
      }
    };
    calculateCommission();
  }, [categoryName, subCategory, subSubCategory, sellingPrice, user.id]);

  const resetForm = () => {
    setPriceIncludesVat(true);
    setFormData(INITIAL_FORM_STATE);
    setTagInput("");
    setMainCategory("");
    setCustomMainCategory("");
    setSubCategory("");
    setSubSubCategory("");
    setExtraFields({});
    setProductAttributes([]);
    setProductImages([]);
    setCommissionInfo(null);
    setCurrentStep(0);
  };

  const handleEdit = (product: Product) => {
    setPriceIncludesVat(true);
    setEditingProduct(product);
    setCurrentStep(0);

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
      sub_subcategory: product.sub_subcategory || "",
      condition: product.category === 'Electronics' ? ((product.condition as any) || 'brand_new') : "",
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

    const existingCategory = product.category || "";
    const isKnownCategory = VENDOR_CATEGORY_TREE.some(category => category.name === existingCategory);
    setMainCategory(isKnownCategory ? existingCategory : CUSTOM_CATEGORY);
    setCustomMainCategory(isKnownCategory ? "" : existingCategory);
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
        throw result.error;
      }
      toast({
        title: "Product Deleted",
        description: "The product has been removed from your store."
      });
      fetchProducts();
    } catch (error) {
      toast({
        title: "Cannot Delete Product",
        description: getFriendlyErrorMessage(
          error,
          "We couldn't delete this product right now. Please try again.",
          "delete_product"
        ),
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

  // Step validation
  const validateStep = (stepIndex: number): boolean => {
    const errors: Record<string, string> = {};

    if (stepIndex === 0) {
      if (!formData.name.trim()) {
        errors.name = "Kindly enter a product name to continue.";
      }
    } else if (stepIndex === 1) {
      if (!categoryName) {
        errors.category = "Kindly select a main category to continue.";
      }
      if (mainCategory === 'Electronics' && !formData.condition) {
        errors.condition = "Kindly specify whether this product is Brand New or Refurbished.";
      }
    } else if (stepIndex === 2) {
      if (!formData.images || formData.images.length < 1) {
        errors.images = "Kindly upload at least 1 image for your product to continue.";
      }
    } else if (stepIndex === 3) {
      if (!sellingPrice || sellingPrice <= 0) {
        errors.price = "Kindly enter a valid selling price greater than 0.";
      }
      if (formData.stock_quantity === undefined || formData.stock_quantity < 0) {
        errors.stock_quantity = "Kindly specify your stock quantity.";
      }
      if (!formData.length_cm || Number(formData.length_cm) <= 0) {
        errors.length_cm = "Kindly enter length (cm).";
      }
      if (!formData.width_cm || Number(formData.width_cm) <= 0) {
        errors.width_cm = "Kindly enter width (cm).";
      }
      if (!formData.height_cm || Number(formData.height_cm) <= 0) {
        errors.height_cm = "Kindly enter height (cm).";
      }
      if (!formData.weight_kg || Number(formData.weight_kg) <= 0) {
        errors.weight_kg = "Kindly enter weight (kg).";
      }
    }

    setFormErrors(errors);

    if (Object.keys(errors).length > 0) {
      const firstError = Object.values(errors)[0];
      toast({
        title: "Please Complete Required Fields",
        description: firstError,
        variant: "destructive"
      });
      return false;
    }

    return true;
  };

  const handleNextStep = () => {
    if (validateStep(currentStep)) {
      if (currentStep < FORM_STEPS.length - 1) {
        setCurrentStep(prev => prev + 1);
      }
    }
  };

  const handlePrevStep = () => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const handleStepClick = (stepIndex: number) => {
    // If skipping forward, validate current step
    if (stepIndex > currentStep) {
      for (let s = currentStep; s < stepIndex; s++) {
        if (!validateStep(s)) return;
      }
    }
    setCurrentStep(stepIndex);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate all core steps
    for (let s = 0; s < 4; s++) {
      if (!validateStep(s)) {
        setCurrentStep(s);
        return;
      }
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
        price: parseFloat(sellingPrice.toString()),
        original_price: formData.original_price ? parseFloat(formData.original_price.toString()) : null,
        stock_quantity: parseInt(formData.stock_quantity.toString()) || 0,
        sku: generatedSku,
        category: categoryName,
        main_category: categoryName,
        condition: mainCategory === 'Electronics' ? formData.condition : null,
        subcategory: subCategory || null,
        sub_subcategory: subSubCategory || null,
        tags: formData.tags || [],
        specifications: formData.specifications || {},
        is_featured: Boolean(formData.is_featured),
        is_active: Boolean(formData.is_active),
        main_image: validMainImage,
        images: orderedImages,
        commission_percentage: commissionInfo?.rate ? parseFloat(commissionInfo.rate.toString()) : (formData.commission_percentage ? parseFloat(formData.commission_percentage.toString()) : CommissionService.getCategoryCommissionRate(categoryName, subCategory)),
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
        // Enforce vendor product upload limit (free trial up to 100 products)
        try {
          const planInfo = await VendorPlanService.getVendorPlanLimit(user.id);
          if (planInfo.limit !== Infinity && (planInfo.currentCount || 0) >= planInfo.limit) {
            toast({
              title: "Product Limit Reached",
              description: `You have reached your limit of ${planInfo.limit} products. Please upgrade your plan to upload more.`,
              variant: "destructive"
            });
            setLoading(false);
            return;
          }
        } catch (planErr) {
          console.warn("Could not check plan limit:", planErr);
        }

        const result = await ProductService.createProduct(productData);
        if (result.error) throw new Error(result.error.message);
        productId = result.data[0]?.id;
        
        // Trigger celebration confetti on creation
        triggerConfetti();

        toast({
          title: "Product Created",
          description: "Your product has been submitted for approval"
        });
      }

      // Handle product attributes (variations)
      if (productAttributes.length > 0 && productId) {
        try {
          await ProductService.deleteProductAttributes(productId);
          const attributesToCreate = productAttributes.map(attr => ({
            ...attr,
            product_id: productId
          }));
          await ProductService.createProductAttributes(attributesToCreate);
        } catch (attrError) {
          console.error("Error saving product attributes:", attrError);
        }
      }

      // Handle product images in product_images table
      if (productId && orderedImages.length > 0) {
        try {
          await ProductService.deleteProductImages(productId);
          const imagesToCreate = orderedImages.map((imageUrl, idx) => ({
            product_id: productId,
            image_url: imageUrl,
            image_description: `Image ${idx + 1}`,
            display_order: idx,
            is_main_image: idx === 0
          }));
          await ProductService.createProductImages(imagesToCreate);
        } catch (imgError) {
          console.error("Error syncing product_images table:", imgError);
        }
      }

      if (isFullPage) {
        navigate('/vendor-dashboard?section=products');
      } else {
        setShowAddDialog(false);
        setEditingProduct(null);
        resetForm();
      }
      
      fetchProducts();
    } catch (error) {
      console.error("Error saving product:", error);
      toast({
        title: "Could Not Save Product",
        description: formatUserFriendlyError(error),
        variant: "destructive"
      });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredProducts = products.filter(product => {
    const matchesSearch = (product.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                         (product.brand || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === "All" || product.category === selectedCategory;
    const matchesStatus = statusFilter === 'All' || product.status === statusFilter;
    return matchesSearch && matchesCategory && matchesStatus;
  });

  const discountPercent = (formData.original_price && formData.original_price > sellingPrice && sellingPrice > 0)
    ? Math.round(((formData.original_price - sellingPrice) / formData.original_price) * 100)
    : 0;

  // Step-by-Step Modern UI Renderer
  const renderProductWizard = () => (
    <form onSubmit={handleSubmit} className="w-full">
      <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-6 lg:gap-8 items-start">
        
        {/* ================= LEFT RAIL: STEP TIMELINE ================= */}
        <nav className="sticky top-4 hidden md:flex flex-col select-none" aria-label="Form steps">
          {FORM_STEPS.map((step, idx) => {
            const isCurrent = currentStep === idx;
            const isDone = idx < currentStep;
            return (
              <div key={step.id} className="flex flex-col">
                <button
                  type="button"
                  onClick={() => handleStepClick(idx)}
                  className={`flex items-start gap-3 py-2 text-left transition-all duration-150 rounded-lg px-2 hover:bg-slate-100/70 dark:hover:bg-slate-800/50 ${
                    isCurrent ? "text-slate-900 dark:text-white font-semibold" : "text-slate-500 dark:text-slate-400"
                  }`}
                  aria-current={isCurrent}
                >
                  <span 
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0 mt-0.5 transition-all ${
                      isCurrent
                        ? "bg-orange-600 text-white shadow-sm ring-2 ring-orange-200 dark:ring-orange-950"
                        : isDone
                        ? "border-1.5 border-orange-600 text-orange-600 bg-orange-50/50 dark:bg-orange-950/30"
                        : "border border-slate-300 dark:border-slate-700 text-slate-400"
                    }`}
                  >
                    {isDone ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : idx + 1}
                  </span>
                  <div>
                    <span className="text-sm block leading-tight">{step.label}</span>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 block leading-tight mt-0.5 font-normal">
                      {step.sub}
                    </span>
                  </div>
                </button>
                {idx < FORM_STEPS.length - 1 && (
                  <div className="w-[1.5px] h-3.5 bg-slate-200 dark:bg-slate-700 ml-5 my-0.5" />
                )}
              </div>
            );
          })}
        </nav>

        {/* Mobile Horizontal Step Bar */}
        <div className="md:hidden flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-6 h-6 rounded-full bg-orange-600 text-white flex items-center justify-center text-xs font-bold shrink-0">
              {currentStep + 1}
            </span>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                Step {currentStep + 1} of {FORM_STEPS.length}: {FORM_STEPS[currentStep].label}
              </div>
              <div className="text-[10px] text-slate-500 truncate">
                {FORM_STEPS[currentStep].sub}
              </div>
            </div>
          </div>
          <div className="flex gap-1 shrink-0 ml-2">
            {FORM_STEPS.map((_, i) => (
              <span
                key={i}
                onClick={() => handleStepClick(i)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  i === currentStep ? "w-4 bg-orange-600" : i < currentStep ? "w-2 bg-orange-300" : "w-2 bg-slate-200 dark:bg-slate-700"
                }`}
              />
            ))}
          </div>
        </div>

        {/* ================= RIGHT CARD: ACTIVE STEP CONTENT ================= */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-7 shadow-xs">

          {/* STEP 0: BASICS */}
          {currentStep === 0 && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  Basic information
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Give buyers a clear, accurate title and comprehensive description.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="product_name" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Product name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="product_name"
                  value={formData.name}
                  onChange={(e) => {
                    setFormData(prev => ({ ...prev, name: e.target.value }));
                    if (formErrors.name) setFormErrors(prev => ({ ...prev, name: '' }));
                  }}
                  placeholder="e.g. Wireless Noise-Cancelling Headphones"
                  required
                  className={`bg-slate-50/50 dark:bg-slate-800/50 ${formErrors.name ? 'border-destructive ring-1 ring-destructive' : ''}`}
                />
                {formErrors.name && (
                  <p className="text-xs text-destructive font-medium mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> {formErrors.name}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="brand" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Brand name <span className="text-slate-400 font-normal">(optional)</span>
                  </Label>
                  <Input
                    id="brand"
                    value={formData.brand || ""}
                    onChange={(e) => setFormData(prev => ({ ...prev, brand: e.target.value }))}
                    placeholder="e.g. Sony, Generic, In-House"
                    className="bg-slate-50/50 dark:bg-slate-800/50"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Brand tier
                  </Label>
                  <Select 
                    value={formData.brand_level || "entry"} 
                    onValueChange={(val: any) => setFormData(prev => ({ ...prev, brand_level: val }))}
                  >
                    <SelectTrigger className="bg-slate-50/50 dark:bg-slate-800/50">
                      <SelectValue placeholder="Select tier" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="entry">Budget / Entry level</SelectItem>
                      <SelectItem value="medium">Mid-Range / Popular</SelectItem>
                      <SelectItem value="high">Premium / Luxury</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sku" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  SKU / Stock ID <span className="text-slate-400 font-normal">(optional - auto-generated if left blank)</span>
                </Label>
                <Input
                  id="sku"
                  value={formData.sku || ""}
                  onChange={(e) => setFormData(prev => ({ ...prev, sku: e.target.value }))}
                  placeholder="e.g. HDPH-SNY-001"
                  className="bg-slate-50/50 dark:bg-slate-800/50 font-mono text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="description" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Description
                </Label>
                <Textarea
                  id="description"
                  value={formData.description || ""}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Describe key features, specs, materials, and condition…"
                  rows={4}
                  className="bg-slate-50/50 dark:bg-slate-800/50"
                />
              </div>
            </div>
          )}

          {/* STEP 1: CATEGORY & SPECS */}
          {currentStep === 1 && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  Category &amp; Specifications
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Choose the category that fits best — extra specification fields appear automatically once you pick one.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Main category <span className="text-red-500">*</span>
                  </Label>
                  <Select 
                    value={mainCategory} 
                    onValueChange={(value) => {
                      setMainCategory(value);
                      setCustomMainCategory("");
                      setSubCategory("");
                      setSubSubCategory("");
                      setFormData(prev => ({ ...prev, category: value === CUSTOM_CATEGORY ? "" : value, subcategory: "", condition: value === 'Electronics' ? prev.condition : "" }));
                      if (value !== 'Electronics') {
                        setExtraFields({});
                      }
                    }}
                  >
                    <SelectTrigger className={`bg-slate-50/50 dark:bg-slate-800/50 ${formErrors.category ? 'border-destructive ring-1 ring-destructive' : ''}`}>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {VENDOR_CATEGORY_TREE.map(cat => (
                        <SelectItem key={cat.name} value={cat.name}>{cat.name}</SelectItem>
                      ))}
                      <SelectItem value={CUSTOM_CATEGORY}>Other / custom category</SelectItem>
                    </SelectContent>
                  </Select>
                  {formErrors.category && (
                    <p className="text-xs text-destructive font-medium mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" /> {formErrors.category}
                    </p>
                  )}
                </div>

                {mainCategory === CUSTOM_CATEGORY && (
                  <div className="space-y-1.5">
                    <Label htmlFor="custom-main-category" className="text-xs font-semibold text-slate-700 dark:text-slate-300">Your category <span className="text-red-500">*</span></Label>
                    <Input id="custom-main-category" value={customMainCategory} maxLength={80} placeholder="Enter the product category" onChange={event => setCustomMainCategory(event.target.value)} />
                  </div>
                )}
                {mainCategory && getSubcategories(mainCategory).length > 0 && (
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Subcategory <span className="text-slate-400 font-normal">(optional)</span>
                    </Label>
                    <Select 
                      value={subCategory} 
                      onValueChange={(value) => {
                        setSubCategory(value);
                        setSubSubCategory("");
                        setFormData(prev => ({ ...prev, subcategory: value }));
                      }}
                    >
                      <SelectTrigger className="bg-slate-50/50 dark:bg-slate-800/50">
                        <SelectValue placeholder="Select subcategory" />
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
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Sub-Subcategory
                    </Label>
                    <Select 
                      value={subSubCategory} 
                      onValueChange={(value) => {
                        setSubSubCategory(value);
                        setFormData(prev => ({ ...prev, sub_subcategory: value }));
                      }}
                    >
                      <SelectTrigger className="bg-slate-50/50 dark:bg-slate-800/50">
                        <SelectValue placeholder="Select sub-subcategory" />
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

              {/* Compulsory Condition for Electronics */}
              {mainCategory === 'Electronics' && (
                <div className="space-y-3 p-4 rounded-xl border border-orange-200 dark:border-orange-900/60 bg-orange-50/40 dark:bg-orange-950/20">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        Product Condition <span className="text-red-500">*</span>
                      </Label>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Please specify whether this electronic device is Brand New or Refurbished.
                      </p>
                    </div>
                    {formData.condition && (
                      <span className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                        formData.condition === 'refurbished'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200'
                      }`}>
                        {formData.condition === 'refurbished' ? 'Refurbished' : 'Brand New'}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {/* Brand New Option */}
                    <button
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, condition: 'brand_new' }))}
                      className={`flex items-start gap-3 p-3.5 rounded-xl border text-left transition-all ${
                        formData.condition === 'brand_new'
                          ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40 ring-2 ring-emerald-500/20 shadow-xs'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                        formData.condition === 'brand_new'
                          ? 'bg-emerald-500 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                      }`}>
                        <Sparkles className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-slate-900 dark:text-white">Brand New</span>
                          {formData.condition === 'brand_new' && (
                            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                          Original factory packaging, sealed, untouched, and never used.
                        </p>
                      </div>
                    </button>

                    {/* Refurbished Option */}
                    <button
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, condition: 'refurbished' }))}
                      className={`flex items-start gap-3 p-3.5 rounded-xl border text-left transition-all ${
                        formData.condition === 'refurbished'
                          ? 'border-amber-500 bg-amber-50/80 dark:bg-amber-950/40 ring-2 ring-amber-500/20 shadow-xs'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                        formData.condition === 'refurbished'
                          ? 'bg-amber-500 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                      }`}>
                        <RefreshCw className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-slate-900 dark:text-white">Refurbished</span>
                          {formData.condition === 'refurbished' && (
                            <Check className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                          Professionally inspected, cleaned, tested & certified fully functional.
                        </p>
                      </div>
                    </button>
                  </div>
                  {formErrors.condition && (
                    <p className="text-xs text-destructive font-medium mt-1.5 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" /> {formErrors.condition}
                    </p>
                  )}
                </div>
              )}

              {/* Search Tags */}
              <div className="space-y-1.5 pt-2">
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Search tags <span className="text-slate-400 font-normal">(helps buyers discover your product in search &amp; chat)</span>
                </Label>
                <div className="flex gap-2">
                  <Input
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    placeholder="e.g. wireless, bluetooth, rechargeable"
                    onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
                    className="bg-slate-50/50 dark:bg-slate-800/50"
                  />
                  <Button type="button" onClick={addTag} variant="outline" className="shrink-0 text-xs">
                    + Add Tag
                  </Button>
                </div>
                {formData.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1.5">
                    {formData.tags.map((tag, index) => (
                      <Badge 
                        key={index} 
                        variant="secondary" 
                        className="bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200 cursor-pointer text-xs gap-1 py-1"
                        onClick={() => removeTag(tag)}
                      >
                        {tag} <span className="text-slate-400">&times;</span>
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              {/* Category-driven Specifications Card */}
              {mainCategory === 'Electronics' && (
                <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-4 sm:p-5 bg-slate-50/60 dark:bg-slate-800/40 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-700 pb-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-orange-600" /> Electronics Specifications
                    </h3>
                    <span className="text-[11px] bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300 px-2.5 py-0.5 rounded-full font-semibold">
                      Electronics
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                    {getExtraFields(mainCategory).map(field => (
                      <div key={field} className="space-y-1">
                        <Label className="text-xs text-slate-600 dark:text-slate-400">{field}</Label>
                        <Input
                          type="text"
                          value={extraFields[field] || ''}
                          onChange={e => setExtraFields(prev => ({ ...prev, [field]: e.target.value }))}
                          placeholder={`e.g. 8GB / 256GB`}
                          className="bg-white dark:bg-slate-900"
                        />
                      </div>
                    ))}
                    
                    <div className="space-y-1">
                      <Label htmlFor="display_resolution" className="text-xs text-slate-600 dark:text-slate-400">Display Resolution</Label>
                      <Input
                        id="display_resolution"
                        value={formData.display_resolution || ""}
                        onChange={e => setFormData(prev => ({ ...prev, display_resolution: e.target.value }))}
                        placeholder="e.g. 1080p, 4K OLED"
                        className="bg-white dark:bg-slate-900"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="display_size_inch" className="text-xs text-slate-600 dark:text-slate-400">Display Size (inches)</Label>
                      <Input
                        id="display_size_inch"
                        type="number"
                        step="0.1"
                        value={formData.display_size_inch || ""}
                        onChange={e => setFormData(prev => ({ ...prev, display_size_inch: parseFloat(e.target.value) || undefined }))}
                        placeholder="e.g. 6.5, 55"
                        className="bg-white dark:bg-slate-900"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="battery_capacity_mah" className="text-xs text-slate-600 dark:text-slate-400">Battery (mAh)</Label>
                      <Input
                        id="battery_capacity_mah"
                        type="number"
                        value={formData.battery_capacity_mah || ""}
                        onChange={e => setFormData(prev => ({ ...prev, battery_capacity_mah: parseInt(e.target.value) || undefined }))}
                        placeholder="e.g. 5000 mAh"
                        className="bg-white dark:bg-slate-900"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="plug_type" className="text-xs text-slate-600 dark:text-slate-400">Port / Plug Type</Label>
                      <Select 
                        value={formData.plug_type || ""} 
                        onValueChange={(value) => setFormData(prev => ({ ...prev, plug_type: value }))}
                      >
                        <SelectTrigger className="bg-white dark:bg-slate-900">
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

                    <div className="space-y-1">
                      <Label htmlFor="voltage" className="text-xs text-slate-600 dark:text-slate-400">Operating Voltage</Label>
                      <Input
                        id="voltage"
                        value={formData.voltage || ""}
                        onChange={e => setFormData(prev => ({ ...prev, voltage: e.target.value }))}
                        placeholder="e.g. 220V - 240V"
                        className="bg-white dark:bg-slate-900"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Product Attributes (Size, Color, Style, Material, Gender, etc.) */}
              {mainCategory && mainCategory !== 'Electronics' && (
                <div className="pt-2">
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
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Materials Used</Label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                    {['Wood', 'Metal', 'Steel', 'Plastic', 'Glass', 'Fabric', 'Leather', 'Ceramic', 'Stone', 'Other'].map(material => (
                      <label key={material} className="flex items-center space-x-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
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
                          className="rounded border-slate-300 text-orange-600"
                        />
                        <span>{material}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 2: IMAGES */}
          {currentStep === 2 && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  Product images
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Upload at least 1 image (3+ recommended for better customer trust). The first image is your cover photo. Drag to re-order rankings, or click the crop button to center any photo.
                </p>
              </div>

              <ImageUpload
                onImageUpload={handleImageUpload}
                onImageRemove={handleImageRemove}
                onSetMainImage={handleSetMainImage}
                onReorderImages={handleReorderImages}
                existingImages={formData.images || []}
                mainImage={formData.main_image}
                multiple={true}
                maxImages={8}
              />
              {formErrors.images && (
                <p className="text-xs text-destructive font-medium mt-1.5 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> {formErrors.images}
                </p>
              )}

              {formData.images && formData.images.length > 0 && formData.images.length < 3 && (
                <div className="flex items-center gap-2.5 p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg text-xs text-amber-800 dark:text-amber-300 animate-in fade-in duration-150">
                  <Sparkles className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>
                    <strong>Recommendation:</strong> Products with 3 or more photos get significantly higher buyer trust and sales. You can proceed with {formData.images.length} image{formData.images.length > 1 ? 's' : ''}, but adding at least 3 is recommended.
                  </span>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: PRICING & INVENTORY */}
          {currentStep === 3 && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  Pricing &amp; inventory
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Set your price and let buyers see the value.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="price" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Selling price <span className="text-red-500">*</span>
                  </Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-medium text-xs">
                      Ksh
                    </span>
                    <Input
                      id="price"
                      type="number"
                      min={0}
                      value={formData.price || ""}
                      onChange={e => {
                        setFormData(prev => ({ ...prev, price: parseFloat(e.target.value) || 0 }));
                        if (formErrors.price) setFormErrors(prev => ({ ...prev, price: '' }));
                      }}
                      required
                      placeholder="2,500"
                      className={`pl-11 bg-slate-50/50 dark:bg-slate-800/50 ${formErrors.price ? 'border-destructive ring-1 ring-destructive' : ''}`}
                    />
                  </div>
                  {formErrors.price && (
                    <p className="text-xs text-destructive font-medium mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" /> {formErrors.price}
                    </p>
                  )}
                  <label className="mt-2 flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                    <input type="checkbox" checked={priceIncludesVat} onChange={e => setPriceIncludesVat(e.target.checked)} />
                    This price includes VAT
                  </label>
                  {!priceIncludesVat && <p className="text-xs text-slate-600 dark:text-slate-300">Customer price including 16% VAT: KSh {sellingPrice.toLocaleString()}. Rounded to the nearest shilling.</p>}

                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="original_price" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Original / Strikethrough price <span className="text-slate-400 font-normal">(optional)</span>
                  </Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-medium text-xs">
                      Ksh
                    </span>
                    <Input
                      id="original_price"
                      type="number"
                      min={0}
                      value={formData.original_price ?? ''}
                      onChange={e => setFormData(prev => ({ ...prev, original_price: e.target.value ? parseFloat(e.target.value) : undefined }))}
                      placeholder="3,000"
                      className="pl-11 bg-slate-50/50 dark:bg-slate-800/50"
                    />
                  </div>
                  {discountPercent > 0 && (
                    <div className="text-xs text-orange-600 font-medium mt-1">
                      Shows as {discountPercent}% off to buyers
                    </div>
                  )}
                </div>
              </div>

              {/* Real-time Earnings Breakdown Card */}
              {mainCategory && sellingPrice > 0 && commissionInfo ? (
                <div className="border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 space-y-2">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white uppercase tracking-wider">
                    Earnings Breakdown
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm pt-1">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-3">
                      <span className="text-[11px] text-slate-500 block">Selling Price</span>
                      <span className="font-bold text-slate-900 dark:text-white">Ksh {sellingPrice.toLocaleString()}</span>
                    </div>
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-3">
                      <span className="text-[11px] text-slate-500 block">Commission ({commissionInfo.rate}%)</span>
                      <span className="font-bold text-slate-900 dark:text-white">Ksh {formatMoneyValue(commissionInfo.myplug_commission)}</span>
                    </div>
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-3">
                      <span className="text-[11px] text-slate-500 block">Your Payout</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">Ksh {formatMoneyValue(commissionInfo.vendor_earnings)}</span>
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="stock_quantity" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Stock quantity <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="stock_quantity"
                  type="number"
                  min={0}
                  value={formData.stock_quantity ?? ""}
                  onChange={e => {
                    setFormData(prev => ({ ...prev, stock_quantity: parseInt(e.target.value) || 0 }));
                    if (formErrors.stock_quantity) setFormErrors(prev => ({ ...prev, stock_quantity: '' }));
                  }}
                  required
                  placeholder="e.g. 20 units"
                  className={`bg-slate-50/50 dark:bg-slate-800/50 max-w-xs ${formErrors.stock_quantity ? 'border-destructive ring-1 ring-destructive' : ''}`}
                />
                {formErrors.stock_quantity && (
                  <p className="text-xs text-destructive font-medium mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> {formErrors.stock_quantity}
                  </p>
                )}
              </div>

              {/* Package Dimensions & Weight */}
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Package dimensions &amp; weight <span className="text-red-500">*</span> <span className="text-slate-400 font-normal">(required for delivery calculation)</span>
                </Label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <Label className="text-[11px] text-slate-500 mb-1 block">Length (cm) *</Label>
                    <Input
                      type="number"
                      step="0.1"
                      min={0.1}
                      required
                      aria-label="Packed length in cm"
                      value={formData.length_cm || ""}
                      onChange={e => {
                        setFormData(prev => ({ ...prev, length_cm: parseFloat(e.target.value) || undefined }));
                        if (formErrors.length_cm) setFormErrors(prev => ({ ...prev, length_cm: '' }));
                      }}
                      placeholder="L (cm)"
                      className={`bg-slate-50/50 dark:bg-slate-800/50 text-xs ${formErrors.length_cm ? 'border-destructive ring-1 ring-destructive' : ''}`}
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-500 mb-1 block">Width (cm) *</Label>
                    <Input
                      type="number"
                      step="0.1"
                      min={0.1}
                      required
                      aria-label="Packed width in cm"
                      value={formData.width_cm || ""}
                      onChange={e => {
                        setFormData(prev => ({ ...prev, width_cm: parseFloat(e.target.value) || undefined }));
                        if (formErrors.width_cm) setFormErrors(prev => ({ ...prev, width_cm: '' }));
                      }}
                      placeholder="W (cm)"
                      className={`bg-slate-50/50 dark:bg-slate-800/50 text-xs ${formErrors.width_cm ? 'border-destructive ring-1 ring-destructive' : ''}`}
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-500 mb-1 block">Height (cm) *</Label>
                    <Input
                      type="number"
                      step="0.1"
                      min={0.1}
                      required
                      aria-label="Packed height in cm"
                      value={formData.height_cm || ""}
                      onChange={e => {
                        setFormData(prev => ({ ...prev, height_cm: parseFloat(e.target.value) || undefined }));
                        if (formErrors.height_cm) setFormErrors(prev => ({ ...prev, height_cm: '' }));
                      }}
                      placeholder="H (cm)"
                      className={`bg-slate-50/50 dark:bg-slate-800/50 text-xs ${formErrors.height_cm ? 'border-destructive ring-1 ring-destructive' : ''}`}
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-slate-500 mb-1 block">Weight (kg) *</Label>
                    <Input
                      type="number"
                      step="0.01"
                      min={0.01}
                      required
                      aria-label="Packed weight in kg"
                      value={formData.weight_kg || ""}
                      onChange={e => {
                        setFormData(prev => ({ ...prev, weight_kg: parseFloat(e.target.value) || undefined }));
                        if (formErrors.weight_kg) setFormErrors(prev => ({ ...prev, weight_kg: '' }));
                      }}
                      placeholder="Weight (kg)"
                      className={`bg-slate-50/50 dark:bg-slate-800/50 text-xs ${formErrors.weight_kg ? 'border-destructive ring-1 ring-destructive' : ''}`}
                    />
                  </div>
                </div>
                {(formErrors.length_cm || formErrors.width_cm || formErrors.height_cm || formErrors.weight_kg) ? (
                  <p className="text-xs text-destructive font-medium mt-1.5 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> Kindly fill in package dimensions (length, width, height) and weight in kg
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-400">
                    Enter the actual measurements of the packed product so delivery fees can be calculated.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* STEP 4: SHIPPING & RETURNS */}
          {currentStep === 4 && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  Shipping &amp; returns
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Set expectations up front regarding warranty coverage and return eligibility to avoid disputes.
                </p>
              </div>

              {/* Warranty Toggle Card */}
              <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-4 bg-slate-50/50 dark:bg-slate-800/30 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="has_warranty" className="text-sm font-semibold text-slate-900 dark:text-white cursor-pointer">
                      Includes a warranty
                    </Label>
                    <p className="text-xs text-slate-500">
                      Buyers can see warranty duration on the product page
                    </p>
                  </div>
                  <Switch
                    id="has_warranty"
                    checked={formData.has_warranty || false}
                    onCheckedChange={checked => setFormData(prev => ({ ...prev, has_warranty: checked }))}
                  />
                </div>

                {formData.has_warranty && (
                  <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-200 dark:border-slate-700 animate-in fade-in duration-150">
                    <div className="space-y-1">
                      <Label htmlFor="warranty_period" className="text-xs text-slate-600 dark:text-slate-400">Duration Number</Label>
                      <Input
                        id="warranty_period"
                        type="number"
                        min={1}
                        value={formData.warranty_period || ""}
                        onChange={e => setFormData(prev => ({ ...prev, warranty_period: parseInt(e.target.value) || undefined }))}
                        placeholder="e.g. 6, 12"
                        className="bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="warranty_unit" className="text-xs text-slate-600 dark:text-slate-400">Unit</Label>
                      <Select 
                        value={formData.warranty_unit || "months"} 
                        onValueChange={(value: 'months' | 'years') => setFormData(prev => ({ ...prev, warranty_unit: value }))}
                      >
                        <SelectTrigger className="bg-white dark:bg-slate-900">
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

              {/* Returns Toggle Card */}
              <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-4 bg-slate-50/50 dark:bg-slate-800/30 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="return_eligible" className="text-sm font-semibold text-slate-900 dark:text-white cursor-pointer">
                      Accept returns
                    </Label>
                    <p className="text-xs text-slate-500">
                      Allow requests within your standard return policy window
                    </p>
                  </div>
                  <Switch
                    id="return_eligible"
                    checked={formData.return_eligible ?? true}
                    onCheckedChange={(checked) => setFormData(prev => ({ ...prev, return_eligible: checked }))}
                  />
                </div>

                {formData.return_eligible ? (
                  <div className="space-y-1 pt-3 border-t border-slate-200 dark:border-slate-700 animate-in fade-in duration-150">
                    <Label htmlFor="return_policy_guidelines" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Return Guidelines
                    </Label>
                    <Textarea
                      id="return_policy_guidelines"
                      value={formData.return_policy_guidelines || ''}
                      onChange={(e) => setFormData(prev => ({ ...prev, return_policy_guidelines: e.target.value }))}
                      placeholder="e.g. Must be unused, in original packaging with tags attached."
                      rows={2}
                      className="bg-white dark:bg-slate-900 text-xs"
                    />
                  </div>
                ) : (
                  <div className="space-y-1 pt-3 border-t border-slate-200 dark:border-slate-700 animate-in fade-in duration-150">
                    <Label htmlFor="return_policy_reason" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Reason for No Returns
                    </Label>
                    <Textarea
                      id="return_policy_reason"
                      value={formData.return_policy_reason || ''}
                      onChange={(e) => setFormData(prev => ({ ...prev, return_policy_reason: e.target.value }))}
                      placeholder="e.g. Personal hygiene item, perishable grocery, or custom-made item."
                      rows={2}
                      className="bg-white dark:bg-slate-900 text-xs"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 5: REVIEW & PUBLISH */}
          {currentStep === 5 && (
            <div className="space-y-5 animate-in fade-in duration-200">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  Review &amp; {editingProduct ? "update" : "publish"}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Check the summary below before your product is saved to the marketplace.
                </p>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Product Name</span>
                  <span className="font-semibold text-slate-900 dark:text-white text-right max-w-[60%]">{formData.name}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Category</span>
                {mainCategory === 'Electronics' && (
                  <div className="flex justify-between py-2.5">
                    <span className="text-slate-500">Condition</span>
                    <span className={`font-bold text-xs px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                      formData.condition === 'refurbished'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                        : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                    }`}>
                      {formData.condition === 'refurbished' ? 'Refurbished' : 'Brand New'}
                    </span>
                  </div>
                )}
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {mainCategory} {subCategory ? `> ${subCategory}` : ''} {subSubCategory ? `> ${subSubCategory}` : ''}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Brand</span>
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {formData.brand || 'In-House / Generic'} ({formData.brand_level || 'entry'})
                  </span>
                </div>
                <div className="flex justify-between items-center py-2.5">
                  <span className="text-slate-500">Images</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {formData.images?.length || 0} uploaded
                    </span>
                    {formData.images && formData.images.length > 0 && (
                      <div className="flex gap-1 ml-2">
                        {formData.images.slice(0, 3).map((url, i) => (
                          <img key={i} src={url} alt="" className="w-6 h-6 rounded object-cover border border-slate-200" />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Selling Price</span>
                  <div className="text-right">
                    <span className="font-bold text-slate-900 dark:text-white">Ksh {sellingPrice.toLocaleString()}</span>
                    {discountPercent > 0 && (
                      <span className="text-xs text-orange-600 ml-1.5 font-medium">({discountPercent}% off)</span>
                    )}
                  </div>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Estimated Payout</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    Ksh {formatMoneyValue(commissionInfo?.vendor_earnings || sellingPrice)}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Stock Quantity</span>
                  <span className="font-medium text-slate-800 dark:text-slate-200">{formData.stock_quantity} units</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Warranty</span>
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {formData.has_warranty ? `${formData.warranty_period} ${formData.warranty_unit || 'months'}` : 'None'}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500">Returns</span>
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {formData.return_eligible ? 'Eligible' : 'Non-returnable'}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2.5 p-3.5 bg-orange-50/70 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900 rounded-xl text-xs text-orange-800 dark:text-orange-300">
                <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0 text-orange-600" />
                <span>
                  {editingProduct
                    ? "Updated listings will be synced to your store and catalog immediately."
                    : "New product listings are submitted for admin quality verification before appearing to public shoppers."
                  }
                </span>
              </div>
            </div>
          )}

          {/* ================= BOTTOM NAVIGATION ACTIONS ================= */}
          <div className="flex items-center justify-between pt-6 mt-6 border-t border-slate-200 dark:border-slate-800">
            {currentStep > 0 ? (
              <Button
                type="button"
                variant="ghost"
                onClick={handlePrevStep}
                className="text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900"
              >
                <ArrowLeft className="w-3.5 h-3.5 mr-1.5" /> Back
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  if (isFullPage) {
                    navigate('/vendor-dashboard?section=products');
                  } else {
                    setShowAddDialog(false);
                    setEditingProduct(null);
                    resetForm();
                  }
                }}
                className="text-xs text-slate-500"
              >
                Cancel
              </Button>
            )}

            <div className="flex gap-2.5">
              {currentStep < FORM_STEPS.length - 1 ? (
                <Button
                  type="button"
                  onClick={handleNextStep}
                  className="bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold px-5"
                >
                  Continue <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                </Button>
              ) : (
                <Button
                  type="submit"
                  disabled={submitting}
                  className="bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold px-6 shadow-sm"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : editingProduct ? (
                    "Update Product"
                  ) : (
                    "Publish Product"
                  )}
                </Button>
              )}
            </div>
          </div>

        </div>
      </div>
    </form>
  );

  return (
    <div className="min-h-screen bg-slate-50/60 dark:bg-slate-950 p-3 sm:p-6 font-sans">
      <div className="max-w-6xl mx-auto">
        
        {/* Full Page Add/Edit Product Mode */}
        {isFullPage ? (
          <div className="space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  {editingProduct ? "Edit Product" : "Add new product"}
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  {editingProduct
                    ? "Update your listing information and save changes"
                    : "Fill in the details below to publish your product to the marketplace"
                  }
                </p>
              </div>
              <span className="text-xs text-slate-500 border border-slate-200 dark:border-slate-700 px-3 py-1 rounded-full bg-white dark:bg-slate-900">
                {editingProduct ? "Edit mode" : "Step " + (currentStep + 1) + " of 6"}
              </span>
            </div>
            {renderProductWizard()}
          </div>
        ) : (
          /* Products List View */
          <div>
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center mb-6 gap-3">
              <div>
                <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  Product Management
                </h1>
                <p className="text-slate-500 text-xs sm:text-sm mt-0.5">
                  Manage your inventory, listings, and catalog
                </p>
              </div>
              <Button 
                onClick={() => {
                  setEditingProduct(null);
                  resetForm();
                  setShowAddDialog(true);
                }} 
                className="bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold shadow-sm"
              >
                <Plus className="w-4 h-4 mr-1.5" />
                Add Product
              </Button>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-col sm:flex-row gap-3 mb-6">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input
                  placeholder="Search products by name or brand..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                />
              </div>
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger className="w-full sm:w-48 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Categories</SelectItem>
                  {VENDOR_CATEGORY_TREE.map(category => (
                    <SelectItem key={category.name} value={category.name}>{category.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-40 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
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
                <Loader2 className="w-6 h-6 animate-spin text-orange-600" />
                <span className="ml-2 text-sm text-slate-500">Loading products...</span>
              </div>
            ) : filteredProducts.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredProducts.map((product) => (
                  <Card key={product.id} className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs hover:border-slate-300 dark:hover:border-slate-700 transition-colors">
                    <div className="relative aspect-video bg-slate-100 dark:bg-slate-800">
                      <ProductImageFallback
                        product={product}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-2 right-2 flex gap-1">
                        <Button
                          size="icon"
                          variant="secondary"
                          className="w-7 h-7 bg-white/90 dark:bg-slate-900/90 hover:bg-white text-slate-700 dark:text-slate-200 shadow-sm"
                          onClick={() => handleEdit(product)}
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="secondary"
                          className="w-7 h-7 bg-white/90 dark:bg-slate-900/90 hover:bg-white text-red-600 shadow-sm"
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
                      <h4 className="font-semibold text-slate-900 dark:text-white line-clamp-1 text-sm">{product.name}</h4>
                      <p className="text-xs text-slate-500">{product.category || 'Uncategorized'}</p>
                      <div className="flex items-center justify-between pt-1">
                        <span className="font-bold text-sm text-slate-900 dark:text-white">{formatPrice(product.price)}</span>
                        <span className="text-xs text-slate-500">Stock: {product.stock_quantity || 0}</span>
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
              <div className="text-center py-16 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900">
                <Package className="w-10 h-10 text-slate-400 mx-auto mb-3" />
                <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">No products found</h3>
                <p className="text-slate-500 text-xs sm:text-sm mb-4">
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
                  className="bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold"
                >
                  <Plus className="w-4 h-4 mr-1.5" />
                  Add Your First Product
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Modal Dialog for Step-by-Step Add & Edit Product */}
        {!isFullPage && (
          <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
            <DialogContent className="w-[96vw] sm:w-full max-w-4xl lg:max-w-5xl max-h-[92vh] overflow-y-auto bg-slate-50/90 dark:bg-slate-950 p-3.5 sm:p-7 border border-slate-200 dark:border-slate-800 rounded-2xl">
              <DialogHeader className="mb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <DialogTitle className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                      {editingProduct ? "Edit product" : "Add new product"}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-slate-500 mt-0.5">
                      {editingProduct
                        ? "Update details and save changes to your listing"
                        : "Fill in the details below to publish your product to the marketplace"
                      }
                    </DialogDescription>
                  </div>
                  <span className="hidden sm:inline-block text-xs text-slate-500 border border-slate-200 dark:border-slate-700 px-3 py-1 rounded-full bg-white dark:bg-slate-900">
                    {editingProduct ? "Edit mode" : "Step " + (currentStep + 1) + " of 6"}
                  </span>
                </div>
              </DialogHeader>

              {renderProductWizard()}
            </DialogContent>
          </Dialog>
        )}

        {/* Ban Reason Dialog */}
        <Dialog open={banReasonDialogOpen} onOpenChange={setBanReasonDialogOpen}>
          <DialogContent className="bg-white dark:bg-slate-900">
            <DialogHeader>
              <DialogTitle className="text-slate-900 dark:text-white">Ban Reason</DialogTitle>
              <DialogDescription className="sr-only">
                Details regarding why this product was disabled.
              </DialogDescription>
            </DialogHeader>
            <div className="py-2 text-sm text-red-700 dark:text-red-400 whitespace-pre-line">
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
