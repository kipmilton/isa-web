/**
 * Translates technical database, PostgREST, and server errors into friendly,
 * actionable human messages for vendors and customers.
 */
export function formatUserFriendlyError(error: any): string {
  if (!error) return "An unexpected issue occurred. Kindly try again.";

  const raw = typeof error === 'string'
    ? error
    : (error.message || error.error_description || error.details || error.hint || JSON.stringify(error));

  const lower = raw.toLowerCase();

  // Package Measurements (Weight, Length, Width, Height)
  if (lower.includes('column "weight_kg"') || lower.includes('column weight_kg')) {
    return "Package weight is missing. Kindly enter the weight of the packaged product in kg (e.g. 0.45 kg).";
  }
  if (lower.includes('column "length_cm"') || lower.includes('column length_cm')) {
    return "Package length is missing. Kindly enter the box length in cm (e.g. 19 cm).";
  }
  if (lower.includes('column "width_cm"') || lower.includes('column width_cm')) {
    return "Package width is missing. Kindly enter the box width in cm (e.g. 10 cm).";
  }
  if (lower.includes('column "height_cm"') || lower.includes('column height_cm')) {
    return "Package height is missing. Kindly enter the box height in cm (e.g. 3.5 cm).";
  }

  // Dimensions & Weight Check Constraints (> 0)
  if (lower.includes('weight_kg_check')) {
    return "Package weight must be greater than zero kg.";
  }
  if (lower.includes('length_cm_check') || lower.includes('width_cm_check') || lower.includes('height_cm_check')) {
    return "Package dimensions (length, width, height) must all be greater than zero cm.";
  }

  // Name & Description
  if (lower.includes('column "name"') || lower.includes('name is required')) {
    return "Product name is missing. Kindly enter a title for your product.";
  }
  if (lower.includes('column "description"') || lower.includes('description is too short')) {
    return "Product description is missing or too short. Kindly write at least 10 characters.";
  }

  // Price & Stock
  if (lower.includes('price_check') || lower.includes('price must be greater')) {
    return "Selling price must be greater than zero KES.";
  }
  if (lower.includes('column "price"')) {
    return "Selling price is missing. Kindly enter a valid price.";
  }
  if (lower.includes('column "stock_quantity"') || lower.includes('column "stock"')) {
    return "Stock quantity is missing. Kindly specify how many units are available.";
  }

  // Category & Condition
  if (lower.includes('column "category"') || lower.includes('column "main_category"') || lower.includes('category is required')) {
    return "Main category is missing. Kindly select a category for this product.";
  }
  if (lower.includes('condition') && lower.includes('required')) {
    return "Product condition is required for electronics. Kindly select whether it is Brand New or Refurbished.";
  }

  // Images
  if (lower.includes('main image is required') || lower.includes('image required') || lower.includes('at least 1 image')) {
    return "Product image is missing. Kindly upload or add at least one product photo.";
  }

  // Schema Cache / PostgREST column missing
  if (lower.includes('schema cache') || (lower.includes('could not find the') && lower.includes('column'))) {
    return "The system is updating. Kindly refresh your page and try again.";
  }

  // Unique constraint / SKU
  if (lower.includes('sku') && (lower.includes('duplicate key') || lower.includes('unique'))) {
    return "A product with this SKU code already exists. Kindly enter a unique SKU.";
  }

  // Permissions / Auth
  if (lower.includes('permission denied') || lower.includes('row-level security') || lower.includes('jwt expired')) {
    return "Your login session has expired. Kindly refresh the page or sign in again.";
  }

  // Network / Fetch
  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('network request failed')) {
    return "Unable to connect to the server. Kindly check your internet connection.";
  }

  // Generic Not-Null fallback
  if (lower.includes('violates not-null constraint')) {
    const colMatch = raw.match(/column "([^"]+)"/i);
    const colName = colMatch ? colMatch[1].replace(/_/g, ' ') : 'A required field';
    return `Kindly fill in "${colName}". This part is required.`;
  }

  // Generic Check constraint fallback
  if (lower.includes('violates check constraint')) {
    return "One of the numbers entered is invalid. Kindly ensure prices, stock, and measurements are greater than zero.";
  }

  return raw;
}
