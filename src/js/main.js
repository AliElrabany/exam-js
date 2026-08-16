/**
 * NutriPlan - Main Entry Point
 */
import { MealDBApi } from "./api/mealdb.js";
import { OpenFoodFactsApi } from "./api/openfoodfacts.js";
import { AppState } from "./state/appState.js";
import { UIComponents } from "./ui/components.js";
import { NutritionEstimator } from "./utils/nutrition.js";
import { Router } from "./router.js";
import { CUSTOM_MEALS } from "./data/customMeals.js";

class App {
  constructor() {
    this.state = new AppState();
    this.router = new Router();
    this.dom = this._cacheDom();
    this._debouncedSearch = debounce((q) => this.searchRecipes(q), 400);
    this._debouncedProductSearch = debounce((q) => this.searchProducts(q), 400);
  }

  _cacheDom() {
    return {
      // Sidebar
      sidebar: document.getElementById("sidebar"),
      sidebarOverlay: document.getElementById("sidebar-overlay"),
      headerMenuBtn: document.getElementById("header-menu-btn"),
      sidebarCloseBtn: document.getElementById("sidebar-close-btn"),
      navLinks: Array.from(document.querySelectorAll(".nav-link")),

      // Meals page
      categoriesGrid: document.getElementById("categories-grid"),
      cuisineFilters: document.getElementById("cuisine-filters"),
      recipesGrid: document.getElementById("recipes-grid"),
      recipesCount: document.getElementById("recipes-count"),
      searchInput: document.getElementById("search-input"),
      gridViewBtn: document.getElementById("grid-view-btn"),
      listViewBtn: document.getElementById("list-view-btn"),
      backToMealsBtn: document.getElementById("back-to-meals-btn"),
      logMealBtn: document.getElementById("log-meal-btn"),

      // Products page
      productSearchInput: document.getElementById("product-search-input"),
      searchProductBtn: document.getElementById("search-product-btn"),
      barcodeInput: document.getElementById("barcode-input"),
      lookupBarcodeBtn: document.getElementById("lookup-barcode-btn"),
      productsGrid: document.getElementById("products-grid"),
      productsCount: document.getElementById("products-count"),
      nutriScoreFilters: Array.from(document.querySelectorAll(".nutri-score-filter")),
      productCategoryBtns: Array.from(document.querySelectorAll(".product-category-btn")),

      // Food log page
      foodlogDate: document.getElementById("foodlog-date"),
      clearFoodlogBtn: document.getElementById("clear-foodlog"),
      weeklyChart: document.getElementById("weekly-chart"),
      quickLogBtns: Array.from(document.querySelectorAll(".quick-log-btn")),
    };
  }

  async init() {
    this._bindStaticEvents();
    this._setupRoutes();

    // Kick off initial data loads (categories/areas run in parallel with the feed)
    const [categories, areas] = await Promise.all([
      MealDBApi.getCategories().catch(() => []),
      MealDBApi.getAreas().catch(() => []),
    ]);
    this.state.categories = categories;
    this.state.areas = areas;
    UIComponents.renderCategories(this.dom.categoriesGrid, categories, this.state.activeCategory);
    UIComponents.renderCuisineFilters(this.dom.cuisineFilters, areas, this.state.activeArea);

    this.router.start();
    UIComponents.hideAppLoading();
  }

  // ============================================================
  // Routing
  // ============================================================
  _setupRoutes() {
    this.router
      .on(/^\/home\/?$/, () => this.goToPage("meals"))
      .on(/^\/meal\/([^/]+)\/?$/, ([id]) => this.openMealDetails(id))
      .on(/^\/products\/?$/, () => this.goToPage("products"))
      .on(/^\/foodlog\/?$/, () => this.goToPage("foodlog"));
  }

  async goToPage(page) {
    this.state.currentPage = page;
    this.state.mealsView = "list";
    UIComponents.setActivePage(page);
    this._closeSidebar();

    if (page === "meals" && !this.state.homeFeed.length) {
      await this.loadHomeFeed();
    }
    if (page === "products") {
      this.resetProductsView();
    }
    if (page === "foodlog") {
      this.renderFoodLog();
    }
  }

  // ============================================================
  // Static event bindings
  // ============================================================
  _bindStaticEvents() {
    const { dom } = this;

    // Sidebar toggle (mobile)
    dom.headerMenuBtn?.addEventListener("click", () => this._openSidebar());
    dom.sidebarCloseBtn?.addEventListener("click", () => this._closeSidebar());
    dom.sidebarOverlay?.addEventListener("click", () => this._closeSidebar());

    // Nav links
    const routes = ["/home", "/products", "/foodlog"];
    dom.navLinks.forEach((link, i) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        this.router.navigate(routes[i]);
      });
    });

    // Search
    dom.searchInput?.addEventListener("input", (e) => {
      this._debouncedSearch(e.target.value.trim());
    });

    // Category clicks (event delegation)
    dom.categoriesGrid?.addEventListener("click", (e) => {
      const card = e.target.closest(".category-card");
      if (card) this.filterByCategory(card.dataset.category);
    });

    // Cuisine pill clicks
    dom.cuisineFilters?.addEventListener("click", (e) => {
      const btn = e.target.closest(".cuisine-filter-btn");
      if (btn) this.filterByArea(btn.dataset.area || null);
    });

    // Recipe card clicks -> detail
    dom.recipesGrid?.addEventListener("click", (e) => {
      const card = e.target.closest(".recipe-card");
      if (card) this.router.navigate(`/meal/${card.dataset.mealId}`);
    });

    // Grid/List view toggle
    dom.gridViewBtn?.addEventListener("click", () => this.setViewMode("grid"));
    dom.listViewBtn?.addEventListener("click", () => this.setViewMode("list"));

    // Back to recipes
    dom.backToMealsBtn?.addEventListener("click", () => this.router.navigate("/home"));

    // Log meal
    dom.logMealBtn?.addEventListener("click", () => this.logCurrentMeal());

    // Products
    dom.searchProductBtn?.addEventListener("click", () =>
      this.searchProducts(dom.productSearchInput.value.trim())
    );
    dom.productSearchInput?.addEventListener("input", (e) =>
      this._debouncedProductSearch(e.target.value.trim())
    );
    dom.productSearchInput?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") this.searchProducts(e.target.value.trim());
    });
    dom.lookupBarcodeBtn?.addEventListener("click", () =>
      this.lookupBarcode(dom.barcodeInput.value.trim())
    );
    dom.barcodeInput?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") this.lookupBarcode(e.target.value.trim());
    });

    dom.nutriScoreFilters.forEach((btn) => {
      btn.addEventListener("click", () => this.filterByNutriScore(btn.dataset.grade || ""));
    });

    dom.productCategoryBtns.forEach((btn) => {
      const label = btn.textContent.trim();
      btn.addEventListener("click", () => this.searchProductsByCategory(label));
    });

    dom.productsGrid?.addEventListener("click", (e) => {
      const card = e.target.closest(".product-card");
      if (card) this.logProductByBarcode(card.dataset.barcode);
    });

    // Food log
    dom.clearFoodlogBtn?.addEventListener("click", () => this.clearFoodLog());
    dom.quickLogBtns.forEach((btn, i) => {
      btn.addEventListener("click", () => {
        if (i === 0) this.router.navigate("/home");
        else if (i === 1) this.router.navigate("/products");
        else this.openCustomEntryDialog();
      });
    });

    document.getElementById("logged-items-list")?.addEventListener("click", (e) => {
      const btn = e.target.closest(".remove-foodlog-item");
      if (btn) this.removeFoodLogItem(btn.dataset.itemId);
    });
  }

  _openSidebar() {
    this.dom.sidebar?.classList.add("open");
    this.dom.sidebarOverlay?.classList.add("active");
  }
  _closeSidebar() {
    this.dom.sidebar?.classList.remove("open");
    this.dom.sidebarOverlay?.classList.remove("active");
  }

  // ============================================================
  // Meals & Recipes
  // ============================================================
  async loadHomeFeed() {
    UIComponents.setSectionLoading(this.dom.recipesGrid, 8);
    try {
      const meals = await MealDBApi.getHomeFeed(25);
      const combined = [...CUSTOM_MEALS, ...meals];
      this.state.homeFeed = combined;
      this.state.recipes = combined;
      this._paintRecipes();
    } catch (err) {
      // Even if the API is unreachable, still show the locally-added recipes.
      this.state.homeFeed = [...CUSTOM_MEALS];
      this.state.recipes = [...CUSTOM_MEALS];
      this._paintRecipes();
      UIComponents.toast("Couldn't reach the recipe API, showing your added recipes", "error");
    }
  }

  async searchRecipes(query) {
    this.state.searchQuery = query;
    this.state.activeCategory = null;
    this.state.activeArea = null;
    UIComponents.renderCategories(this.dom.categoriesGrid, this.state.categories, null);
    UIComponents.renderCuisineFilters(this.dom.cuisineFilters, this.state.areas, null);

    if (!query) {
      this.state.recipes = this.state.homeFeed;
      this._paintRecipes();
      return;
    }

    UIComponents.setSectionLoading(this.dom.recipesGrid, 6);
    const localMatches = this._searchCustomMeals(query);
    try {
      const meals = await MealDBApi.searchByName(query);
      this.state.recipes = [...localMatches, ...meals];
      this._paintRecipes();
    } catch {
      if (localMatches.length) {
        this.state.recipes = localMatches;
        this._paintRecipes();
      } else {
        UIComponents.setEmptyState(this.dom.recipesGrid, "Search failed. Please try again.", "fa-triangle-exclamation");
      }
    }
  }

  _searchCustomMeals(query) {
    const q = query.toLowerCase();
    return CUSTOM_MEALS.filter((m) =>
      m.strMeal.toLowerCase().includes(q) ||
      (m.strCategory || "").toLowerCase().includes(q) ||
      (m.strArea || "").toLowerCase().includes(q)
    );
  }

  async filterByCategory(category) {
    const next = this.state.activeCategory === category ? null : category;
    this.state.activeCategory = next;
    this.state.activeArea = null;
    this.state.searchQuery = "";
    if (this.dom.searchInput) this.dom.searchInput.value = "";
    UIComponents.renderCategories(this.dom.categoriesGrid, this.state.categories, next);
    UIComponents.renderCuisineFilters(this.dom.cuisineFilters, this.state.areas, null);

    if (!next) {
      this.state.recipes = this.state.homeFeed;
      this._paintRecipes();
      return;
    }

    UIComponents.setSectionLoading(this.dom.recipesGrid, 8);
    const localMatches = CUSTOM_MEALS.filter((m) => m.strCategory === next);
    try {
      const partial = await MealDBApi.filterByCategory(next);
      const meals = await MealDBApi.hydrateMeals(partial, 24);
      this.state.recipes = [...localMatches, ...meals];
      this._paintRecipes();
    } catch {
      if (localMatches.length) {
        this.state.recipes = localMatches;
        this._paintRecipes();
      } else {
        UIComponents.setEmptyState(this.dom.recipesGrid, "Couldn't load this category.", "fa-triangle-exclamation");
      }
    }
  }

  async filterByArea(area) {
    this.state.activeArea = area || null;
    this.state.activeCategory = null;
    this.state.searchQuery = "";
    if (this.dom.searchInput) this.dom.searchInput.value = "";
    UIComponents.renderCategories(this.dom.categoriesGrid, this.state.categories, null);
    UIComponents.renderCuisineFilters(this.dom.cuisineFilters, this.state.areas, this.state.activeArea);

    if (!area) {
      this.state.recipes = this.state.homeFeed;
      this._paintRecipes();
      return;
    }

    UIComponents.setSectionLoading(this.dom.recipesGrid, 8);
    const localMatches = CUSTOM_MEALS.filter((m) => m.strArea === area);
    try {
      const partial = await MealDBApi.filterByArea(area);
      const meals = await MealDBApi.hydrateMeals(partial, 24);
      this.state.recipes = [...localMatches, ...meals];
      this._paintRecipes();
    } catch {
      if (localMatches.length) {
        this.state.recipes = localMatches;
        this._paintRecipes();
      } else {
        UIComponents.setEmptyState(this.dom.recipesGrid, "Couldn't load this cuisine.", "fa-triangle-exclamation");
      }
    }
  }

  setViewMode(mode) {
    this.state.viewMode = mode;
    UIComponents.setViewToggle(this.dom.gridViewBtn, this.dom.listViewBtn, mode);
    this._paintRecipes();
  }

  _paintRecipes() {
    UIComponents.renderRecipes(this.dom.recipesGrid, this.state.recipes, this.state.viewMode);
    UIComponents.setRecipesCount(this.dom.recipesCount, this.state.recipes.length);
  }

  async openMealDetails(id) {
    this.state.currentPage = "meals";
    UIComponents.setActivePage("meals");
    UIComponents.setMealsSubView("detail");

    try {
      const meal = this.state.homeFeed.find((m) => m.idMeal === id) || (await MealDBApi.lookupById(id));
      if (!meal) throw new Error("Meal not found");
      this.state.currentMeal = meal.strInstructions ? meal : await MealDBApi.lookupById(id);
      UIComponents.renderMealDetails(this.state.currentMeal);
    } catch {
      UIComponents.toast("Couldn't load this recipe", "error");
      this.router.navigate("/home");
    }
  }

  logCurrentMeal() {
    const meal = this.state.currentMeal;
    if (!meal) return;
    const ingredients = MealDBApi.parseIngredients(meal);
    const nutrition = NutritionEstimator.estimate(meal, ingredients.length);

    this.state.addFoodLogItem({
      source: "meal",
      refId: meal.idMeal,
      name: meal.strMeal,
      image: meal.strMealThumb,
      calories: nutrition.caloriesPerServing,
      protein: nutrition.protein,
      carbs: nutrition.carbs,
      fat: nutrition.fat,
    });

    UIComponents.toast(`"${meal.strMeal}" logged for today!`);
  }

  // ============================================================
  // Product Scanner
  // ============================================================
  resetProductsView() {
    if (this.dom.productSearchInput) this.dom.productSearchInput.value = "";
    if (this.dom.barcodeInput) this.dom.barcodeInput.value = "";
    this.state.activeNutriScore = "";
    this.state.products = [];
    this._lastRawProducts = [];
    UIComponents.setNutriScoreFilterActive(this.dom.nutriScoreFilters, "");
    UIComponents.setEmptyState(this.dom.productsGrid, "No products to display", "fa-boxes-stacked");
    UIComponents.setProductsCount(this.dom.productsCount, 0, false);
  }

  async searchProducts(query) {
    if (!query) {
      UIComponents.setProductsCount(this.dom.productsCount, 0, false);
      this.dom.productsGrid.innerHTML = "";
      this.state.products = [];
      return;
    }
    UIComponents.setSectionLoading(this.dom.productsGrid, 8, "h-40");
    try {
      const products = await OpenFoodFactsApi.searchByName(query);
      this.state.products = this._applyProductFilters(products);
      UIComponents.renderProducts(this.dom.productsGrid, this.state.products);
      UIComponents.setProductsCount(this.dom.productsCount, this.state.products.length, true);
    } catch {
      UIComponents.setEmptyState(this.dom.productsGrid, "Search failed. Please try again.", "fa-triangle-exclamation");
      UIComponents.toast("Product search failed", "error");
    }
  }

  async searchProductsByCategory(category) {
    if (this.dom.productSearchInput) this.dom.productSearchInput.value = "";
    if (this.dom.barcodeInput) this.dom.barcodeInput.value = "";
    UIComponents.setSectionLoading(this.dom.productsGrid, 8, "h-40");
    try {
      const products = await OpenFoodFactsApi.searchByCategory(category);
      this.state.products = this._applyProductFilters(products);
      UIComponents.renderProducts(this.dom.productsGrid, this.state.products);
      UIComponents.setProductsCount(this.dom.productsCount, this.state.products.length, true);
    } catch {
      UIComponents.setEmptyState(this.dom.productsGrid, "Couldn't load this category.", "fa-triangle-exclamation");
    }
  }

  async lookupBarcode(barcode) {
    if (!barcode) return;
    UIComponents.setSectionLoading(this.dom.productsGrid, 1, "h-40");
    try {
      const product = await OpenFoodFactsApi.getByBarcode(barcode);
      if (!product) {
        UIComponents.setEmptyState(this.dom.productsGrid, `No product found for barcode ${barcode}`, "fa-barcode");
        UIComponents.setProductsCount(this.dom.productsCount, 0, true);
        return;
      }
      this.state.products = [product];
      UIComponents.renderProducts(this.dom.productsGrid, this.state.products);
      UIComponents.setProductsCount(this.dom.productsCount, 1, true);
    } catch {
      UIComponents.toast("Barcode lookup failed", "error");
    }
  }

  filterByNutriScore(grade) {
    this.state.activeNutriScore = grade;
    UIComponents.setNutriScoreFilterActive(this.dom.nutriScoreFilters, grade);
    const filtered = this._applyProductFilters(this.state.products.length ? this._lastRawProducts || this.state.products : []);
    UIComponents.renderProducts(this.dom.productsGrid, filtered);
    UIComponents.setProductsCount(this.dom.productsCount, filtered.length, true);
  }

  _applyProductFilters(rawProducts) {
    this._lastRawProducts = rawProducts;
    if (!this.state.activeNutriScore) return rawProducts;
    return rawProducts.filter((p) => {
      const grade = (p.nutriscore_grade || p.nutrition_grades || "").toLowerCase();
      return grade === this.state.activeNutriScore;
    });
  }

  async logProductByBarcode(barcode) {
    const raw = this.state.products.find((p) => (p.code || p._id) === barcode);
    if (!raw) return;
    const p = OpenFoodFactsApi.normalizeProduct(raw);

    this.state.addFoodLogItem({
      source: "product",
      refId: p.barcode,
      name: p.name,
      image: p.image,
      calories: p.caloriesPer100g,
      protein: p.proteinPer100g,
      carbs: p.carbsPer100g,
      fat: p.fatPer100g,
    });

    UIComponents.toast(`"${p.name}" logged for today!`);
  }

  // ============================================================
  // Food Log
  // ============================================================
  renderFoodLog() {
    UIComponents.renderFoodLogDate(this.dom.foodlogDate);
    UIComponents.renderFoodLogSummary({
      totals: this.state.getTodayTotals(),
      goals: this.state.goals,
      items: this.state.getTodayItems(),
    });
    UIComponents.renderWeeklyChart(this.dom.weeklyChart, this.state.getWeekTotals());
  }

  removeFoodLogItem(itemId) {
    this.state.removeFoodLogItem(itemId);
    this.renderFoodLog();
  }

  async clearFoodLog() {
    const ok = await UIComponents.confirm("Clear today's log?", "This can't be undone.");
    if (!ok) return;
    this.state.clearTodayLog();
    this.renderFoodLog();
    UIComponents.toast("Food log cleared");
  }

  async openCustomEntryDialog() {
    if (!window.Swal) return;
    const { value: formValues } = await Swal.fire({
      title: "Add Custom Food",
      html: `
        <input id="swal-name" class="swal2-input" placeholder="Food name">
        <input id="swal-calories" type="number" min="0" class="swal2-input" placeholder="Calories (kcal)">
        <input id="swal-protein" type="number" min="0" class="swal2-input" placeholder="Protein (g)">
        <input id="swal-carbs" type="number" min="0" class="swal2-input" placeholder="Carbs (g)">
        <input id="swal-fat" type="number" min="0" class="swal2-input" placeholder="Fat (g)">
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: "Add",
      confirmButtonColor: "#059669",
      preConfirm: () => {
        const name = document.getElementById("swal-name").value.trim();
        if (!name) {
          Swal.showValidationMessage("Please enter a food name");
          return false;
        }
        return {
          name,
          calories: Number(document.getElementById("swal-calories").value) || 0,
          protein: Number(document.getElementById("swal-protein").value) || 0,
          carbs: Number(document.getElementById("swal-carbs").value) || 0,
          fat: Number(document.getElementById("swal-fat").value) || 0,
        };
      },
    });

    if (formValues) {
      this.state.addFoodLogItem({ source: "custom", ...formValues });
      this.renderFoodLog();
      UIComponents.toast(`"${formValues.name}" logged for today!`);
    }
  }
}

function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

document.addEventListener("DOMContentLoaded", () => {
  const app = new App();
  app.init();
});
