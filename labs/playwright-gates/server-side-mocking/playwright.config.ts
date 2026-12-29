import { defineConfig } from '@playwright/test';

const proxy = 'http://127.0.0.1:4140';

export default defineConfig({
  workers: 1,
  webServer: [
    {
      command: 'exec "$PROXYMOCK" mock --in "$STOCK_RECORDING" --no-passthrough --no-out --no-cert-install',
      port: 4140,
    },
    {
      command: 'node app.cjs 3011',
      env: { NODE_USE_ENV_PROXY: '0', http_proxy: '', HTTP_PROXY: '' },
      port: 3011,
    },
    {
      command: 'node --use-env-proxy app.cjs 3012',
      env: { http_proxy: proxy, HTTP_PROXY: proxy, no_proxy: '', NO_PROXY: '' },
      port: 3012,
    },
  ],
});
