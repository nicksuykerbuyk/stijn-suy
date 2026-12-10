/**
 * Automatische klikronde (zie tests/klikronde.spec.ts).
 * Lokaal:  KLIKRONDE_URL=https://... npm run klikronde
 * Op GitHub draait ze vanzelf na elke push naar main (.github/workflows/klikronde.yml).
 */
import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.KLIKRONDE_URL ?? 'http://localhost:4321';
const channel = process.env.PW_CHANNEL; // lokaal bv. 'chrome'

export default defineConfig({
  testDir: 'tests',
  timeout: 180_000,
  expect: { timeout: 10_000 },
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 1,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL, screenshot: 'only-on-failure', trace: 'retain-on-failure', ...(channel ? { channel } : {}) },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'gsm', use: { ...devices['Pixel 7'] } },
  ],
});
