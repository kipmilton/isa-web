import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const jsonResponse = (body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const cleanText = (value: unknown): string => {
  if (!value) return "";
  return String(value)
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
};

const toNumber = (value: unknown): number => {
  const numberValue = Number.parseFloat(String(value ?? "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(numberValue) ? numberValue : 0;
};

const normalizeStoreUrl = (storeUrl: unknown): URL => {
  if (!storeUrl || typeof storeUrl !== "string") {
    throw new Error("Enter a valid WooCommerce store URL.");
  }

  let url: URL;
  try {
    url = new URL(storeUrl.trim());
  } catch {
    throw new Error("Enter a valid WooCommerce store URL, for example https://example.com.");
  }

  if (url.protocol !== "https:") {
    throw new Error("WooCommerce imports require a secure HTTPS store URL.");
  }

  const hostname = url.hostname.toLowerCase();
  if (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "0.0.0.0" ||
    hostname.startsWith("10.") ||
    hostname.startsWith("192.168.") ||
    hostname.startsWith("169.254.") ||
    /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(hostname)
  ) {
    throw new Error("Private or loopback network store URLs are not allowed.");
  }

  url.hash = "";
  url.search = "";
  url.pathname = url.pathname.replace(/\/+$/, "");
  return url;
};

const normalizeWooProduct = (product: Record<string, any>) => {
  const images = Array.isArray(product.images)
    ? product.images.map((image: any) => image?.src).filter(Boolean)
    : [];
  const categories = Array.isArray(product.categories)
    ? product.categories.map((category: any) => category?.name).filter(Boolean)
    : [];
  const tags = Array.isArray(product.tags)
    ? product.tags.map((tag: any) => tag?.name).filter(Boolean)
    : [];
  const attributes = Array.isArray(product.attributes)
    ? Object.fromEntries(product.attributes.map((attribute: any) => [
      attribute?.name || "Attribute",
      Array.isArray(attribute?.options) ? attribute.options.join(", ") : attribute?.option || "",
    ]))
    : {};

  return {
    name: cleanText(product.name) || "Unnamed Product",
    description: cleanText(product.description || product.short_description),
    price: toNumber(product.regular_price || product.price),
    discount_price: product.sale_price ? toNumber(product.sale_price) : null,
    currency: "KES",
    sku: product.sku || "",
    stock: Number.isFinite(product.stock_quantity) ? product.stock_quantity : 0,
    brand: "",
    condition: "new",
    category: categories[0] || "",
    subcategory: categories[1] || "",
    sub_subcategory: categories[2] || "",
    main_image: images[0] || "",
    image_url: images[0] || "",
    images,
    tags,
    features: [],
    specifications: {
      type: product.type || "",
      weight: product.weight || "",
      dimensions: product.dimensions || {},
      permalink: product.permalink || "",
    },
    attributes,
    weight_kg: toNumber(product.weight) || null,
    length_cm: toNumber(product.dimensions?.length) || null,
    width_cm: toNumber(product.dimensions?.width) || null,
    height_cm: toNumber(product.dimensions?.height) || null,
    barcode: "",
    source_url: product.permalink || "",
    woo_id: product.id,
  };
};

const friendlyWooError = (status: number, payload: unknown): string => {
  const message = typeof payload === "object" && payload !== null && "message" in payload
    ? cleanText((payload as { message?: unknown }).message)
    : "";

  if (status === 401 || status === 403) {
    return "Authentication failed. Check the WooCommerce consumer key and consumer secret.";
  }
  if (status === 404) {
    return "WooCommerce API was not found. Confirm the store is running WooCommerce and the REST API is enabled.";
  }
  if (status >= 500) {
    return "The store could not complete the WooCommerce API request. Try again later or ask the store admin to check server restrictions.";
  }
  return message || `WooCommerce API returned ${status}. Check the store URL and API credentials.`;
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Use POST to fetch WooCommerce products." });
  }

  try {
    const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    if (!token) {
      return jsonResponse({ error: "Authentication required to import products." }, 401);
    }
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);
    const { data: { user }, error: authErr } = await supabaseAdmin.auth.getUser(token);
    if (authErr || !user) {
      return jsonResponse({ error: "Invalid session. Please sign in again." }, 401);
    }

    const body = await req.json();
    const storeUrl = normalizeStoreUrl(body?.storeUrl);
    const consumerKey = typeof body?.consumerKey === "string" ? body.consumerKey.trim() : "";
    const consumerSecret = typeof body?.consumerSecret === "string" ? body.consumerSecret.trim() : "";

    if (!consumerKey || !consumerSecret) {
      return jsonResponse({ error: "Enter both the WooCommerce consumer key and consumer secret." });
    }

    const productsUrl = new URL(`${storeUrl.origin}${storeUrl.pathname}/wp-json/wc/v3/products`);
    productsUrl.searchParams.set("per_page", "100");
    productsUrl.searchParams.set("status", "any");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);

    let response: Response;
    try {
      response = await fetch(productsUrl.toString(), {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Basic ${btoa(`${consumerKey}:${consumerSecret}`)}`,
          "User-Agent": "MyPlug WooCommerce Importer",
        },
        signal: controller.signal,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return jsonResponse({ error: "The WooCommerce store took too long to respond. Try again later." });
      }
      return jsonResponse({ error: "Could not connect to that WooCommerce store. Check the store URL and server availability." });
    } finally {
      clearTimeout(timeout);
    }

    const contentType = response.headers.get("content-type") || "";
    let payload: unknown = null;
    if (contentType.toLowerCase().includes("application/json")) {
      try {
        payload = await response.json();
      } catch {
        return jsonResponse({ error: "WooCommerce returned an invalid JSON response." });
      }
    } else {
      return jsonResponse({ error: "That store did not return WooCommerce JSON. Confirm WooCommerce and its REST API are enabled." });
    }

    if (!response.ok) {
      return jsonResponse({ error: friendlyWooError(response.status, payload) });
    }

    if (!Array.isArray(payload)) {
      return jsonResponse({ error: "WooCommerce returned an unexpected product response." });
    }

    return jsonResponse({
      products: payload.map((product) => normalizeWooProduct(product as Record<string, any>)),
    });
  } catch (error) {
    return jsonResponse({
      error: error instanceof Error ? error.message : "WooCommerce import failed. Check the store URL and credentials.",
    });
  }
});
