-- Only the recipient display name and vendor packaging instructions enter the vendor DTO.
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS recipient_name text;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS delivery_instructions text;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS packaging_instructions text;
ALTER TABLE public.orders ADD CONSTRAINT orders_recipient_name_length CHECK (recipient_name IS NULL OR char_length(btrim(recipient_name)) BETWEEN 1 AND 120);
ALTER TABLE public.orders ADD CONSTRAINT orders_delivery_instructions_length CHECK (delivery_instructions IS NULL OR char_length(delivery_instructions)<=2000);
ALTER TABLE public.orders ADD CONSTRAINT orders_packaging_instructions_length CHECK (packaging_instructions IS NULL OR char_length(packaging_instructions)<=500);

CREATE OR REPLACE FUNCTION public.vendor_orders_safe() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT COALESCE(jsonb_agg(rowdata ORDER BY created_at DESC),'[]'::jsonb) FROM (
 SELECT o.created_at,jsonb_build_object('id',o.id,'order_number',o.order_number,'created_at',o.created_at,
 'status',COALESCE(f.parcel_status,o.status),'booking_state',COALESCE(f.booking_state,'verification_pending'),
 'recipient_name',COALESCE(NULLIF(btrim(o.recipient_name),''),NULLIF(btrim(concat_ws(' ',c.first_name,c.last_name)),''),'Customer'),'customer_name',COALESCE(NULLIF(btrim(o.recipient_name),''),NULLIF(btrim(concat_ws(' ',c.first_name,c.last_name)),''),'Customer'),
 'packaging_instructions',COALESCE(o.packaging_instructions,o.packaging_guidelines,''),'packaging_guidelines',COALESCE(o.packaging_instructions,o.packaging_guidelines,''),
 'delivery_fee',0,'shipping_amount',0,
 'pickup_location',CASE WHEN p.id IS NOT NULL THEN jsonb_build_object('address',p.address,'latitude',p.latitude,'longitude',p.longitude) ELSE NULL END,
 'is_gift',o.is_gift,'fulfillment_method',o.fulfillment_method,'currency',o.currency,
 'total_amount',(SELECT sum(i.total_price) FROM order_items i WHERE i.order_id=o.id AND i.vendor_id=auth.uid()),
 'items',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',i.id,'product_id',i.product_id,'vendor_id',i.vendor_id,
 'product_name',i.product_name,'product_sku',i.product_sku,'product_image',i.product_image,'quantity',i.quantity,
 'unit_price',i.unit_price,'total_price',i.total_price,'selected_attributes',to_jsonb(i)->'selected_attributes','products',(SELECT jsonb_build_object('vendor_id',p.vendor_id,'category',p.category,'subcategory',p.subcategory,'commission_percentage',p.commission_percentage) FROM products p WHERE p.id=i.product_id))),'[]'::jsonb)
 FROM order_items i WHERE i.order_id=o.id AND i.vendor_id=auth.uid())) rowdata
 FROM orders o LEFT JOIN profiles c ON c.id=o.user_id
 LEFT JOIN LATERAL (SELECT * FROM vendor_pickup_locations WHERE vendor_id=auth.uid() AND is_active ORDER BY is_primary DESC,created_at DESC LIMIT 1) p ON true
 LEFT JOIN vendor_fulfillments f ON f.order_id=o.id AND f.vendor_id=auth.uid()
 WHERE auth.uid() IS NOT NULL AND o.payment_status IN ('completed','paid') AND EXISTS(SELECT 1 FROM order_items i WHERE i.order_id=o.id AND i.vendor_id=auth.uid())) q;
$$;
REVOKE ALL ON FUNCTION public.vendor_orders_safe() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.vendor_orders_safe() TO authenticated;

