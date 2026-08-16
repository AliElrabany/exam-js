import { MealDBApi } from "../api/mealdb.js";
import { NutritionEstimator, getCategoryIcon, getCategoryGradient } from "../utils/nutrition.js";
import { OpenFoodFactsApi } from "../api/openfoodfacts.js";

/**
 * UIComponents
 * Pure rendering layer: takes data and paints it into the existing static
 * HTML skeleton. Doesn't own state and doesn't fetch — main.js wires events.
 */
export class UIComponents {
  // ============================================================
  // Loading / Toasts
  // ============================================================
  static hideAppLoading() {
    const overlay = document.getElementById("app-loading-overlay");
    if (!overlay) return;
    overlay.style.opacity = "0";
    setTimeout(() => (overlay.style.display = "none"), 400);
  }

  static toast(message, icon = "success") {
    if (window.Swal) {
      Swal.fire({
        toast: true,
        position: "top-end",
        icon,
        title: message,
        showConfirmButton: false,
        timer: 2200,
        timerProgressBar: true,
      });
    } else {
      // eslint-disable-next-line no-console
      console.log(`[${icon}] ${message}`);
    }
  }

  static async confirm(title, text) {
    if (!window.Swal) return window.confirm(`${title}\n${text || ""}`);
    const result = await Swal.fire({
      title,
      text,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#059669",
      cancelButtonColor: "#9ca3af",
      confirmButtonText: "Yes",
    });
    return result.isConfirmed;
  }

  static setSectionLoading(gridEl, count = 8, cardHeight = "h-64") {
    if (!gridEl) return;
    gridEl.innerHTML = Array.from({ length: count })
      .map(
        () => `
        <div class="animate-pulse bg-white rounded-xl overflow-hidden shadow-sm">
          <div class="${cardHeight} bg-gray-200"></div>
          <div class="p-4 space-y-2">
            <div class="h-4 bg-gray-200 rounded w-3/4"></div>
            <div class="h-3 bg-gray-200 rounded w-1/2"></div>
          </div>
        </div>`
      )
      .join("");
  }

  static setEmptyState(gridEl, message, icon = "fa-utensils") {
    if (!gridEl) return;
    gridEl.innerHTML = `
      <div class="col-span-full text-center py-16 text-gray-500">
        <i class="fa-solid ${icon} text-5xl mb-4 text-gray-300"></i>
        <p class="font-semibold text-lg">${escapeHtml(message)}</p>
      </div>`;
  }

  // ============================================================
  // Page / Navigation chrome
  // ============================================================
  static setActivePage(page) {
    const pages = {
      meals: {
        title: "Meals & Recipes",
        subtitle: "Discover delicious and nutritious recipes tailored for you",
      },
      products: {
        title: "Product Scanner",
        subtitle: "Search or scan packaged products to view nutrition information",
      },
      foodlog: {
        title: "Food Log",
        subtitle: "Track and monitor your daily nutrition intake",
      },
    };

    const meta = pages[page] || pages.meals;
    const titleEl = document.getElementById("page-title");
    const subtitleEl = document.getElementById("page-subtitle");
    if (titleEl) titleEl.textContent = meta.title;
    if (subtitleEl) subtitleEl.textContent = meta.subtitle;

    // Toggle top-level sections
    const mealsSections = [
      "search-filters-section",
      "meal-categories-section",
      "all-recipes-section",
    ];
    const detailsSection = document.getElementById("meal-details");
    const productsSection = document.getElementById("products-section");
    const foodlogSection = document.getElementById("foodlog-section");

    mealsSections.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.style.display = page === "meals" ? "" : "none";
    });
    if (detailsSection) detailsSection.style.display = "none";
    if (productsSection) productsSection.style.display = page === "products" ? "" : "none";
    if (foodlogSection) foodlogSection.style.display = page === "foodlog" ? "" : "none";

    // Sidebar highlight
    document.querySelectorAll(".nav-link").forEach((link, idx) => {
      const order = ["meals", "products", "foodlog"];
      const isActive = order[idx] === page;
      link.classList.toggle("bg-emerald-50", isActive);
      link.classList.toggle("text-emerald-700", isActive);
      link.classList.toggle("text-gray-600", !isActive);
      const label = link.querySelector("span");
      if (label) {
        label.classList.toggle("font-semibold", isActive);
        label.classList.toggle("font-medium", !isActive);
      }
    });
  }

  /** Switches the Meals & Recipes page between the list view and a single meal's detail view. */
  static setMealsSubView(view) {
    const mealsSections = [
      "search-filters-section",
      "meal-categories-section",
      "all-recipes-section",
    ];
    const detailsSection = document.getElementById("meal-details");
    mealsSections.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.style.display = view === "list" ? "" : "none";
    });
    if (detailsSection) detailsSection.style.display = view === "detail" ? "" : "none";
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ============================================================
  // Categories grid
  // ============================================================
  static renderCategories(container, categories, activeCategory) {
    if (!container) return;
    container.innerHTML = categories
      .map((cat, i) => {
        const active = activeCategory === cat.strCategory;
        return `
        <div
          class="category-card bg-gradient-to-br from-emerald-50 to-teal-50 rounded-xl p-3 border ${
            active ? "border-emerald-500 shadow-md" : "border-emerald-200"
          } hover:border-emerald-400 hover:shadow-md cursor-pointer transition-all group"
          data-category="${escapeHtml(cat.strCategory)}"
        >
          <div class="flex items-center gap-2.5">
            <div class="text-white w-9 h-9 bg-gradient-to-br ${getCategoryGradient(
              i
            )} rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform shadow-sm">
              <i class="${getCategoryIcon(cat.strCategory)}"></i>
            </div>
            <div>
              <h3 class="text-sm font-bold text-gray-900">${escapeHtml(cat.strCategory)}</h3>
            </div>
          </div>
        </div>`;
      })
      .join("");
  }

  // ============================================================
  // Cuisine (area) filter pills
  // ============================================================
  static renderCuisineFilters(container, areas, activeArea) {
    if (!container) return;
    const allBtn = `
      <button
        class="cuisine-filter-btn px-4 py-2 rounded-full font-medium text-sm whitespace-nowrap transition-all ${
          !activeArea ? "bg-emerald-600 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
        }"
        data-area=""
      >All Cuisines</button>`;

    const areaBtns = areas
      .map(
        (area) => `
      <button
        class="cuisine-filter-btn px-4 py-2 rounded-full font-medium text-sm whitespace-nowrap transition-all ${
          activeArea === area ? "bg-emerald-600 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
        }"
        data-area="${escapeHtml(area)}"
      >${escapeHtml(area)}</button>`
      )
      .join("");

    container.innerHTML = allBtn + areaBtns;
  }

  // ============================================================
  // Recipe grid
  // ============================================================
  static renderRecipeCard(meal, viewMode = "grid") {
    const category = meal.strCategory || "Meal";
    const area = meal.strArea || "International";
    if (viewMode === "list") {
      return `
      <div class="recipe-card bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-lg transition-all cursor-pointer flex gap-4 p-3" data-meal-id="${meal.idMeal}">
        <img class="w-28 h-28 rounded-lg object-cover shrink-0" src="${meal.strMealThumb}" alt="${escapeHtml(meal.strMeal)}" loading="lazy" />
        <div class="flex-1 min-w-0">
          <h3 class="text-base font-bold text-gray-900 mb-1 line-clamp-1">${escapeHtml(meal.strMeal)}</h3>
          <p class="text-xs text-gray-500 mb-2">Delicious recipe to try!</p>
          <div class="flex items-center gap-3 text-xs">
            <span class="font-semibold text-gray-900"><i class="fa-solid fa-utensils text-emerald-600 mr-1"></i>${escapeHtml(category)}</span>
            <span class="font-semibold text-gray-500"><i class="fa-solid fa-globe text-blue-500 mr-1"></i>${escapeHtml(area)}</span>
          </div>
        </div>
      </div>`;
    }

    return `
    <div class="recipe-card bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-lg transition-all cursor-pointer group" data-meal-id="${meal.idMeal}">
      <div class="relative h-48 overflow-hidden">
        <img class="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" src="${meal.strMealThumb}" alt="${escapeHtml(meal.strMeal)}" loading="lazy" />
        <div class="absolute bottom-3 left-3 flex gap-2">
          <span class="px-2 py-1 bg-white/90 backdrop-blur-sm text-xs font-semibold rounded-full text-gray-700">${escapeHtml(category)}</span>
          <span class="px-2 py-1 bg-emerald-500 text-xs font-semibold rounded-full text-white">${escapeHtml(area)}</span>
        </div>
      </div>
      <div class="p-4">
        <h3 class="text-base font-bold text-gray-900 mb-1 group-hover:text-emerald-600 transition-colors line-clamp-1">${escapeHtml(meal.strMeal)}</h3>
        <p class="text-xs text-gray-600 mb-3 line-clamp-2">Delicious recipe to try!</p>
        <div class="flex items-center justify-between text-xs">
          <span class="font-semibold text-gray-900"><i class="fa-solid fa-utensils text-emerald-600 mr-1"></i>${escapeHtml(category)}</span>
          <span class="font-semibold text-gray-500"><i class="fa-solid fa-globe text-blue-500 mr-1"></i>${escapeHtml(area)}</span>
        </div>
      </div>
    </div>`;
  }

  static renderRecipes(gridEl, meals, viewMode = "grid") {
    if (!gridEl) return;
    gridEl.className =
      viewMode === "list"
        ? "grid grid-cols-1 gap-3"
        : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5";

    if (!meals.length) {
      this.setEmptyState(gridEl, "No recipes found. Try a different search or filter.");
      return;
    }
    gridEl.innerHTML = meals.map((m) => this.renderRecipeCard(m, viewMode)).join("");
  }

  static setRecipesCount(el, count) {
    if (el) el.textContent = `Showing ${count} recipe${count === 1 ? "" : "s"}`;
  }

  static setViewToggle(gridBtn, listBtn, viewMode) {
    if (!gridBtn || !listBtn) return;
    const activeClasses = ["bg-white", "shadow-sm"];
    gridBtn.classList.toggle("bg-white", viewMode === "grid");
    gridBtn.classList.toggle("shadow-sm", viewMode === "grid");
    gridBtn.querySelector("i")?.classList.toggle("text-gray-700", viewMode === "grid");
    gridBtn.querySelector("i")?.classList.toggle("text-gray-500", viewMode !== "grid");

    listBtn.classList.toggle("bg-white", viewMode === "list");
    listBtn.classList.toggle("shadow-sm", viewMode === "list");
    listBtn.querySelector("i")?.classList.toggle("text-gray-700", viewMode === "list");
    listBtn.querySelector("i")?.classList.toggle("text-gray-500", viewMode !== "list");
  }

  // ============================================================
  // Meal Details page
  // ============================================================
  static renderMealDetails(meal) {
    const ingredients = MealDBApi.parseIngredients(meal);
    const steps = MealDBApi.parseInstructions(meal);
    const nutrition = NutritionEstimator.estimate(meal, ingredients.length);

    // Hero
    const heroImg = document.getElementById("meal-hero-img");
    if (heroImg) {
      heroImg.src = meal.strMealThumb;
      heroImg.alt = meal.strMeal;
    }
    const title = document.getElementById("meal-title");
    if (title) title.textContent = meal.strMeal;

    const badges = document.getElementById("meal-badges");
    if (badges) {
      const tags = (meal.strTags || "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 2);
      badges.innerHTML = [
        `<span class="px-3 py-1 bg-emerald-500 text-white text-sm font-semibold rounded-full">${escapeHtml(
          meal.strCategory || "Meal"
        )}</span>`,
        `<span class="px-3 py-1 bg-blue-500 text-white text-sm font-semibold rounded-full">${escapeHtml(
          meal.strArea || "International"
        )}</span>`,
        ...tags.map(
          (t) =>
            `<span class="px-3 py-1 bg-purple-500 text-white text-sm font-semibold rounded-full">${escapeHtml(
              t
            )}</span>`
        ),
      ].join("");
    }

    const servingsEl = document.getElementById("hero-servings");
    if (servingsEl) servingsEl.textContent = `${nutrition.servings} servings`;
    const caloriesEl = document.getElementById("hero-calories");
    if (caloriesEl) caloriesEl.textContent = `${nutrition.caloriesPerServing} cal/serving`;

    const logBtn = document.getElementById("log-meal-btn");
    if (logBtn) logBtn.dataset.mealId = meal.idMeal;

    // Ingredients
    const ingCount = document.getElementById("ingredients-count");
    if (ingCount) ingCount.textContent = `${ingredients.length} items`;
    const ingList = document.getElementById("ingredients-list");
    if (ingList) {
      ingList.innerHTML = ingredients
        .map(
          (ing) => `
        <div class="flex items-center gap-3 p-3 bg-gray-50 rounded-xl hover:bg-emerald-50 transition-colors">
          <input type="checkbox" class="ingredient-checkbox w-5 h-5 text-emerald-600 rounded border-gray-300" />
          <span class="text-gray-700">
            ${ing.measure ? `<span class="font-medium text-gray-900">${escapeHtml(ing.measure)}</span>` : ""}
            ${escapeHtml(ing.name)}
          </span>
        </div>`
        )
        .join("");
    }

    // Instructions
    const instrList = document.getElementById("instructions-list");
    if (instrList) {
      instrList.innerHTML = steps
        .map(
          (step, i) => `
        <div class="flex gap-4 p-4 rounded-xl hover:bg-gray-50 transition-colors">
          <div class="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold shrink-0">${
            i + 1
          }</div>
          <p class="text-gray-700 leading-relaxed pt-2">${escapeHtml(step)}</p>
        </div>`
        )
        .join("");
    }

    // Nutrition facts
    const nutritionContainer = document.getElementById("nutrition-facts-container");
    if (nutritionContainer) {
      nutritionContainer.innerHTML = this._nutritionFactsHtml(nutrition);
    }

    return { nutrition, ingredients };
  }

  static _nutritionFactsHtml(n) {
    const rows = [
      { label: "Protein", value: n.protein, unit: "g", max: 60, color: "emerald" },
      { label: "Carbs", value: n.carbs, unit: "g", max: 120, color: "blue" },
      { label: "Fat", value: n.fat, unit: "g", max: 50, color: "purple" },
      { label: "Fiber", value: n.fiber, unit: "g", max: 15, color: "orange" },
      { label: "Sugar", value: n.sugar, unit: "g", max: 40, color: "pink" },
    ];

    return `
      <p class="text-sm text-gray-500 mb-4">Per serving</p>
      <div class="text-center py-4 mb-4 bg-linear-to-br from-emerald-50 to-teal-50 rounded-xl">
        <p class="text-sm text-gray-600">Calories per serving</p>
        <p class="text-4xl font-bold text-emerald-600">${n.caloriesPerServing}</p>
        <p class="text-xs text-gray-500 mt-1">Total: ${n.totalCalories} cal</p>
      </div>
      <div class="space-y-4">
        ${rows
          .map(
            (r) => `
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <div class="w-3 h-3 rounded-full bg-${r.color}-500"></div>
              <span class="text-gray-700">${r.label}</span>
            </div>
            <span class="font-bold text-gray-900">${r.value}${r.unit}</span>
          </div>
          <div class="w-full bg-gray-100 rounded-full h-2">
            <div class="bg-${r.color}-500 h-2 rounded-full" style="width: ${Math.min(
              100,
              Math.round((r.value / r.max) * 100)
            )}%"></div>
          </div>`
          )
          .join("")}
      </div>
      <div class="mt-6 pt-6 border-t border-gray-100">
        <h3 class="text-sm font-semibold text-gray-900 mb-3">Vitamins & Minerals (% Daily Value)</h3>
        <div class="grid grid-cols-2 gap-3 text-sm">
          <div class="flex justify-between"><span class="text-gray-600">Vitamin A</span><span class="font-medium">${n.vitaminA}%</span></div>
          <div class="flex justify-between"><span class="text-gray-600">Vitamin C</span><span class="font-medium">${n.vitaminC}%</span></div>
          <div class="flex justify-between"><span class="text-gray-600">Calcium</span><span class="font-medium">${n.calcium}%</span></div>
          <div class="flex justify-between"><span class="text-gray-600">Iron</span><span class="font-medium">${n.iron}%</span></div>
        </div>
      </div>`;
  }

  // ============================================================
  // Product Scanner
  // ============================================================
  static renderProductCard(product) {
    const p = OpenFoodFactsApi.normalizeProduct(product);
    const gradeColors = {
      a: "bg-green-500",
      b: "bg-lime-500",
      c: "bg-yellow-500",
      d: "bg-orange-500",
      e: "bg-red-500",
    };
    const gradeClass = gradeColors[p.nutriScore] || "bg-gray-400";

    return `
    <div class="product-card bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-lg transition-all cursor-pointer group" data-barcode="${escapeHtml(
      p.barcode
    )}">
      <div class="relative h-40 bg-gray-100 flex items-center justify-center overflow-hidden">
        ${
          p.image
            ? `<img class="w-full h-full object-contain group-hover:scale-110 transition-transform duration-300" src="${p.image}" alt="${escapeHtml(
                p.name
              )}" loading="lazy" />`
            : `<i class="fa-solid fa-box-open text-4xl text-gray-300"></i>`
        }
        ${
          p.nutriScore
            ? `<div class="absolute top-2 left-2 ${gradeClass} text-white text-xs font-bold px-2 py-1 rounded uppercase">Nutri-Score ${p.nutriScore}</div>`
            : ""
        }
        ${
          p.novaGroup
            ? `<div class="absolute top-2 right-2 bg-lime-500 text-white text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center" title="NOVA ${p.novaGroup}">${p.novaGroup}</div>`
            : ""
        }
      </div>
      <div class="p-4">
        <p class="text-xs text-emerald-600 font-semibold mb-1 truncate">${escapeHtml(p.brand)}</p>
        <h3 class="font-bold text-gray-900 mb-2 line-clamp-2 group-hover:text-emerald-600 transition-colors">${escapeHtml(
          p.name
        )}</h3>
        <div class="flex items-center gap-3 text-xs text-gray-500 mb-3">
          <span><i class="fa-solid fa-weight-scale mr-1"></i>${escapeHtml(p.quantity || "N/A")}</span>
          <span><i class="fa-solid fa-fire mr-1"></i>${p.caloriesPer100g} kcal/100g</span>
        </div>
        <div class="grid grid-cols-4 gap-1 text-center">
          <div class="bg-emerald-50 rounded p-1.5"><p class="text-xs font-bold text-emerald-700">${p.proteinPer100g}g</p><p class="text-[10px] text-gray-500">Protein</p></div>
          <div class="bg-blue-50 rounded p-1.5"><p class="text-xs font-bold text-blue-700">${p.carbsPer100g}g</p><p class="text-[10px] text-gray-500">Carbs</p></div>
          <div class="bg-purple-50 rounded p-1.5"><p class="text-xs font-bold text-purple-700">${p.fatPer100g}g</p><p class="text-[10px] text-gray-500">Fat</p></div>
          <div class="bg-orange-50 rounded p-1.5"><p class="text-xs font-bold text-orange-700">${p.sugarPer100g}g</p><p class="text-[10px] text-gray-500">Sugar</p></div>
        </div>
      </div>
    </div>`;
  }

  static renderProducts(gridEl, products) {
    if (!gridEl) return;
    if (!products.length) {
      this.setEmptyState(gridEl, "No products found. Try searching by name or barcode.", "fa-barcode");
      return;
    }
    gridEl.innerHTML = products.map((p) => this.renderProductCard(p)).join("");
  }

  static setProductsCount(el, count, hasSearched) {
    if (!el) return;
    el.textContent = hasSearched
      ? `Showing ${count} product${count === 1 ? "" : "s"}`
      : "Search for products to see results";
  }

  static setNutriScoreFilterActive(buttons, activeGrade) {
    buttons.forEach((btn) => {
      const isActive = (btn.dataset.grade || "") === activeGrade;
      if (isActive) {
        btn.classList.add("bg-emerald-600", "text-white");
      } else {
        btn.classList.remove("bg-emerald-600", "text-white");
      }
    });
  }

  // ============================================================
  // Food Log
  // ============================================================
  static renderFoodLogDate(el) {
    if (!el) return;
    el.textContent = new Date().toLocaleDateString(undefined, {
      weekday: "long",
      month: "short",
      day: "numeric",
    });
  }

  static renderFoodLogSummary({ totals, goals, items }) {
    this._setProgressBar("calories", totals.calories, goals.calories, "kcal");
    this._setProgressBar("protein", totals.protein, goals.protein, "g");
    this._setProgressBar("carbs", totals.carbs, goals.carbs, "g");
    this._setProgressBar("fat", totals.fat, goals.fat, "g");

    const countEl = document.querySelector("#foodlog-today-section h4");
    if (countEl) countEl.textContent = `Logged Items (${items.length})`;

    const clearBtn = document.getElementById("clear-foodlog");
    if (clearBtn) clearBtn.style.display = items.length ? "" : "none";

    const listEl = document.getElementById("logged-items-list");
    if (!listEl) return;

    if (!items.length) {
      listEl.innerHTML = `
        <div class="text-center py-8 text-gray-500">
          <i class="fa-solid fa-utensils text-4xl mb-3 text-gray-300"></i>
          <p class="font-medium">No meals logged today</p>
          <p class="text-sm">Add meals from the Meals page or scan products</p>
        </div>`;
      return;
    }

    listEl.innerHTML = items
      .slice()
      .reverse()
      .map(
        (item) => `
      <div class="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
        <img src="${item.image || "https://placehold.co/64x64?text=%F0%9F%8D%BD"}" alt="${escapeHtml(
          item.name
        )}" class="w-12 h-12 rounded-lg object-cover shrink-0" />
        <div class="flex-1 min-w-0">
          <p class="font-semibold text-gray-900 text-sm truncate">${escapeHtml(item.name)}</p>
          <p class="text-xs text-gray-500">
            ${Math.round(item.calories)} kcal &middot; P ${Math.round(item.protein)}g &middot; C ${Math.round(
          item.carbs
        )}g &middot; F ${Math.round(item.fat)}g
          </p>
        </div>
        <button class="remove-foodlog-item text-gray-400 hover:text-red-500 transition-colors px-2" data-item-id="${item.id}" title="Remove">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>`
      )
      .join("");
  }

  static _setProgressBar(key, value, goal, unit) {
    const card = document.querySelector(`#foodlog-today-section .bg-${
      { calories: "emerald", protein: "blue", carbs: "amber", fat: "purple" }[key]
    }-50`);
    if (!card) return;
    const valueLabel = card.querySelector("span.text-gray-500");
    const bar = card.querySelector("div.rounded-full > div");
    const pct = goal > 0 ? Math.min(100, Math.round((value / goal) * 100)) : 0;
    if (valueLabel) valueLabel.textContent = `${Math.round(value)} / ${goal} ${unit}`;
    if (bar) bar.style.width = `${pct}%`;
  }

  static renderWeeklyChart(container, weekData) {
    if (!container || !window.Plotly) return;
    container.innerHTML = "";

    const trace = (key, name, color) => ({
      x: weekData.map((d) => d.label),
      y: weekData.map((d) => d[key]),
      name,
      type: "bar",
      marker: { color },
    });

    const data = [
      trace("calories", "Calories", "#10b981"),
      trace("protein", "Protein", "#3b82f6"),
      trace("carbs", "Carbs", "#f59e0b"),
      trace("fat", "Fat", "#a855f7"),
    ];

    const layout = {
      barmode: "group",
      margin: { t: 10, r: 10, l: 40, b: 30 },
      height: 256,
      legend: { orientation: "h", y: -0.2 },
      font: { family: "Inter, sans-serif", size: 11 },
      paper_bgcolor: "rgba(0,0,0,0)",
      plot_bgcolor: "rgba(0,0,0,0)",
    };

    Plotly.newPlot(container, data, layout, { displayModeBar: false, responsive: true });
  }
}

function escapeHtml(str) {
  if (str == null) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
