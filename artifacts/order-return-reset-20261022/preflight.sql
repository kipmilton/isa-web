-- Read-only. Run in the SQL Editor for Supabase project cwaeldxeuqxzcohnflun.
-- A return/redispatch must use the current saved route, contacts, and carrier state.
SELECT o.id, o.order_number, o.status, o.payment_status, o.fulfillment_method,
       o.created_at,
       EXISTS (SELECT 1 FROM public.delivery_payment_confirmations pc WHERE pc.order_id=o.id) AS verified_payment,
       (SELECT jsonb_agg(jsonb_build_object(
          'vendor_id',f.vendor_id,'acceptance',f.acceptance,'booking_state',f.booking_state,
          'parcel_status',f.parcel_status,'attempt_id',f.attempt_id,'last_error',f.last_error))
        FROM public.vendor_fulfillments f WHERE f.order_id=o.id) AS fulfillments,
       (SELECT jsonb_agg(jsonb_build_object(
          'delivery_id',d.id,'vendor_id',d.vendor_id,'status',d.status,
          'provider',d.courier_provider,'trip_id',d.little_cab_trip_id,
          'reference',d.courier_reference,'completed_at',d.completed_at))
        FROM public.deliveries d WHERE d.order_id=o.id) AS deliveries,
       (SELECT jsonb_agg(jsonb_build_object(
          'item_id',i.id,'vendor_id',i.vendor_id,'quantity',i.quantity,
          'return_block_reason',public.return_block_reason(o.id,i.id)))
        FROM public.order_items i WHERE i.order_id=o.id) AS return_eligibility,
       (SELECT jsonb_agg(jsonb_build_object(
          'return_id',r.id,'order_item_id',r.order_item_id,'status',r.status,
          'collection_state',c.state,'return_trip_id',c.trip_id))
        FROM public.return_requests r LEFT JOIN public.return_collections c ON c.return_id=r.id
        WHERE r.order_id=o.id) AS returns
FROM public.orders o
WHERE o.order_number IN ('OR2610170002','OR2610170003')
ORDER BY o.order_number;

-- Confirm the receipt-settlement migration from the preceding change is installed.
SELECT version,name FROM supabase_migrations.schema_migrations
WHERE version='20261022100000';
