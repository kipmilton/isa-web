import EnhancedShareButton from '@/components/sharing/EnhancedShareButton';

interface ProductShareButtonProps {
  productId: string;
  productName: string;
  productImage?: string;
  className?: string;
}

export default function ProductShareButton({ productId, productName, productImage, className }: ProductShareButtonProps) {
  return <EnhancedShareButton contentType="product" contentId={productId} contentTitle={productName} contentImage={productImage} className={className} variant="ghost" size="icon" showText={false} />;
}
