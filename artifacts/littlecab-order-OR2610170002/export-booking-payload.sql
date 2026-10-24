SELECT
  o.order_number,
  d.little_cab_trip_id AS trip_id,
  d.dispatched_at AS booked_at,
  d.status,
  jsonb_pretty(d.request_payload::jsonb) AS request_payload
FROM public.deliveries AS d
JOIN public.orders AS o ON o.id = d.order_id
WHERE o.order_number = 'OR2610170002';
