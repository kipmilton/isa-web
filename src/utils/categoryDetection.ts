/**
 * Category detection and normalization utility.
 * Maps arbitrary vendor/imported category names (e.g. from WooCommerce or CSV)
 * to standard MyPlug main categories and subcategories.
 */

export interface NormalizedCategory {
  mainCategory: string;
  category: string;
  subcategory?: string;
}

const TECH_KEYWORDS = [
  'electronics', 'accessories', 'accessory', 'airpods', 'airpod', 'earphone', 'headphone',
  'mac', 'macbook', 'imac', 'iphone', 'ipad', 'apple watch', 'watch', 'smartwatch',
  'display', 'monitor', 'screen', 'charger', 'adapter', 'cable', 'magsafe', 'power bank',
  'phone', 'smartphone', 'tablet', 'laptop', 'computer', 'audio', 'soundbar', 'speaker',
  'camera', 'lens', 'photography', 'gadget', 'storage', 'ssd', 'usb', 'ram', 'hardware',
  'mouse', 'keyboard', 'bluetooth', 'smart home', 'gaming', 'playstation', 'xbox', 'nintendo'
];

const FASHION_KEYWORDS = [
  'fashion', 'clothing', 'apparel', 'dress', 'dresses', 'bonnet', 'bonnets', 'shirt',
  't-shirt', 'pants', 'trousers', 'jeans', 'skirt', 'jacket', 'coat', 'sweater',
  'hoodie', 'shoes', 'sneakers', 'boots', 'sandals', 'heels', 'footwear', 'suit',
  'underwear', 'lingerie', 'socks', 'hat', 'cap', 'scarf', 'belt', 'jewelry', 'bag', 'handbag'
];

const BEAUTY_KEYWORDS = [
  'beauty', 'skincare', 'cosmetics', 'makeup', 'perfume', 'fragrance', 'cologne',
  'lotion', 'serum', 'shampoo', 'conditioner', 'haircare', 'hair', 'soap', 'cream',
  'moisturizer', 'sunscreen', 'wellness', 'personal care', 'hygiene'
];

const SWIMWEAR_KEYWORDS = [
  'swimwear', 'swimsuit', 'bikini', 'beachwear', 'trunks', 'swimming', 'monokini'
];

const HOME_KEYWORDS = [
  'home', 'living', 'kitchen', 'furniture', 'decor', 'bedding', 'curtain', 'rug',
  'cookware', 'appliance', 'dining', 'tableware', 'lighting', 'storage', 'organization'
];

const BABY_KEYWORDS = [
  'baby', 'kids', 'toddler', 'infant', 'newborn', 'toy', 'toys', 'diaper', 'nursery',
  'stroller', 'children'
];

export function detectMainCategory(
  categoryName?: string | null,
  subcategoryName?: string | null,
  productName?: string | null
): NormalizedCategory {
  const explicit = ['Electronics', 'Fashion', 'Beauty & Personal Care', 'Swimwear', 'Home & Living', 'Baby & Kids', 'Home & Garden', 'Sports & Outdoors', 'Books & Media', 'Toys & Games', 'Automotive', 'Food & Beverage', 'Health & Wellness', 'Furniture'].find(
    category => category.toLowerCase() === (categoryName || '').trim().toLowerCase()
  );
  if (explicit && explicit !== 'Electronics') return { mainCategory: explicit, category: explicit, subcategory: subcategoryName || undefined };

  const combined = `${categoryName || ''} ${subcategoryName || ''} ${productName || ''}`.toLowerCase();

  // 1. Check Electronics
  if (TECH_KEYWORDS.some(k => combined.includes(k))) {
    let sub = subcategoryName || categoryName || '';
    if (sub.toLowerCase() === 'electronics') sub = '';

    // Auto-classify subcategory if empty or generic
    if (!sub) {
      if (combined.includes('iphone') || combined.includes('smartphone') || combined.includes('phone')) {
        sub = 'Mobile Phones & Tablets';
      } else if (combined.includes('mac') || combined.includes('laptop') || combined.includes('computer')) {
        sub = 'Computers & Laptops';
      } else if (combined.includes('airpod') || combined.includes('audio') || combined.includes('headphone') || combined.includes('speaker')) {
        sub = 'TV, Audio & Video';
      } else if (combined.includes('watch')) {
        sub = 'Smart Watches & Wearables';
      } else if (combined.includes('charger') || combined.includes('magsafe') || combined.includes('case') || combined.includes('cable') || combined.includes('accessory')) {
        sub = 'Phone Accessories';
      } else {
        sub = 'Electronics';
      }
    }

    return {
      mainCategory: 'Electronics',
      category: 'Electronics',
      subcategory: sub
    };
  }

  // 2. Check Fashion
  if (FASHION_KEYWORDS.some(k => combined.includes(k))) {
    return {
      mainCategory: 'Fashion',
      category: 'Fashion',
      subcategory: subcategoryName || categoryName || 'Apparel'
    };
  }

  // 3. Check Beauty & Personal Care
  if (BEAUTY_KEYWORDS.some(k => combined.includes(k))) {
    return {
      mainCategory: 'Beauty & Personal Care',
      category: 'Beauty & Personal Care',
      subcategory: subcategoryName || categoryName || 'Skincare'
    };
  }

  // 4. Check Swimwear
  if (SWIMWEAR_KEYWORDS.some(k => combined.includes(k))) {
    return {
      mainCategory: 'Swimwear',
      category: 'Swimwear',
      subcategory: subcategoryName || categoryName || 'Swimwear'
    };
  }

  // 5. Check Home & Living
  if (HOME_KEYWORDS.some(k => combined.includes(k))) {
    return {
      mainCategory: 'Home & Living',
      category: 'Home & Living',
      subcategory: subcategoryName || categoryName || 'Home Decor'
    };
  }

  // 6. Check Baby & Kids
  if (BABY_KEYWORDS.some(k => combined.includes(k))) {
    return {
      mainCategory: 'Baby & Kids',
      category: 'Baby & Kids',
      subcategory: subcategoryName || categoryName || 'Kids'
    };
  }

  // Default fallback: keep original or default to Electronics if unknown
  const finalCat = categoryName?.trim() || 'Electronics';
  return {
    mainCategory: finalCat,
    category: finalCat,
    subcategory: subcategoryName?.trim() || undefined
  };
}
