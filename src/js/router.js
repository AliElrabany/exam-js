/**
 * Router
 * Small History-API router so the URL reflects the active tab/page
 * (/home, /products, /foodlog, /meal/:id) without a page reload.
 */
export class Router {
  constructor() {
    this.routes = [];
    window.addEventListener("popstate", () => this._handle(location.pathname, false));
  }

  /** @param {RegExp} pattern @param {(params: string[]) => void} handler */
  on(pattern, handler) {
    this.routes.push({ pattern, handler });
    return this;
  }

  navigate(path) {
    if (location.pathname !== path) {
      history.pushState({}, "", path);
    }
    this._handle(path, true);
  }

  start() {
    this._handle(location.pathname || "/home", false);
  }

  _handle(path) {
    for (const { pattern, handler } of this.routes) {
      const match = path.match(pattern);
      if (match) {
        handler(match.slice(1));
        return;
      }
    }
    // Unknown path -> fall back to home without adding a new history entry.
    history.replaceState({}, "", "/home");
    const home = this.routes.find((r) => r.pattern.test("/home"));
    if (home) home.handler([]);
  }
}
