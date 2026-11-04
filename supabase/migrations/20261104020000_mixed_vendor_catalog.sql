-- Seeded vendor queues + greedy interleaving. Preserve the same global sequence
-- across pages and idle refreshes; repeat a vendor only when no alternative remains.
CREATE OR REPLACE FUNCTION public.mixed_vendor_catalog(p_seed text,p_page integer DEFAULT 1,p_limit integer DEFAULT 20,p_query text DEFAULT '',p_category text DEFAULT '')
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE groups jsonb;used jsonb:='{}';result jsonb:='[]';chosen jsonb;previous text:='';v text;idx integer;n integer;total integer;start_at integer;size integer;
BEGIN
 size:=greatest(1,least(COALESCE(p_limit,20),50));start_at:=(greatest(1,least(COALESCE(p_page,1),100000))-1)*size;
 SELECT COALESCE(jsonb_agg(jsonb_build_object('vendor',vendor_id,'products',items)),'[]') INTO groups FROM (
  SELECT p.vendor_id,jsonb_agg(p.id ORDER BY md5(left(COALESCE(p_seed,''),100)||p.id::text),p.id) items
  FROM public.products p WHERE p.is_active=true AND p.status='approved' AND NOT COALESCE(p.banned,false) AND p.vendor_id IS NOT NULL
   AND (COALESCE(p_category,'')='' OR p.category ILIKE '%'||left(p_category,120)||'%')
   AND (COALESCE(p_query,'')='' OR p.name ILIKE '%'||left(p_query,200)||'%' OR p.description ILIKE '%'||left(p_query,200)||'%' OR p.brand ILIKE '%'||left(p_query,200)||'%')
  GROUP BY p.vendor_id
 ) vendors;
 SELECT COALESCE(sum(jsonb_array_length(g->'products')),0) INTO total FROM jsonb_array_elements(groups)g;
 FOR n IN 1..least(total,start_at+size) LOOP
  SELECT g INTO chosen FROM jsonb_array_elements(groups)g
   WHERE jsonb_array_length(g->'products')>COALESCE((used->>(g->>'vendor'))::integer,0)
   ORDER BY CASE WHEN g->>'vendor'=previous THEN 1 ELSE 0 END,
    (jsonb_array_length(g->'products')-COALESCE((used->>(g->>'vendor'))::integer,0)) DESC,
    md5(left(COALESCE(p_seed,''),100)||(g->>'vendor')) LIMIT 1;
  v:=chosen->>'vendor';idx:=COALESCE((used->>v)::integer,0);
  IF n>start_at THEN result:=result||jsonb_build_array(chosen->'products'->idx);END IF;
  used:=jsonb_set(used,ARRAY[v],to_jsonb(idx+1));previous:=v;
 END LOOP;
 SELECT COALESCE(jsonb_agg(to_jsonb(p) ORDER BY r.position),'[]') INTO result FROM jsonb_array_elements_text(result) WITH ORDINALITY r(id,position) JOIN public.products p ON p.id=r.id::uuid;
 RETURN jsonb_build_object('products',result,'total_count',total);
END $$;
REVOKE ALL ON FUNCTION public.mixed_vendor_catalog(text,integer,integer,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mixed_vendor_catalog(text,integer,integer,text,text) TO anon,authenticated;
