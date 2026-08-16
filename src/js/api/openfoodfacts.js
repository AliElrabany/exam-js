/**
 * OpenFoodFactsApi
 * Thin OOP wrapper around the free, public Open Food Facts API (no key required).
 * Powers the Product Scanner page: search-by-name + barcode lookup.
 * https://world.openfoodfacts.org/data
 */
const SEARCH_URL = "https://world.openfoodfacts.org/cgi/search.pl";
const PRODUCT_URL = "https://world.openfoodfacts.org/api/v2/product";

export class OpenFoodFactsApi {
  /** Search products by free-text name. */
  static async searchByName(query, pageSize = 24) {
    const params = new URLSearchParams({
      search_terms: query,
      search_simple: "1",
      action: "process",
      json: "1",
      page_size: String(pageSize),
    });
    const res = await fetch(`${SEARCH_URL}?${params.toString()}`);
    if (!res.ok) throw new Error(`OpenFoodFacts search failed (${res.status})`);
    const data = await res.json();
    return (data.products || []).filter((p) => p.product_name);
  }

  /** Look up a single product by its barcode. */
  static async getByBarcode(barcode) {
    const res = await fetch(`${PRODUCT_URL}/${encodeURIComponent(barcode)}.json`);
    if (!res.ok) throw new Error(`OpenFoodFacts lookup failed (${res.status})`);
    const data = await res.json();
    if (data.status !== 1 || !data.product) return null;
    return data.product;
  }

  /** Search products by a loose category keyword (Snacks, Beverages, ...). */
  static async searchByCategory(category, pageSize = 24) {
    const params = new URLSearchParams({
      tagtype_0: "categories",
      tag_contains_0: "contains",
      tag_0: category,
      action: "process",
      json: "1",
      page_size: String(pageSize),
    });
    const res = await fetch(`${SEARCH_URL}?${params.toString()}`);
    if (!res.ok) throw new Error(`OpenFoodFacts category search failed (${res.status})`);
    const data = await res.json();
    return (data.products || []).filter((p) => p.product_name);
  }

  /** Normalizes a raw OFF product into the flat shape the UI renders. */
  static normalizeProduct(product) {
    const n = product.nutriments || {};
    return {
      barcode: product.code || product._id || "",
      name: product.product_name || product.product_name_en || "Unknown product",
      brand: (product.brands || "").split(",")[0].trim() || "Unknown brand",
      image:
        product.image_front_small_url ||
        product.image_front_url ||
        product.image_url ||
        "",
      quantity: product.quantity || "",
      nutriScore: (product.nutriscore_grade || product.nutrition_grades || "").toLowerCase(),
      novaGroup: product.nova_group || null,
      caloriesPer100g: Math.round(n["energy-kcal_100g"] ?? n["energy-kcal"] ?? 0),
      proteinPer100g: round1(n.proteins_100g),
      carbsPer100g: round1(n.carbohydrates_100g),
      fatPer100g: round1(n.fat_100g),
      sugarPer100g: round1(n.sugars_100g),
      fiberPer100g: round1(n.fiber_100g),
      categories: (product.categories || "").split(",").map((c) => c.trim()).filter(Boolean),
    };
  }
}

function round1(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n * 10) / 10 : 0;
}
