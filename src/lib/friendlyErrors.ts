/**
 * Translates raw database, Supabase, Auth, Storage, and network errors
 * into clear, friendly messages for everyday customers and vendors.
 */

export type FriendlyErrorContext =
  | "delete_product"
  | "save_product"
  | "checkout"
  | "auth"
  | "upload"
  | "order"
  | "profile"
  | "general";

const TECHNICAL_JARGON_PATTERN =
  /\b(violates|foreign key|constraint|relation\s+"|column\s+"|syntax error|pgrst\d*|sqlstate|row-level security|rls|permission denied for|typeerror|referenceerror|cannot read properties|unexpected token|json object requested|edge function|non-2xx|functionshttperror|functionsfetcheerror|duplicate key value|null value in column|invalid input syntax|schema\s+"|trigger|postgres|supabase|status code 5\d\d|http 5\d\d|err_network|econnrefused|abortError)\b/i;

function extractRawMessage(error: unknown): { message: string; code: string; details: string } {
  if (!error) return { message: "", code: "", details: "" };
  if (typeof error === "string") return { message: error.trim(), code: "", details: "" };

  const errObj = error as Record<string, any>;
  const message = String(errObj.message || errObj.error_description || errObj.error || "").trim();
  const code = String(errObj.code || errObj.status || "").trim();
  const details = String(errObj.details || errObj.hint || "").trim();
  return { message, code, details };
}

export function getFriendlyErrorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again in a moment.",
  context: FriendlyErrorContext = "general"
): string {
  const { message, code, details } = extractRawMessage(error);
  const combined = `${code} ${message} ${details}`.toLowerCase();

  if (!message && !code) return fallback;

  // 1. Foreign key constraint violations (23503) — e.g. deleting a product with existing orders
  if (code === "23503" || combined.includes("foreign key") || combined.includes("still referenced")) {
    if (
      context === "delete_product" ||
      combined.includes("order_items") ||
      combined.includes("orders")
    ) {
      return "This product already has a customer order and cannot be deleted. You can mark it out of stock or hide it instead.";
    }
    if (combined.includes("cart_items") || combined.includes("wishlist")) {
      return "This product is currently in a customer's cart or wishlist and cannot be deleted right now.";
    }
    if (combined.includes("deliveries") || combined.includes("shipment")) {
      return "This item is linked to an active delivery and cannot be deleted right now.";
    }
    return "This item is linked to existing records and cannot be deleted right now.";
  }

  // 2. Duplicate / unique constraint violations (23505)
  if (
    code === "23505" ||
    combined.includes("duplicate key") ||
    combined.includes("already exists") ||
    combined.includes("unique constraint")
  ) {
    if (combined.includes("sku")) {
      return "A product with this SKU already exists. Please use a different SKU.";
    }
    if (combined.includes("email")) {
      return "An account with this email already exists. Try signing in instead.";
    }
    if (combined.includes("phone")) {
      return "This phone number is already registered. Please check it or sign in.";
    }
    if (combined.includes("promo") || combined.includes("code")) {
      return "This promo code is already in use. Please choose a different code.";
    }
    return "This entry already exists. Please check your details and try again.";
  }

  // 3. Missing required field / invalid input (23502, 22P02, 23514)
  if (code === "23502" || combined.includes("null value in column")) {
    return "Please fill in all required fields before continuing.";
  }
  if (code === "22P02" || combined.includes("invalid input syntax")) {
    return "Some of the details entered don't look right. Please double-check your inputs and try again.";
  }
  if (code === "23514" || combined.includes("violates check constraint")) {
    return "One of the values you entered isn't allowed. Please check your details and try again.";
  }

  // 4. Auth & session errors
  if (combined.includes("invalid login credentials")) {
    return "Incorrect email or password. Please check your details and try again.";
  }
  if (combined.includes("email not confirmed")) {
    return "Please verify your email address using the link we sent to your inbox before signing in.";
  }
  if (combined.includes("user already registered")) {
    return "An account with this email already exists. Try signing in instead.";
  }
  if (combined.includes("new password should be different") || combined.includes("same_password")) {
    return "Please choose a new password that is different from your current one.";
  }
  if (combined.includes("password should be at least") || combined.includes("weak_password")) {
    return "Please choose a stronger password with at least 8 characters.";
  }
  if (
    combined.includes("token has expired") ||
    combined.includes("otp_expired") ||
    combined.includes("invalid or has expired")
  ) {
    return "This verification code or link has expired. Please request a new one.";
  }
  if (
    combined.includes("rate limit") ||
    combined.includes("too many requests") ||
    combined.includes("for security purposes, you can only request this after") ||
    code === "429"
  ) {
    return "Too many attempts right now. Please wait a minute and try again.";
  }
  if (
    combined.includes("jwt expired") ||
    combined.includes("not authenticated") ||
    combined.includes("refresh_token_not_found") ||
    code === "PGRST301"
  ) {
    return "Your session has expired. Please sign in again to continue.";
  }

  // 5. Permission / RLS errors (42501)
  if (
    code === "42501" ||
    combined.includes("row-level security") ||
    combined.includes("permission denied") ||
    combined.includes("not authorized")
  ) {
    return "You don't have permission to do that right now. Please sign in again or contact support if this continues.";
  }

  // 6. Storage / file upload errors
  if (
    combined.includes("payload too large") ||
    combined.includes("exceeded the maximum allowed size") ||
    combined.includes("file size")
  ) {
    return "That file is too large. Please upload a smaller image (under 5 MB).";
  }
  if (combined.includes("mime type") || combined.includes("unsupported file")) {
    return "This file type isn't supported. Please upload a JPG, PNG, or WebP image.";
  }
  if (combined.includes("bucket not found")) {
    return "Image uploads are temporarily unavailable. Please try again shortly.";
  }

  // 7. Network / timeout / edge function errors
  if (
    combined.includes("failed to fetch") ||
    combined.includes("networkerror") ||
    combined.includes("load failed") ||
    combined.includes("err_network") ||
    combined.includes("network request failed")
  ) {
    return "Couldn't connect to MyPlug. Please check your internet connection and try again.";
  }
  if (combined.includes("aborterror") || combined.includes("timed out") || combined.includes("timeout")) {
    return "That took longer than expected. Please check your connection and try again.";
  }
  if (
    combined.includes("edge function") ||
    combined.includes("non-2xx") ||
    combined.includes("functionshttperror") ||
    combined.includes("functionsfetcheerror")
  ) {
    if (context === "checkout") {
      return "We couldn't complete your checkout right now. Please try again or choose another payment method.";
    }
    return "We couldn't complete that request right now. Please try again in a moment.";
  }

  // 8. Missing record (PGRST116)
  if (code === "PGRST116" || combined.includes("json object requested, multiple (or no) rows")) {
    return "We couldn't find what you were looking for. It may have been moved or removed.";
  }

  // 9. Missing column / schema mismatch (42703)
  if (code === "42703" || combined.includes("does not exist")) {
    return fallback;
  }

  // 10. Final safety net: never leak raw technical jargon to end users
  if (TECHNICAL_JARGON_PATTERN.test(message)) {
    return fallback;
  }

  // Message is already clean, readable human text
  return message;
}
