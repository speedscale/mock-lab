import { defineConfig } from '@playwright/test';

// A replay sets the base URL and the proxy over this config. Run on your own
// with FRONTEND=http://localhost:4173 npx playwright test.
export default defineConfig({
  testDir: '.',
  fullyParallel: true,
  // One browser at a time: in a cluster, os.cpus() reports the node's CPUs,
  // not the pod's limit, and Playwright's default starts that many browsers.
  workers: 1,
  retries: 0,
  use: {
    baseURL: process.env.FRONTEND ?? 'http://localhost:4173',
    trace: 'retain-on-failure',
  },
});
