export type Bug = 'rename-checkout' | 'search-param' | 'slow-render' | 'layout-shift' | 'a11y' | 'total-off-by-a-cent' | 'missing-add-button';

declare global {
  interface Window {
    APP_CONFIG?: { apiBase: string; bugs: Bug[] };
  }
}

export const config = window.APP_CONFIG ?? { apiBase: 'http://api.localtest.me:8080', bugs: [] };

/** A deliberate bug switched on for this deployment, for the lab's failure exercises. */
export const bug = (name: Bug) => config.bugs.includes(name);
