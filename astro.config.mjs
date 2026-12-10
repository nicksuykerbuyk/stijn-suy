// @ts-check
import { defineConfig, fontProviders } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import sitemap from '@astrojs/sitemap';
import { site } from './src/site.config';

export default defineConfig({
  // Commit van deze build (Cloudflare Workers Builds), zichtbaar op /build.txt voor de automatische klikronde.
  vite: { define: { __BUILD_ID__: JSON.stringify(process.env.WORKERS_CI_COMMIT_SHA ?? 'lokaal') } },
  site: site.url,
  // Pagina's worden vooraf als HTML gebouwd; enkel /api/contact draait als Worker.
  output: 'static',
  // Geen sessies nodig (scheelt een KV-namespace per site).
  session: false,
  // Pagina's vooraf laden zodra een link in beeld komt (ook op gsm), zodat een klik meteen opent.
  // Alleen de HTML wordt opgehaald; Astro slaat het over bij "databesparing" of trage verbindingen.
  prefetch: { prefetchAll: true, defaultStrategy: 'viewport' },
  // Afbeeldingen worden tijdens de build geoptimaliseerd, geen Cloudflare Images nodig.
  adapter: cloudflare({ imageService: 'compile' }),
  integrations: [
    sitemap({
      filter: (page) => !['/bedankt/', '/privacy/', '/404/'].some((p) => page.endsWith(p)),
    }),
  ],

  /**
   * Lettertypes. Astro downloadt ze tijdens de build en host ze op de site zelf
   * (geen verbinding met Google of een ander CDN = GDPR-proof).
   * Gebruik in CSS via de cssVariable, zie src/styles/tokens.css.
   *
   * Voorbeelden per klant:
   *   { provider: fontProviders.google(), name: 'Poppins', cssVariable: '--font-brand-heading', weights: [600, 700] }
   *   { provider: fontProviders.fontshare(), name: 'Satoshi', cssVariable: '--font-brand-body', weights: ['400 700'] }
   *   { provider: fontProviders.local(), name: 'Merk', cssVariable: '--font-brand-heading',
   *     options: { variants: [{ weight: '100 900', style: 'normal', src: ['./src/assets/fonts/merk.woff2'] }] } }
   */
  fonts: [
    {
      provider: fontProviders.local(),
      name: 'Roboto',
      cssVariable: '--font-brand-body',
      fallbacks: ['system-ui', 'sans-serif'],
      options: {
        variants: [
          {
            weight: '100 900',
            style: 'normal',
            src: ['./node_modules/@fontsource-variable/roboto/files/roboto-latin-wght-normal.woff2'],
          },
        ],
      },
    },
    {
      provider: fontProviders.local(),
      name: 'Poppins',
      cssVariable: '--font-brand-heading',
      fallbacks: ['system-ui', 'sans-serif'],
      options: {
        variants: [
          {
            weight: 700,
            style: 'normal',
            src: ['./node_modules/@fontsource/poppins/files/poppins-latin-700-normal.woff2'],
          },
        ],
      },
    },
  ],
});
