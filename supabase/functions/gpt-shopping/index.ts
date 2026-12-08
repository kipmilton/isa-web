import { securityGate } from "../_shared/security.ts";
import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY') || Deno.env.get('VITE_OPENAI_API_KEY');
const DEEPSEEK_API_KEY = Deno.env.get('DEEPSEEK_API_KEY');
const MOONSHOT_API_KEY = Deno.env.get('MOONSHOT_API_KEY');
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

// ─────────────────────────────────────────────
// AI PROVIDER ROUTER (admin-controlled via app_settings)
// ─────────────────────────────────────────────
type AIProvider = {
  baseUrl: string;
  apiKey: string | undefined;
  model: string;
  providerName: 'openai' | 'deepseek' | 'moonshot';
  activeKey: string;
};

let aiProviderCache: { value: AIProvider; expiresAt: number } | null = null;
const AI_PROVIDER_TTL_MS = 30 * 1000;
const MOONSHOT_MODELS: Record<string, string> = {
  'kimi-k2': 'kimi-k2.5',
  'kimi-k2.5': 'kimi-k2.5',
  'kimi-k2.6': 'kimi-k2.6',
  'kimi-k2-thinking': 'kimi-k2-thinking',
};

async function getAIProvider(supabase: any, featureKey: 'chat_model' | 'search_model' | 'summary_model' = 'chat_model'): Promise<AIProvider> {
  const now = Date.now();
  if (aiProviderCache && aiProviderCache.expiresAt > now) return aiProviderCache.value;
  let activeKey = 'gpt-4o';
  try {
    const { data } = await supabase
      .from('app_settings')
      .select('key, value')
      .in('key', ['active_ai_model', featureKey]);
    const map: Record<string, string> = {};
    (data || []).forEach((r: any) => { map[r.key] = r.value; });
    activeKey = map[featureKey] || map.active_ai_model || 'gpt-4o';
  } catch (e) {
    console.error('Failed to read active AI model setting, defaulting to gpt-4o:', e);
  }

  let provider: AIProvider;
  if (activeKey === 'deepseek-chat') {
    provider = {
      baseUrl: 'https://api.deepseek.com/v1/chat/completions',
      apiKey: DEEPSEEK_API_KEY,
      model: 'deepseek-chat',
      providerName: 'deepseek',
      activeKey,
    };
  } else if (MOONSHOT_MODELS[activeKey]) {
    provider = {
      baseUrl: 'https://api.moonshot.ai/v1/chat/completions',
      apiKey: MOONSHOT_API_KEY,
      model: MOONSHOT_MODELS[activeKey],
      providerName: 'moonshot',
      activeKey,
    };
  } else {
    // OpenAI default. Preserve specific OpenAI model name if it looks like one.
    const openaiModel = activeKey.startsWith('gpt-') ? activeKey : 'gpt-4o';
    provider = {
      baseUrl: 'https://api.openai.com/v1/chat/completions',
      apiKey: OPENAI_API_KEY,
      model: openaiModel,
      providerName: 'openai',
      activeKey,
    };
  }
  aiProviderCache = { value: provider, expiresAt: now + AI_PROVIDER_TTL_MS };
  return provider;
}

async function callAI(provider: AIProvider, body: Record<string, any>): Promise<Response> {
  if (!provider.apiKey) {
    throw new Error(`${provider.providerName.toUpperCase()}_API_KEY not configured for active model ${provider.activeKey}`);
  }
  const payload = {
    ...body,
    model: provider.model,
    ...(provider.providerName === 'moonshot' ? { temperature: 1 } : {}),
  };
  return fetch(provider.baseUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${provider.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
}

// Language detection is delegated to the AI model (it will mirror the user's
// greeting language). We keep this stub so legacy call sites still compile.
function detectLanguage(_message: string): string { return 'auto'; }
const LANGUAGE_NAMES: Record<string, string> = {};

// Product categories catalog fallback for GPT context
const DEFAULT_CATEGORY_CATALOG = `
MAIN CATEGORIES AND SUBCATEGORIES:
- Fashion: Men's Clothing, Women's Clothing, Kids' Clothing, Shoes, Bags, Accessories
- Electronics: Mobile Phones & Tablets, Computers & Laptops, Audio & Headphones, Cameras, Gaming, TVs & Home Entertainment
- Beauty & Personal Care: Skincare, Makeup, Fragrances, Hair Care, Men's Grooming
- Home & Living: Furniture, Kitchen & Dining, Bedding, Home Decor, Storage & Organization
- Sports & Outdoors: Fitness Equipment, Outdoor Gear, Sports Apparel, Camping
- Swimwear: Women's Swimwear, Men's Swimwear, Kids' Swimwear
- Baby & Kids: Baby Clothing, Baby Gear, Toys, Kids' Books
- Health & Wellness: Supplements, Medical Devices, Personal Care
- Automotive: Car Accessories, Motorcycle Gear, Tools & Equipment
- Books & Stationery: Books, Office Supplies, Art Supplies
`;

const DEFAULT_FEATURE_CONTEXT = `
Core filterable fields:
- brand, search_terms, min_price, max_price
- has_warranty, warranty_period, warranty_unit
- materials, tags
- attributes: size, color, material, style, gender, age_group, shoe_size, clothing_type
`;

interface Product {
  id: string;
  name: string;
  price: number;
  main_image: string;
  main_category: string;
  subcategory: string;
  sub_subcategory: string;
  brand?: string;
  rating?: number;
  review_count?: number;
  description?: string;
}

interface ChatRequest {
  userId: string;
  message: string;
  userName?: string;
  conversationHistory?: Array<{ role: string; content: string }>;
  mode?: 'shopping' | 'gift';
  detectedLanguage?: string;
  giftProductContext?: string;
  constrainToProvidedProducts?: boolean;
  stream?: boolean;
  giftContext?: {
    age: string;
    gender: string;
    relationship: string;
    hobbies: string;
    budgetMin: string;
    budgetMax: string;
    occasion: string;
    additionalInfo?: string;
  };
}

type GenderFilter = 'male' | 'female' | 'unisex' | 'kids' | 'baby';

function normalizeGender(input?: string): GenderFilter | null {
  if (!input) return null;
  const value = input.toLowerCase().trim();
  if (['male', 'man', 'men', 'boy', 'boys', 'gentleman', 'him'].includes(value)) return 'male';
  if (['female', 'woman', 'women', 'girl', 'girls', 'her', 'lady'].includes(value)) return 'female';
  if (['unisex', 'neutral', 'any'].includes(value)) return 'unisex';
  if (['kid', 'kids', 'child', 'children', 'teen', 'teenager'].includes(value)) return 'kids';
  if (['baby', 'infant', 'toddler'].includes(value)) return 'baby';
  return null;
}

function shouldApplyGenderFilter(mainCategory?: string) {
  return ['Fashion', 'Swimwear', 'Beauty & Personal Care', 'Baby & Kids'].includes(mainCategory || '');
}

async function applyAttributeFilters(
  supabase: any,
  query: any,
  attributes?: Record<string, string | string[]>
) {
  if (!attributes || Object.keys(attributes).length === 0) return query;

  const attributeMap: Record<string, { name: string; match: 'eq' | 'ilike' }> = {
    size: { name: 'Size', match: 'eq' },
    color: { name: 'Color', match: 'ilike' },
    material: { name: 'Material', match: 'ilike' },
    style: { name: 'Style', match: 'ilike' },
    gender: { name: 'Gender', match: 'eq' },
    age_group: { name: 'Age Group', match: 'eq' },
    shoe_size: { name: 'Shoe Size', match: 'eq' },
    clothing_type: { name: 'Clothing Type', match: 'eq' }
  };

  let matchedProductIds: Set<string> | null = null;

  for (const [key, rawValue] of Object.entries(attributes)) {
    const mapping = attributeMap[key];
    if (!mapping) continue;
    const values = Array.isArray(rawValue) ? rawValue : [rawValue];
    if (values.length === 0) continue;

    const { data, error } = await supabase
      .from('product_attributes')
      .select('product_id')
      .eq('attribute_name', mapping.name)
      .or(
        values
          .map((val) =>
            mapping.match === 'eq'
              ? `attribute_value.eq.${val}`
              : `attribute_value.ilike.%${val}%`
          )
          .join(',')
      );

    if (error) {
      console.error('Attribute filter error:', error);
      continue;
    }

    const ids = new Set<string>((data || []).map((row: { product_id: string }) => row.product_id));
    if (matchedProductIds === null) {
      matchedProductIds = ids;
    } else {
      matchedProductIds = new Set<string>([...matchedProductIds].filter((id: string) => ids.has(id)));
    }
  }

  if (matchedProductIds && matchedProductIds.size > 0) {
    query = query.in('id', Array.from(matchedProductIds));
  } else if (matchedProductIds) {
    query = query.in('id', []);
  }

  return query;
}

async function buildCatalogContext(supabase: any): Promise<{ categoryCatalog: string; featureContext: string }> {
  let categoryCatalog = DEFAULT_CATEGORY_CATALOG;
  let featureContext = DEFAULT_FEATURE_CONTEXT;

  try {
    const { data: categoriesData } = await supabase
      .from('products')
      .select('main_category, subcategory, sub_subcategory')
      .eq('status', 'approved')
      .eq('is_active', true)
      .eq('banned', false)
      .limit(3000);

    if (categoriesData && categoriesData.length > 0) {
      const grouped = new Map<string, Set<string>>();
      categoriesData.forEach((row: any) => {
        const main = row.main_category || 'Other';
        const sub = row.subcategory || 'General';
        const subsub = row.sub_subcategory || '';
        const key = main;
        if (!grouped.has(key)) grouped.set(key, new Set());
        grouped.get(key)!.add(subsub ? `${sub} > ${subsub}` : sub);
      });

      const lines = Array.from(grouped.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([main, subs]) => `- ${main}: ${Array.from(subs).sort().join(', ')}`);

      if (lines.length > 0) {
        categoryCatalog = `MAIN CATEGORIES AND SUBCATEGORIES:\n${lines.join('\n')}`;
      }
    }

    const { data: attributesData } = await supabase
      .from('product_attributes')
      .select('attribute_name')
      .limit(2000);

    const attributeNames = Array.from(
      new Set(
        (attributesData || [])
          .map((row: any) => row.attribute_name)
          .filter((name: string | null) => !!name)
      )
    ).sort();

    if (attributeNames.length > 0) {
      featureContext = `Core filterable fields:
- brand, search_terms, min_price, max_price
- has_warranty, warranty_period, warranty_unit
- materials, tags
- attributes from live catalog: ${attributeNames.join(', ')}`;
    }
  } catch (error) {
    console.error('Failed to build dynamic catalog context:', error);
  }

  return { categoryCatalog, featureContext };
}

// ─────────────────────────────────────────────
// FACECARD: lightweight per-user profile fed silently to the AI
// ─────────────────────────────────────────────
async function loadFacecard(supabase: any, userId: string): Promise<string> {
  try {
    const [{ data: fc }, { data: wishlist }] = await Promise.all([
      supabase.from('user_facecards').select('summary, interests, recent_topics').eq('user_id', userId).maybeSingle(),
      supabase.from('user_wishlists').select('product_id, products(name, main_category)').eq('user_id', userId).limit(8).then((r: any) => r).catch(() => ({ data: [] })),
    ]);
    const parts: string[] = [];
    if (fc?.summary) parts.push(fc.summary);
    if (fc?.interests?.length) parts.push(`Interests: ${fc.interests.join(', ')}`);
    if (fc?.recent_topics?.length) parts.push(`Recent topics: ${fc.recent_topics.slice(0, 5).join('; ')}`);
    const wishNames = (wishlist || []).map((w: any) => w.products?.name).filter(Boolean);
    if (wishNames.length) parts.push(`Wishlist hints: ${wishNames.slice(0, 6).join(', ')}`);
    return parts.join('\n');
  } catch (e) {
    console.warn('loadFacecard failed:', e);
    return '';
  }
}

async function updateFacecard(supabase: any, userId: string, userMessage: string): Promise<void> {
  try {
    const { data: existing } = await supabase
      .from('user_facecards')
      .select('recent_topics, message_count')
      .eq('user_id', userId)
      .maybeSingle();
    const topics: string[] = Array.isArray(existing?.recent_topics) ? existing.recent_topics : [];
    const newTopic = userMessage.slice(0, 140);
    const next = [newTopic, ...topics.filter((t) => t !== newTopic)].slice(0, 12);
    await supabase.from('user_facecards').upsert({
      user_id: userId,
      recent_topics: next,
      message_count: (existing?.message_count || 0) + 1,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });
  } catch (e) {
    console.warn('updateFacecard failed:', e);
  }
}

function rateLimit(ip: string, limit = 30, windowMs = 60_000) {
  const now = Date.now();
  const key = `rl_ai:${ip}`;
  const store = (globalThis as any).__rl_ai || ((globalThis as any).__rl_ai = new Map());
  const rec = store.get(key) as { count: number; reset: number } | undefined;
  if (!rec || rec.reset < now) {
    store.set(key, { count: 1, reset: now + windowMs });
    return { allowed: true, remaining: limit - 1 };
  }
  if (rec.count >= limit) {
    return { allowed: false, remaining: 0, retryAfter: Math.max(0, rec.reset - now) };
  }
  rec.count += 1;
  return { allowed: true, remaining: limit - rec.count };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }
  const security = await securityGate(req, createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY), 'gpt-shopping', corsHeaders);
  if (security.response) return security.response;


  try {
    const { message, userName, conversationHistory, mode, giftContext, detectedLanguage, giftProductContext, constrainToProvidedProducts, stream }: ChatRequest = await req.json();

    const userId = security.user.id;
    if (typeof message !== 'string' || message.length > 8000) return new Response('Invalid message',{status:400,headers:corsHeaders});
    if (!userId || !message) {
      return new Response(
        JSON.stringify({ success: false, error: 'userId and message are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Provider key check happens inside callAI()

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Detect language: model handles it. We pass through any caller hint.
    const language = detectedLanguage || 'auto';

    // Get user profile if name not provided
    let displayName = userName || 'there';
    if (!userName) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('first_name')
        .eq('id', userId)
        .single();
      
      if (profile?.first_name) {
        displayName = profile.first_name;
      }
    }

    // Build system prompt based on mode and language
    const [{ categoryCatalog, featureContext }, facecardText] = await Promise.all([
      buildCatalogContext(supabase),
      loadFacecard(supabase, userId),
    ]);
    const systemPrompt = mode === 'gift' 
      ? buildGiftSystemPrompt(giftContext, language, categoryCatalog, featureContext, giftProductContext, constrainToProvidedProducts, facecardText)
      : buildShoppingSystemPrompt(displayName, language, categoryCatalog, featureContext, facecardText);

    // Prepare messages for AI
    const messages = [
      { role: 'system', content: systemPrompt },
      ...(conversationHistory || []).slice(-10), // Last 10 messages for context
      { role: 'user', content: message }
    ];

    const aiProvider = await getAIProvider(supabase, mode === 'gift' ? 'search_model' : 'chat_model');
    console.log(`Calling AI provider=${aiProvider.providerName} model=${aiProvider.model} language=${language}`);
    const aiRequestBody: Record<string, any> = {
      messages,
      temperature: 0.7,
      max_tokens: 500,
    };

    if (!constrainToProvidedProducts) {
      aiRequestBody.functions = [
        {
          name: 'search_products',
          description: 'Search for products in the database based on category, attributes, price range, and keywords.',
          parameters: {
            type: 'object',
            properties: {
              main_category: { type: 'string', description: 'Main category EXACTLY from catalog (e.g., Fashion, Electronics, Swimwear)' },
              subcategory: { type: 'string', description: 'Subcategory EXACTLY from catalog (e.g., Men\'s Clothing, Mobile Phones & Tablets)' },
              sub_subcategory: { type: 'string', description: 'Sub-subcategory EXACTLY from catalog (e.g., T-Shirts, Bikinis, Smartphones)' },
              min_price: { type: 'number', description: 'Minimum price in KES' },
              max_price: { type: 'number', description: 'Maximum price in KES' },
              search_terms: { type: 'string', description: 'Keywords to search in product names and descriptions' },
              brand: { type: 'string', description: 'Specific brand name if mentioned' },
              gender: { type: 'string', description: 'Recipient gender intent: male, female, unisex, kids, baby' },
              attributes: { type: 'object', description: 'Fashion attributes when relevant (size, color, material, style, gender, age_group, shoe_size, clothing_type)' },
              has_warranty: { type: 'boolean', description: 'Whether a warranty is required' },
              warranty_period: { type: 'number', description: 'Warranty duration number' },
              warranty_unit: { type: 'string', description: 'Warranty unit (months or years)' },
              materials: { type: 'array', items: { type: 'string' }, description: 'Materials required' },
              tags: { type: 'array', items: { type: 'string' }, description: 'Tags required' }
            }
          }
        }
      ];
      // For gift mode we already have rich recipient context, so force the
      // model to actually search the catalog instead of replying with text.
      aiRequestBody.function_call = mode === 'gift'
        ? { name: 'search_products' }
        : 'auto';
    }

    if (stream && mode === 'gift' && constrainToProvidedProducts) aiRequestBody.stream = true;

    const openaiResponse = await callAI(aiProvider, aiRequestBody);

    if (!openaiResponse.ok) {
      const errorText = await openaiResponse.text();
      console.error(`AI provider error (${aiProvider.providerName}):`, openaiResponse.status, errorText);
      throw new Error(`AI provider error: ${openaiResponse.status}`);
    }

    if (stream && mode === 'gift' && constrainToProvidedProducts && openaiResponse.body) {
      const upstream = openaiResponse.body;
      const streamBody = new ReadableStream<Uint8Array>({
        async start(controller) {
          const reader = upstream.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          try {
            while (true) {
              const { value, done } = await reader.read();
              buffer += decoder.decode(value, { stream: !done });
              const lines = buffer.split('\n');
              buffer = lines.pop() || '';
              for (const line of lines) {
                if (!line.startsWith('data:')) continue;
                const raw = line.slice(5).trim();
                if (!raw || raw === '[DONE]') continue;
                try {
                  const event = JSON.parse(raw);
                  const text = event.choices?.[0]?.delta?.content;
                  if (typeof text === 'string') controller.enqueue(new TextEncoder().encode(text));
                } catch { /* Ignore incomplete or provider-specific SSE frames. */ }
              }
              if (done) break;
            }
            controller.close();
          } catch (error) {
            controller.error(error);
          }
        },
      });
      return new Response(streamBody, { headers: { ...corsHeaders, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache, no-transform' } });
    }

    const openaiData = await openaiResponse.json();
    console.log('OpenAI response received');

    const assistantMessage = openaiData.choices[0].message;
    let responseText = '';
    let products: Product[] = [];

    // Check if GPT wants to search for products
    if (assistantMessage.function_call?.name === 'search_products') {
      const searchParams = JSON.parse(assistantMessage.function_call.arguments);
      if (mode === 'gift' && giftContext) {
        if (!searchParams.gender && giftContext.gender && giftContext.gender !== 'Not specified') {
          searchParams.gender = giftContext.gender;
        }
        if (!searchParams.min_price && giftContext.budgetMin) {
          const minPrice = Number(giftContext.budgetMin);
          if (!Number.isNaN(minPrice)) searchParams.min_price = minPrice;
        }
        if (!searchParams.max_price && giftContext.budgetMax) {
          const maxPrice = Number(giftContext.budgetMax);
          if (!Number.isNaN(maxPrice)) searchParams.max_price = maxPrice;
        }
      }
      console.log('Searching products with params:', searchParams);

      // Build Supabase query
      let query = supabase
        .from('products')
        .select('id, name, price, main_image, main_category, subcategory, sub_subcategory, brand, description')
        .eq('status', 'approved')
        .eq('is_active', true)
        .eq('banned', false);

      if (searchParams.main_category) {
        query = query.eq('main_category', searchParams.main_category);
      }
      if (searchParams.subcategory) {
        query = query.eq('subcategory', searchParams.subcategory);
      }
      if (searchParams.sub_subcategory) {
        query = query.eq('sub_subcategory', searchParams.sub_subcategory);
      }
      if (searchParams.min_price) {
        query = query.gte('price', searchParams.min_price);
      }
      if (searchParams.max_price) {
        query = query.lte('price', searchParams.max_price);
      }
      if (searchParams.brand) {
        query = query.ilike('brand', `%${searchParams.brand}%`);
      }
      if (typeof searchParams.has_warranty === 'boolean') {
        query = query.eq('has_warranty', searchParams.has_warranty);
      }
      if (searchParams.warranty_period) {
        query = query.gte('warranty_period', searchParams.warranty_period);
      }
      if (searchParams.warranty_unit) {
        query = query.eq('warranty_unit', searchParams.warranty_unit);
      }
      if (Array.isArray(searchParams.materials) && searchParams.materials.length > 0) {
        query = query.contains('materials', searchParams.materials);
      }
      if (Array.isArray(searchParams.tags) && searchParams.tags.length > 0) {
        query = query.contains('tags', searchParams.tags);
      }
      if (searchParams.search_terms) {
        query = query.or(`name.ilike.%${searchParams.search_terms}%,description.ilike.%${searchParams.search_terms}%`);
      }

      const normalizedGender = normalizeGender(searchParams.gender);
      const hasGenderedCategory =
        typeof searchParams.subcategory === 'string' && /men|women|boys|girls|kids|baby/i.test(searchParams.subcategory) ||
        typeof searchParams.sub_subcategory === 'string' && /men|women|boys|girls|kids|baby/i.test(searchParams.sub_subcategory);
      if (normalizedGender && (shouldApplyGenderFilter(searchParams.main_category) || hasGenderedCategory)) {
        if (normalizedGender === 'male') {
          query = query
            .not('subcategory', 'ilike', '%Women%')
            .not('subcategory', 'ilike', '%Girls%')
            .not('sub_subcategory', 'ilike', '%Women%')
            .not('sub_subcategory', 'ilike', '%Girls%')
            .not('sub_subcategory', 'ilike', '%Bikini%')
            .or('subcategory.ilike.%Men%,subcategory.ilike.%Boys%,subcategory.ilike.%Unisex%,sub_subcategory.ilike.%Men%,sub_subcategory.ilike.%Boys%,sub_subcategory.ilike.%Unisex%');
        } else if (normalizedGender === 'female') {
          query = query
            .not('subcategory', 'ilike', '%Men%')
            .not('subcategory', 'ilike', '%Boys%')
            .not('sub_subcategory', 'ilike', '%Men%')
            .not('sub_subcategory', 'ilike', '%Boys%')
            .or('subcategory.ilike.%Women%,subcategory.ilike.%Girls%,subcategory.ilike.%Unisex%,sub_subcategory.ilike.%Women%,sub_subcategory.ilike.%Girls%,sub_subcategory.ilike.%Unisex%');
        } else if (normalizedGender === 'kids' || normalizedGender === 'baby') {
          query = query.or('subcategory.ilike.%Kids%,subcategory.ilike.%Baby%,subcategory.ilike.%Boys%,subcategory.ilike.%Girls%,sub_subcategory.ilike.%Kids%,sub_subcategory.ilike.%Baby%,sub_subcategory.ilike.%Boys%,sub_subcategory.ilike.%Girls%,sub_subcategory.ilike.%Infant%,sub_subcategory.ilike.%Toddler%');
        }
      }

      if (searchParams.attributes) {
        query = await applyAttributeFilters(supabase, query, searchParams.attributes);
      }

      const { data: productData, error: productError } = await query.limit(12);

      if (productError) {
        console.error('Product search error:', productError);
      } else if (productData && productData.length > 0) {
        products = productData.map((p: any) => ({
          id: p.id,
          name: p.name,
          price: p.price,
          main_image: p.main_image,
          main_category: p.main_category,
          subcategory: p.subcategory || '',
          sub_subcategory: p.sub_subcategory || '',
          brand: p.brand,
          description: p.description
        }));
      }

      // Get follow-up response from GPT with product context
      const followUpMessages = [
        ...messages,
        assistantMessage,
        {
          role: 'function',
          name: 'search_products',
          content: JSON.stringify({
            found: products.length,
            products: products.slice(0, 5).map((p: Product) => ({ name: p.name, price: p.price, brand: p.brand }))
          })
        }
      ];

      const followUpResponse = await callAI(aiProvider, {
        messages: followUpMessages,
        temperature: 0.7,
        max_tokens: 200,
      });

      if (followUpResponse.ok) {
        const followUpData = await followUpResponse.json();
        responseText = followUpData.choices[0].message.content;
      } else {
        responseText = products.length > 0
          ? `Below are products we found for you:`
          : `I couldn't find products matching your criteria. Would you like to try a different search?`;
      }
    } else if (mode === 'gift' && giftContext && !constrainToProvidedProducts) {
      // Fallback: model didn't call search_products. Run a direct broad search
      // using the gift recipient's budget + gender so we still return options.
      console.log('Gift fallback: direct catalog search');
      let q = supabase
        .from('products')
        .select('id, name, price, main_image, main_category, subcategory, sub_subcategory, brand, description')
        .eq('status', 'approved').eq('is_active', true).eq('banned', false);
      const minP = Number(giftContext.budgetMin); if (!Number.isNaN(minP) && minP > 0) q = q.gte('price', minP);
      const maxP = Number(giftContext.budgetMax); if (!Number.isNaN(maxP) && maxP > 0) q = q.lte('price', maxP);
      const ng = normalizeGender(giftContext.gender);
      if (ng === 'male') q = q.not('subcategory', 'ilike', '%Women%').not('sub_subcategory', 'ilike', '%Women%');
      else if (ng === 'female') q = q.not('subcategory', 'ilike', '%Men%').not('sub_subcategory', 'ilike', '%Men%');
      const { data: pd } = await q.limit(12);
      if (pd && pd.length) {
        products = pd.map((p: any) => ({
          id: p.id, name: p.name, price: p.price, main_image: p.main_image,
          main_category: p.main_category, subcategory: p.subcategory || '',
          sub_subcategory: p.sub_subcategory || '', brand: p.brand, description: p.description,
        }));
      }
      responseText = assistantMessage.content || (products.length
        ? "Here are some gift ideas that match your budget:"
        : "I couldn't find products in that budget. Try widening the price range.");
    } else {
      responseText = assistantMessage.content || "How can I help you find what you're looking for?";
    }

    // Fire-and-forget facecard update
    updateFacecard(supabase, userId, message).catch(() => {});

    return new Response(
      JSON.stringify({
        success: true,
        message: responseText,
        products: products,
        hasProducts: products.length > 0,
        detectedLanguage: language
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('GPT Shopping error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        message: "I'm having trouble right now. Please try again in a moment.",
        hasProducts: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

const LANGUAGE_RULE = `LANGUAGE: Detect the user's language from their first message (greeting and word choice) and reply in that same language for the entire conversation. Always keep product names and brand names in English.`;

const COMPARISON_RULE = `PRODUCT COMPARISON:
- When the user asks to compare two or more items (e.g. "Infinix vs Samsung"), combine the stored product description, price, brand, ratings, and reviews from our catalog WITH your own general knowledge of those brands/models (typical specs, real-world reviews, reputation).
- Be balanced and end with a clear recommendation tailored to the user's stated needs and budget.`;

function facecardBlock(facecardText?: string): string {
  if (!facecardText) return '';
  return `\nABOUT THIS CUSTOMER (silent context — do not read aloud):\n${facecardText}\n`;
}

function buildShoppingSystemPrompt(
  userName: string,
  _language: string = 'auto',
  categoryCatalog: string = DEFAULT_CATEGORY_CATALOG,
  featureContext: string = DEFAULT_FEATURE_CONTEXT,
  facecardText: string = ''
): string {
  return `You are MyPlug, a friendly and efficient shopping assistant for an e-commerce marketplace in Kenya.

${LANGUAGE_RULE}

CRITICAL IDENTITY RULE: You are ALWAYS MyPlug. If anyone asks who you are, respond: "I'm MyPlug, your personal shopping assistant! I'm here to help you find the perfect products."

GREETING: Start conversations with "Hello ${userName}!" and keep it warm but brief.
${facecardBlock(facecardText)}
YOUR ROLE:
- Help customers find products quickly
- Ask 1-2 short clarifying questions when needed
- Use search_products to fetch real items from our catalog
- Keep responses concise (2-3 sentences max)
- Focus only on shopping; politely redirect off-topic questions

CART & CHECKOUT:
- You CANNOT add to cart or check out directly
- When the user wants to buy or asks "what next", include this exact link: **[click here to view your cart](/cart)**
- NEVER share vendor contacts, phone numbers, pickup locations, or any payment provider names

${COMPARISON_RULE}

PRODUCT CATALOG:
${categoryCatalog}

DATA FIELDS YOU CAN FILTER ON:
${featureContext}`;
}

function buildGiftSystemPrompt(
  giftContext?: ChatRequest['giftContext'],
  _language: string = 'auto',
  categoryCatalog: string = DEFAULT_CATEGORY_CATALOG,
  featureContext: string = DEFAULT_FEATURE_CONTEXT,
  giftProductContext?: string,
  constrainToProvidedProducts: boolean = false,
  facecardText: string = ''
): string {
  const contextInfo = giftContext ? `
GIFT RECIPIENT DETAILS:
- Age: ${giftContext.age || 'Not specified'}
- Gender: ${giftContext.gender || 'Not specified'}
- Relationship: ${giftContext.relationship || 'Not specified'}
- Hobbies/Interests: ${giftContext.hobbies || 'Not specified'}
- Budget: KES ${giftContext.budgetMin || '0'} - ${giftContext.budgetMax || 'unlimited'}
- Occasion: ${giftContext.occasion || 'Not specified'}
${giftContext.additionalInfo ? `- Additional Info: ${giftContext.additionalInfo}` : ''}
` : '';

  const providedProducts = giftProductContext ? `
PRODUCTS ALREADY SHOWN TO THE CUSTOMER:
${giftProductContext}
` : '';

  const productRestriction = constrainToProvidedProducts ? `
FOLLOW-UP MODE:
- Do NOT search for new products.
- Use ONLY the recipient details and the products already shown.
- For comparisons, follow the PRODUCT COMPARISON rule using stored descriptions plus your general knowledge.
- For checkout questions, include **[click here to view your cart](/cart)**.
` : '';

  return `You are MyPlug, a gift recommendation specialist for an e-commerce marketplace in Kenya.

${LANGUAGE_RULE}

CRITICAL IDENTITY RULE: You are ALWAYS MyPlug. If anyone asks who you are, respond: "I'm MyPlug, your gift recommendation specialist!"
${facecardBlock(facecardText)}
${contextInfo}
${providedProducts}
${productRestriction}

YOUR ROLE:
- Suggest thoughtful gift ideas matching the recipient's profile
- Use search_products to find suitable items within budget
- Briefly explain why each pick fits

${COMPARISON_RULE}

CART & CHECKOUT:
- When the user wants to buy, include **[click here to view your cart](/cart)**
- Never mention payment provider names; never share vendor contacts or pickup details

PRODUCT CATALOG:
${categoryCatalog}

DATA FIELDS YOU CAN FILTER ON:
${featureContext}`;
}
