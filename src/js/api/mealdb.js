/**
 * MealDBApi
 * Thin OOP wrapper around TheMealDB public API (no key required).
 * https://www.themealdb.com/api.php
 */
const BASE_URL = "https://www.themealdb.com/api/json/v1/1";

export class MealDBApi {
  /** @private */
  static async _get(endpoint) {
    const res = await fetch(`${BASE_URL}${endpoint}`);
    if (!res.ok) {
      throw new Error(`MealDB request failed (${res.status}) for ${endpoint}`);
    }
    return res.json();
  }

  /** Get all meal categories (with description + thumbnail). */
  static async getCategories() {
    const data = await this._get("/categories.php");
    return data.categories || [];
  }

  /** Get the full list of cuisine areas, e.g. ["Egyptian", "Italian", ...]. */
  static async getAreas() {
    const data = await this._get("/list.php?a=list");
    return (data.meals || []).map((m) => m.strArea).filter(Boolean);
  }

  /**
   * Full-detail search by meal name.
   * search.php?s= returns complete meal objects (ingredients, instructions, area, category...).
   */
  static async searchByName(query) {
    const data = await this._get(`/search.php?s=${encodeURIComponent(query)}`);
    return data.meals || [];
  }

  /**
   * Full-detail search by first letter. Useful for building a home-page feed,
   * since (unlike filter.php) it returns complete meal objects in one call.
   */
  static async searchByFirstLetter(letter) {
    const data = await this._get(`/search.php?f=${encodeURIComponent(letter)}`);
    return data.meals || [];
  }

  /** Partial results (id, name, thumb only) filtered by category. */
  static async filterByCategory(category) {
    const data = await this._get(`/filter.php?c=${encodeURIComponent(category)}`);
    return data.meals || [];
  }

  /** Partial results (id, name, thumb only) filtered by cuisine/area. */
  static async filterByArea(area) {
    const data = await this._get(`/filter.php?a=${encodeURIComponent(area)}`);
    return data.meals || [];
  }

  /** Full meal detail by id. */
  static async lookupById(id) {
    const data = await this._get(`/lookup.php?i=${encodeURIComponent(id)}`);
    return data.meals ? data.meals[0] : null;
  }

  /** A single random meal (full detail). */
  static async getRandomMeal() {
    const data = await this._get("/random.php");
    return data.meals ? data.meals[0] : null;
  }

  /**
   * filter.php only returns {idMeal, strMeal, strMealThumb}. This hydrates
   * a partial list into full meal objects via parallel lookupById calls,
   * capped at `limit` to keep the request count sane.
   */
  static async hydrateMeals(partialMeals, limit = 24) {
    const subset = partialMeals.slice(0, limit);
    const full = await Promise.all(
      subset.map((m) => this.lookupById(m.idMeal).catch(() => null))
    );
    return full.filter(Boolean);
  }

  /**
   * Builds a varied ~25-recipe feed for the home page using search.php?f=
   * (full objects, no extra hydration needed) across a handful of letters.
   */
  static async getHomeFeed(targetCount = 25) {
    const letters = ["c", "b", "p", "s", "a", "t"];
    const results = [];
    const seen = new Set();

    for (const letter of letters) {
      if (results.length >= targetCount) break;
      const meals = await this.searchByFirstLetter(letter).catch(() => []);
      for (const meal of meals) {
        if (!seen.has(meal.idMeal)) {
          seen.add(meal.idMeal);
          results.push(meal);
        }
      }
    }

    return results.slice(0, targetCount);
  }

  /**
   * Parses strIngredientN / strMeasureN fields into a clean array of
   * { name, measure } objects (skips empty slots).
   */
  static parseIngredients(meal) {
    const ingredients = [];
    for (let i = 1; i <= 20; i++) {
      const name = (meal[`strIngredient${i}`] || "").trim();
      const measure = (meal[`strMeasure${i}`] || "").trim();
      if (name) {
        ingredients.push({ name, measure: measure || "" });
      }
    }
    return ingredients;
  }

  /**
   * Splits strInstructions into an ordered array of readable steps.
   * TheMealDB instructions are usually newline separated, sometimes
   * numbered "1." or written as one long paragraph with periods.
   */
  static parseInstructions(meal) {
    const raw = (meal.strInstructions || "").trim();
    if (!raw) return [];

    let steps = raw
      .split(/\r?\n+/)
      .map((s) => s.replace(/^\s*(step\s*)?\d+[\).:-]?\s*/i, "").trim())
      .filter(Boolean);

    // Fallback: some meals ship instructions as one big paragraph.
    if (steps.length <= 1) {
      steps = raw
        .split(/(?<=[.!?])\s+(?=[A-Z])/)
        .map((s) => s.trim())
        .filter((s) => s.length > 3);
    }

    return steps.length ? steps : [raw];
  }

  /** Extracts a YouTube embed URL from strYoutube, or null. */
  static getYoutubeEmbedUrl(meal) {
    const url = meal.strYoutube;
    if (!url) return null;
    const match = url.match(/[?&]v=([^&]+)/);
    const videoId = match ? match[1] : null;
    return videoId ? `https://www.youtube.com/embed/${videoId}` : null;
  }
}
