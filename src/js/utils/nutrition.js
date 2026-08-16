/**
 * NutritionEstimator
 * TheMealDB does not provide nutrition facts. This produces a *stable*
 * (seeded by meal id, not random each render) and plausible nutrition
 * breakdown, scaled by the meal's ingredient count and category, so the
 * same meal always shows the same numbers.
 */
export class NutritionEstimator {
  static estimate(meal, ingredientCount) {
    const seed = this._seedFromString(meal.idMeal || meal.strMeal || "meal");
    const rand = this._mulberry32(seed);

    const category = (meal.strCategory || "").toLowerCase();
    const isDessert = category.includes("dessert");
    const isVegetarian = category.includes("vegetarian") || category.includes("vegan");
    const isSeafood = category.includes("seafood");

    const servings = 4;
    const ingredientFactor = Math.max(1, ingredientCount || 8);

    let baseCalories = 320 + ingredientFactor * 22 + rand() * 120;
    if (isDessert) baseCalories += 90;
    const caloriesPerServing = Math.round(baseCalories);

    let proteinRatio = isVegetarian ? 0.16 : isSeafood ? 0.3 : 0.26;
    let fatRatio = isDessert ? 0.38 : 0.32;
    let carbRatio = 1 - proteinRatio - fatRatio;
    if (carbRatio < 0.2) carbRatio = 0.2;

    const protein = Math.round((caloriesPerServing * proteinRatio) / 4);
    const fat = Math.round((caloriesPerServing * fatRatio) / 9);
    const carbs = Math.round((caloriesPerServing * carbRatio) / 4);
    const fiber = Math.round(3 + rand() * 5);
    const sugar = Math.round((isDessert ? 18 : 6) + rand() * 10);

    return {
      servings,
      caloriesPerServing,
      totalCalories: caloriesPerServing * servings,
      protein,
      carbs,
      fat,
      fiber,
      sugar,
      vitaminA: Math.round(5 + rand() * 30),
      vitaminC: Math.round(5 + rand() * 40),
      calcium: Math.round(2 + rand() * 20),
      iron: Math.round(4 + rand() * 20),
    };
  }

  /** @private */
  static _seedFromString(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash << 5) - hash + str.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash) || 1;
  }

  /** @private deterministic PRNG (mulberry32) so estimates never change on re-render */
  static _mulberry32(seed) {
    let a = seed;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
}

/** Category name -> Font Awesome icon class, for the "Browse by Meal Type" grid. */
export const CATEGORY_ICONS = {
  Beef: "fa-solid fa-drumstick-bite",
  Breakfast: "fa-solid fa-mug-hot",
  Chicken: "fa-solid fa-drumstick-bite",
  Dessert: "fa-solid fa-ice-cream",
  Goat: "fa-solid fa-paw",
  Lamb: "fa-solid fa-drumstick-bite",
  Miscellaneous: "fa-solid fa-utensils",
  Pasta: "fa-solid fa-bowl-food",
  Pork: "fa-solid fa-bacon",
  Seafood: "fa-solid fa-fish",
  Side: "fa-solid fa-carrot",
  Starter: "fa-solid fa-plate-wheat",
  Vegan: "fa-solid fa-seedling",
  Vegetarian: "fa-solid fa-leaf",
};

export function getCategoryIcon(categoryName) {
  return CATEGORY_ICONS[categoryName] || "fa-solid fa-utensils";
}

/** Category -> gradient classes, reused from the static example card in the HTML. */
export function getCategoryGradient(index) {
  const gradients = [
    "from-emerald-400 to-green-500",
    "from-blue-400 to-cyan-500",
    "from-pink-400 to-rose-500",
    "from-amber-400 to-orange-500",
    "from-purple-400 to-fuchsia-500",
    "from-teal-400 to-emerald-500",
  ];
  return gradients[index % gradients.length];
}
