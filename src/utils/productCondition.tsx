import React from 'react';
import { Sparkles, RefreshCw } from 'lucide-react';

export type ProductConditionType = 'Brand New' | 'Refurbished';

export interface ProductConditionInfo {
  label: ProductConditionType;
  value: 'brand_new' | 'refurbished';
  isRefurbished: boolean;
  badgeColor: string;
  description: string;
}

/**
 * Checks if a product belongs to the Electronics category or subcategories.
 */
export function isElectronicsCategory(category?: string | null, mainCategory?: string | null): boolean {
  const cat = (mainCategory || category || '').toLowerCase().trim();
  return (
    cat === 'electronics' ||
    cat.startsWith('electronic') ||
    cat.includes('mobile phones') ||
    cat.includes('computers') ||
    cat.includes('laptops') ||
    cat.includes('audio & video') ||
    cat.includes('tablets') ||
    cat.includes('smartphones')
  );
}

/**
 * Resolves the condition of a product.
 * For electronics, defaults to 'Brand New' if no condition is explicitly stored (per requirements:
 * "Those that are already uploaded on our dashboard should be brand new, but all the rest,
 * the new ones which are being uploaded, we will be asking during product upload whether those are brand new or refurbished").
 */
export function getProductConditionInfo(product?: {
  category?: string | null;
  main_category?: string | null;
  condition?: string | null;
  specifications?: any;
} | null): ProductConditionInfo | null {
  if (!product || !isElectronicsCategory(product.category, product.main_category)) return null;

  const specCondition = product.specifications && typeof product.specifications === 'object'
    ? (product.specifications.condition || product.specifications.Condition || product.specifications['Product Condition'])
    : '';
  const rawCondition = (product.condition || specCondition || '').toLowerCase().trim();
  const isElec = isElectronicsCategory(product.category, product.main_category);

  // Explicitly marked refurbished
  if (rawCondition === 'refurbished' || rawCondition.includes('refurbish')) {
    return {
      label: 'Refurbished',
      value: 'refurbished',
      isRefurbished: true,
      badgeColor: 'amber',
      description: 'Professionally inspected, tested & fully restored'
    };
  }

  // Explicitly marked brand new or default for electronics
  if (isElec || rawCondition === 'brand_new' || rawCondition === 'new' || rawCondition === 'brand new') {
    return {
      label: 'Brand New',
      value: 'brand_new',
      isRefurbished: false,
      badgeColor: 'emerald',
      description: 'Factory sealed, untouched original product'
    };
  }

  return null;
}

interface ProductConditionBadgeProps {
  product?: {
    category?: string | null;
    main_category?: string | null;
    condition?: string | null;
  } | null;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
  showIcon?: boolean;
}

/**
 * Reusable visual badge for product condition ('Brand New' or 'Refurbished').
 */
export const ProductConditionBadge: React.FC<ProductConditionBadgeProps> = ({
  product,
  size = 'xs',
  className = '',
  showIcon = true,
}) => {
  const info = getProductConditionInfo(product);
  if (!info) return null;

  const isXs = size === 'xs';
  const isSm = size === 'sm';

  const sizeClasses = isXs
    ? 'text-[9px] px-1.5 py-0.5 font-bold tracking-tight'
    : isSm
    ? 'text-[10px] px-2 py-0.5 font-extrabold tracking-wide'
    : 'text-xs px-2.5 py-1 font-bold';

  const iconSize = isXs ? 'w-2.5 h-2.5' : isSm ? 'w-3 h-3' : 'w-3.5 h-3.5';

  const styleClasses = info.isRefurbished
    ? 'bg-amber-600 text-white shadow-xs border border-amber-500/40'
    : 'bg-emerald-600 text-white shadow-xs border border-emerald-500/40';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full uppercase select-none transition-transform ${styleClasses} ${sizeClasses} ${className}`}
      title={info.description}
    >
      {showIcon && (
        info.isRefurbished ? (
          <RefreshCw className={`${iconSize} shrink-0`} />
        ) : (
          <Sparkles className={`${iconSize} shrink-0`} />
        )
      )}
      <span>{info.label}</span>
    </span>
  );
};
