CREATE OR REPLACE FUNCTION public.vendor_orders_safe()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 SELECT COALESCE(jsonb_agg(rowdata ORDER BY created_at DESC),'[]'::jsonb) FROM (
 SELECT o.created_at,jsonb_build_object('id',o.id,'order_number',o.order_number,'created_at',o.created_at,
 'status',COALESCE(f.parcel_status,o.status),'booking_state',COALESCE(f.booking_state,'verification_pending'),
 'is_gift',o.is_gift,'fulfillment_method',o.fulfillment_method,'currency',o.currency,
 'total_amount',(SELECT sum(i.total_price) FROM order_items i WHERE i.order_id=o.id AND i.vendor_id=auth.uid()),
 'items',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',i.id,'product_id',i.product_id,'vendor_id',i.vendor_id,
 'product_name',i.product_name,'product_sku',i.product_sku,'product_image',i.product_image,'quantity',i.quantity,
 'unit_price',i.unit_price,'total_price',i.total_price,'selected_attributes',to_jsonb(i)->'selected_attributes','products',(SELECT jsonb_build_object('vendor_id',p.vendor_id,'category',p.category,'subcategory',p.subcategory,'commission_percentage',p.commission_percentage) FROM products p WHERE p.id=i.product_id))),'[]'::jsonb)
 FROM order_items i WHERE i.order_id=o.id AND i.vendor_id=auth.uid())) rowdata
 FROM orders o LEFT JOIN vendor_fulfillments f ON f.order_id=o.id AND f.vendor_id=auth.uid()
 WHERE auth.uid() IS NOT NULL AND o.payment_status IN ('completed','paid') AND EXISTS(SELECT 1 FROM order_items i WHERE i.order_id=o.id AND i.vendor_id=auth.uid())) q;
$function$
