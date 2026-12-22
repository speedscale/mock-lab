import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '../journeys',
  outputDir: process.env.PERIMETER_ARTIFACTS,
  use: { baseURL: 'http://127.0.0.1:43170', trace: 'on', video: 'on' },
});
