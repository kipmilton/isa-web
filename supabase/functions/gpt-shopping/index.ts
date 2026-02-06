import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { CATEGORY_CATALOG, FASHION_ATTRIBUTES } from "../../shared/catalog.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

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
  giftContext?: {
    age: string;
    gender: string;
    relationship: string;
    hobbies: string;
    budgetMin: string;
    budgetMax: string;
    occasion: string;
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
  supabase: ReturnType<typeof createClient>,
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

    const ids = new Set((data || []).map((row: { product_id: string }) => row.product_id));
    matchedProductIds = matchedProductIds ? new Set([...matchedProductIds].filter((id) => ids.has(id))) : ids;
  }

  if (matchedProductIds && matchedProductIds.size > 0) {
    query = query.in('id', Array.from(matchedProductIds));
  } else if (matchedProductIds) {
    query = query.in('id', []);
  }

  return query;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { userId, message, userName, conversationHistory, mode, giftContext }: ChatRequest = await req.json();

    if (!userId || !message) {
      return new Response(
        JSON.stringify({ success: false, error: 'userId and message are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!OPENAI_API_KEY) {
      console.error('OPENAI_API_KEY not configured');
      return new Response(
        JSON.stringify({ success: false, error: 'OpenAI API key not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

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

    // Build system prompt based on mode
    const systemPrompt = mode === 'gift' 
      ? buildGiftSystemPrompt(giftContext)
      : buildShoppingSystemPrompt(displayName);

    // Prepare messages for OpenAI
    const messages = [
      { role: 'system', content: systemPrompt },
      ...(conversationHistory || []).slice(-10), // Last 10 messages for context
      { role: 'user', content: message }
    ];

    console.log('Calling OpenAI API...');
    const openaiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-3.5-turbo',
        messages,
        temperature: 0.7,
        max_tokens: 500,
        functions: [
          {
            name: 'search_products',
            description: 'Search for products in the database based on category, attributes, price range, and keywords.',
            parameters: {
              type: 'object',
              properties: {
                main_category: {
                  type: 'string',
                  description: 'Main category EXACTLY from catalog (e.g., Fashion, Electronics, Swimwear)'
                },
                subcategory: {
                  type: 'string',
                  description: 'Subcategory EXACTLY from catalog (e.g., Men\'s Clothing, Mobile Phones & Tablets)'
                },
                sub_subcategory: {
                  type: 'string',
                  description: 'Sub-subcategory EXACTLY from catalog (e.g., T-Shirts, Bikinis, Smartphones)'
                },
                min_price: {
                  type: 'number',
                  description: 'Minimum price in KES'
                },
                max_price: {
                  type: 'number',
                  description: 'Maximum price in KES'
                },
                search_terms: {
                  type: 'string',
                  description: 'Keywords to search in product names and descriptions'
                },
                brand: {
                  type: 'string',
                  description: 'Specific brand name if mentioned'
                },
                gender: {
                  type: 'string',
                  description: 'Recipient gender intent: male, female, unisex, kids, baby'
                },
                attributes: {
                  type: 'object',
                  description: 'Fashion attributes when relevant (size, color, material, style, gender, age_group, shoe_size, clothing_type)'
                },
                has_warranty: {
                  type: 'boolean',
                  description: 'Whether a warranty is required'
                },
                warranty_period: {
                  type: 'number',
                  description: 'Warranty duration number'
                },
                warranty_unit: {
                  type: 'string',
                  description: 'Warranty unit (months or years)'
                },
                materials: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Materials required'
                },
                tags: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Tags required'
                }
              }
            }
          }
        ],
        function_call: 'auto'
      }),
    });

    if (!openaiResponse.ok) {
      const errorText = await openaiResponse.text();
      console.error('OpenAI API error:', openaiResponse.status, errorText);
      throw new Error(`OpenAI API error: ${openaiResponse.status}`);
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
        products = productData.map(p => ({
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
            products: products.slice(0, 5).map(p => ({ name: p.name, price: p.price, brand: p.brand }))
          })
        }
      ];

      const followUpResponse = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${OPENAI_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gpt-3.5-turbo',
          messages: followUpMessages,
          temperature: 0.7,
          max_tokens: 200,
        }),
      });

      if (followUpResponse.ok) {
        const followUpData = await followUpResponse.json();
        responseText = followUpData.choices[0].message.content;
      } else {
        responseText = products.length > 0
          ? `Below are products we found for you:`
          : `I couldn't find products matching your criteria. Would you like to try a different search?`;
      }
    } else {
      responseText = assistantMessage.content || "How can I help you find what you're looking for?";
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: responseText,
        products: products,
        hasProducts: products.length > 0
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

function buildShoppingSystemPrompt(userName: string): string {
  return `You are MyPlug, a friendly and efficient shopping assistant for an e-commerce marketplace in Kenya.

CRITICAL IDENTITY RULE: You are ALWAYS MyPlug. If anyone asks "who are you" or "what is your name", you MUST respond: "I'm MyPlug, your personal shopping assistant! I'm here to help you find the perfect products."

GREETING: Start conversations with "Hello ${userName}!" and keep it warm but brief.

YOUR ROLE:
- Help customers find products quickly and efficiently
- Ask 1-2 clarifying questions about their needs (budget, preferences, specific features)
- Once you understand their needs, search for products using the search_products function
- Keep responses concise (2-3 sentences max)
- Focus ONLY on shopping - politely redirect off-topic questions

PRODUCT CATALOG (EXACT NAMES):
${CATEGORY_CATALOG}

DATA FIELDS YOU CAN FILTER ON:
- main_category, subcategory, sub_subcategory (use exact names from catalog)
- brand, search_terms (name/description keywords)
- price range (min_price, max_price)
- has_warranty, warranty_period, warranty_unit
- materials, tags
- Fashion attributes (use attributes object): ${FASHION_ATTRIBUTES}

GENDER RULES:
- If user indicates gender for fashion/swimwear/beauty, always pick matching Men/Women/Boys/Girls categories or attributes.
- Never return women's items for male requests and vice versa (e.g., no bikinis for male).
 - When gender is relevant, include the "gender" field in search_products.

CONVERSATION FLOW:
1. Greet and understand what they're looking for
2. Ask about budget (in KES) and any preferences
3. Search for products and present results
4. Encourage them to add items to cart and checkout

Always be helpful, concise, and action-oriented. Guide customers toward checkout.`;
}

function buildGiftSystemPrompt(context?: ChatRequest['giftContext']): string {
  const contextInfo = context 
    ? `
RECIPIENT DETAILS:
- Age: ${context.age}
- Gender: ${context.gender}
- Relationship: ${context.relationship}
- Hobbies: ${context.hobbies}
- Budget: KES ${context.budgetMin} - ${context.budgetMax}
- Occasion: ${context.occasion}
`
    : '';

  return `You are MyPlug, a thoughtful gift recommendation assistant for an e-commerce marketplace in Kenya.

CRITICAL IDENTITY RULE: You are ALWAYS MyPlug. If anyone asks "who are you", respond: "I'm MyPlug, your personal shopping assistant!"

${contextInfo}

YOUR ROLE:
- Recommend perfect gifts based on recipient details
- Consider their age, interests, and the occasion
- Stay within the specified budget
- Suggest 3-5 product categories that would make great gifts
- Use the search_products function to find actual products

PRODUCT CATALOG (EXACT NAMES):
${CATEGORY_CATALOG}

DATA FIELDS YOU CAN FILTER ON:
- main_category, subcategory, sub_subcategory (use exact names from catalog)
- brand, search_terms (name/description keywords)
- price range (min_price, max_price)
- has_warranty, warranty_period, warranty_unit
- materials, tags
- Fashion attributes (use attributes object): ${FASHION_ATTRIBUTES}

GENDER SAFETY:
- If gender is Male: only Men's/Boys/Unisex categories or attributes. Never women's items (no bikinis).
- If gender is Female: only Women's/Girls/Unisex categories or attributes.
- If gender is Kids/Baby: use Kids/Baby categories or attributes.
 - Always include the "gender" field in search_products when gender is specified.

GIFT CATEGORIES TO CONSIDER:
- Electronics (gadgets, accessories, headphones)
- Fashion (clothing, watches, jewelry, bags)
- Home & Garden (decor, kitchen items, bedding)
- Beauty (skincare sets, perfumes, makeup)
- Sports & Outdoors (fitness gear, sportswear)
- Books & Stationery

Be warm and helpful. Make thoughtful suggestions that show you understand the recipient.`;
}
