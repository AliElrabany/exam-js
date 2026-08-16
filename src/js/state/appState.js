const FOODLOG_KEY = "nutriplan_foodlog";
const GOALS_KEY = "nutriplan_goals";

const DEFAULT_GOALS = { calories: 2000, protein: 50, carbs: 250, fat: 65 };

/**
 * AppState
 * Single source of truth for the whole app: navigation, filters, and the
 * localStorage-backed daily food log. UI modules read from this and call
 * its mutators; it never touches the DOM itself.
 */
export class AppState {
  constructor() {
    // Navigation
    this.currentPage = "meals"; // 'meals' | 'products' | 'foodlog'
    this.mealsView = "list"; // 'list' | 'detail'

    // Meals & Recipes
    this.categories = [];
    this.areas = [];
    this.recipes = []; // currently displayed set
    this.homeFeed = []; // the original ~25 recipe feed (used to restore "All Recipes")
    this.currentMeal = null; // full detail of the meal being viewed
    this.activeCategory = null;
    this.activeArea = null;
    this.searchQuery = "";
    this.viewMode = "grid"; // 'grid' | 'list'

    // Product Scanner
    this.products = [];
    this.activeNutriScore = "";
    this.activeProductCategory = "";

    // Food Log
    this.goals = this._loadGoals();
    this.foodLog = this._loadFoodLog();
  }

  // ---------- Goals ----------
  _loadGoals() {
    try {
      const raw = localStorage.getItem(GOALS_KEY);
      return raw ? { ...DEFAULT_GOALS, ...JSON.parse(raw) } : { ...DEFAULT_GOALS };
    } catch {
      return { ...DEFAULT_GOALS };
    }
  }

  // ---------- Food Log persistence ----------
  _loadFoodLog() {
    try {
      const raw = localStorage.getItem(FOODLOG_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  _saveFoodLog() {
    localStorage.setItem(FOODLOG_KEY, JSON.stringify(this.foodLog));
  }

  todayKey() {
    return new Date().toISOString().slice(0, 10);
  }

  /**
   * @param {{source: 'meal'|'product', name, calories, protein, carbs, fat, image}} item
   */
  addFoodLogItem(item) {
    const key = this.todayKey();
    if (!this.foodLog[key]) this.foodLog[key] = [];
    this.foodLog[key].push({
      ...item,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      loggedAt: new Date().toISOString(),
    });
    this._saveFoodLog();
  }

  removeFoodLogItem(itemId) {
    const key = this.todayKey();
    if (!this.foodLog[key]) return;
    this.foodLog[key] = this.foodLog[key].filter((i) => i.id !== itemId);
    this._saveFoodLog();
  }

  clearTodayLog() {
    this.foodLog[this.todayKey()] = [];
    this._saveFoodLog();
  }

  getTodayItems() {
    return this.foodLog[this.todayKey()] || [];
  }

  getTodayTotals() {
    return this._sumItems(this.getTodayItems());
  }

  _sumItems(items) {
    return items.reduce(
      (acc, i) => {
        acc.calories += Number(i.calories) || 0;
        acc.protein += Number(i.protein) || 0;
        acc.carbs += Number(i.carbs) || 0;
        acc.fat += Number(i.fat) || 0;
        return acc;
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }

  /** Last 7 days of totals, oldest first, for the weekly chart. */
  getWeekTotals() {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const items = this.foodLog[key] || [];
      days.push({
        date: key,
        label: d.toLocaleDateString(undefined, { weekday: "short" }),
        ...this._sumItems(items),
      });
    }
    return days;
  }
}
