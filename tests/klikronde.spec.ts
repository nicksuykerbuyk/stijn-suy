/**
 * Automatische klikronde: doet wat een mens vóór de oplevering met de hand doet,
 * op desktop- én gsm-breedte, voor elke pagina uit de sitemap (+ privacy).
 * Verstuurt NOOIT een echt formulier.
 */
import { test, expect, type Page, type APIRequestContext, type Locator } from '@playwright/test';

const TEST_TURNSTILE_KEY = '1x00000000000000000000AA';
const isLive = process.env.KLIKRONDE_LIVE === '1';

/** Meldingen die niet van de site zelf komen (Turnstile in een testbrowser) */
// Netwerkfouten worden apart getest (kapotte links en afbeeldingen)
const ignoreConsole = (text: string) => /challenges\.cloudflare\.com|turnstile|Private Access Token|preloaded using link preload|^Failed to load resource|^%c/i.test(text);

let pagesCache: string[] | undefined;
/** Pagina's uit de sitemap: die moeten vindbaar zijn (privacy e.d. mogen noindex) */
const inSitemap = new Set<string>(['/']);
async function sitePages(request: APIRequestContext): Promise<string[]> {
  if (pagesCache) return pagesCache;
  const paths = new Set<string>(['/']);
  const locs = (xml: string) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  const index = await request.get('/sitemap-index.xml');
  if (index.ok()) {
    for (const map of locs(await index.text())) {
      const res = await request.get(map);
      if (res.ok()) locs(await res.text()).forEach((p) => (paths.add(p), inSitemap.add(p)));
    }
  }
  const privacy = await request.get('/privacy/');
  if (privacy.ok()) paths.add('/privacy/');
  pagesCache = [...paths];
  return pagesCache;
}

async function open(page: Page, path: string) {
  const res = await page.goto(path, { waitUntil: 'load' });
  expect(res?.status(), `${path} geeft een foutcode`).toBeLessThan(400);
}

/** Opent het gsm-menu als het element daarin verborgen zit */
async function makeReachable(page: Page, el: Locator) {
  if (await el.isVisible()) return true;
  const toggle = page.locator('header button[aria-controls]').first();
  if ((await toggle.count()) && (await toggle.isVisible()) && (await toggle.getAttribute('aria-expanded')) !== 'true') {
    await toggle.click();
    await page.waitForTimeout(250);
  }
  return el.isVisible();
}

test('pagina\'s laden zonder fouten en zonder kapotte afbeeldingen', async ({ page, request }) => {
  for (const path of await sitePages(request)) {
    await test.step(path, async () => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        // Alleen meldingen van de site zelf; ingesloten diensten (Turnstile-iframe) loggen hun eigen ruis
        const from = m.location()?.url ?? '';
        const own = !from || from.startsWith(new URL(page.url() || 'about:blank', 'http://x').origin);
        if (m.type() === 'error' && own && !ignoreConsole(m.text())) errors.push(m.text());
      });
      await open(page, path);
      // Rustig naar beneden scrollen zodat ook uitgestelde (lazy) foto's laden
      const height = await page.evaluate(() => document.body.scrollHeight);
      for (let y = 0; y < height; y += 600) await page.mouse.wheel(0, 600).then(() => page.waitForTimeout(80));
      // Turnstile blijft op de achtergrond verkeer maken, dus niet eindeloos wachten
      await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => {});
      const broken = await page.evaluate(() =>
        Array.from(document.images).filter((i) => i.getAttribute('src') && i.complete && i.naturalWidth === 0).map((i) => i.currentSrc || i.src),
      );
      expect(broken, `kapotte afbeeldingen op ${path}`).toEqual([]);
      expect(await page.locator('h1').count(), `${path} moet precies één h1 hebben`).toBe(1);
      if (isLive && inSitemap.has(path)) {
        expect(await page.locator('meta[name="robots"][content*="noindex"]').count(), `${path} staat live op noindex`).toBe(0);
      }
      expect(errors, `JavaScript-fouten op ${path}`).toEqual([]);
      page.removeAllListeners('pageerror');
      page.removeAllListeners('console');
    });
  }
});

test('interne links en ankers verwijzen naar iets dat bestaat', async ({ page, request, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const targets = new Map<string, Set<string>>(); // pad -> ankers
  for (const path of await sitePages(request)) {
    await open(page, path);
    const hrefs = await page.locator('a[href]').evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href));
    for (const href of hrefs) {
      const url = new URL(href);
      if (url.origin !== origin) continue;
      const set = targets.get(url.pathname) ?? new Set<string>();
      if (url.hash.length > 1) set.add(decodeURIComponent(url.hash.slice(1)));
      targets.set(url.pathname, set);
    }
  }
  for (const [path, anchors] of targets) {
    await test.step(path, async () => {
      const res = await request.get(path);
      expect(res.status(), `link naar ${path} is kapot`).toBeLessThan(400);
      if (anchors.size && /text\/html/.test(res.headers()['content-type'] ?? '')) {
        await open(page, path);
        for (const id of anchors) {
          expect(await page.locator(`[id="${id}"]`).count(), `anker #${id} bestaat niet op ${path}`).toBeGreaterThan(0);
        }
      }
    });
  }
});

test('elke knop en ankerlink doet zichtbaar iets', async ({ page, request }) => {
  for (const path of await sitePages(request)) {
    await open(page, path);
    // Ankerlinks naar dezelfde pagina en knoppen buiten formulieren/lightbox
    const count = await page.locator('header a, main a, footer a, header button, main button').count();
    for (let i = 0; i < count; i++) {
      await open(page, path);
      const el = page.locator('header a, main a, footer a, header button, main button').nth(i);
      const info = await el.evaluate((n) => {
        const a = n as HTMLAnchorElement;
        const isButton = n.tagName === 'BUTTON';
        const url = isButton ? null : new URL(a.href, location.href);
        return {
          inHeader: n.closest('header') !== null,
          controls: n.getAttribute('aria-controls'),
          label: (n.textContent ?? '').trim().slice(0, 40) || n.getAttribute('aria-label') || n.tagName,
          isButton,
          samePageHash: !!url && url.origin === location.origin && url.pathname === location.pathname && url.hash.length > 1 ? url.hash.slice(1) : null,
          skip:
            !!n.closest('form, dialog, [data-gallery-item], .cookie-banner') ||
            (isButton && (n as HTMLButtonElement).type === 'submit') ||
            (isButton && n.closest('header') !== null && n.hasAttribute('aria-controls') && n.getAttribute('aria-controls') === 'site-nav') ||
            n.classList.contains('skip-link') || /naar de inhoud/i.test(n.textContent ?? ''),
        };
      });
      if (info.skip || (!info.isButton && !info.samePageHash)) continue;
      await test.step(`${path} → "${info.label}"`, async () => {
        if (!(await makeReachable(page, el))) return; // niet zichtbaar op deze schermbreedte
        if (info.samePageHash) {
          const target = page.locator(`[id="${info.samePageHash}"]`);
          const before = await page.evaluate(() => scrollY);
          const alreadyVisible = await target.evaluate((t) => {
            const r = t.getBoundingClientRect();
            return r.top >= 0 && r.bottom <= innerHeight;
          });
          await el.click();
          await page.waitForTimeout(700);
          const after = await page.evaluate(() => scrollY);
          await expect(target, `"${info.label}" springt niet naar #${info.samePageHash}`).toBeInViewport();
          expect(alreadyVisible && before === after, `"${info.label}" op ${path} doet niets zichtbaars (doel staat al in beeld)`).toBe(false);
          if (info.inHeader) {
            // Een knop in de header moet naar inhoud leiden (bv. een formulier), niet naar nog een rij knoppen
            const onlyLinks = await target.evaluate((t) => {
              const clone = t.cloneNode(true) as HTMLElement;
              clone.querySelectorAll('a, button').forEach((x) => x.remove());
              return (clone.textContent ?? '').trim() === '' && !t.querySelector('form, img, p, h2, h3');
            });
            expect(onlyLinks, `"${info.label}" in de header springt naar een rij knoppen in plaats van naar inhoud`).toBe(false);
          }
        } else {
          const state = () =>
            page.evaluate(() => ({
              url: location.href,
              expanded: Array.from(document.querySelectorAll('[aria-expanded="true"]')).length,
              dialogs: Array.from(document.querySelectorAll('dialog[open]')).length,
            }));
          if (info.controls && (await el.getAttribute('aria-expanded')) === 'false') {
            // Een uitklapknop: wat hij openklapt, moet eerst dicht zijn
            await expect(page.locator(`[id="${info.controls}"]`), `"${info.label}": uitklapmenu staat al open voor je klikt`).toBeHidden();
          }
          const before = await state();
          await el.click();
          await page.waitForTimeout(500);
          expect(await state(), `knop "${info.label}" op ${path} doet niets`).not.toEqual(before);
        }
      });
    }
  }
});

test('gsm-menu opent en sluit', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'alleen op gsm');
  await open(page, '/');
  const toggle = page.locator('header button[aria-controls]').first();
  await expect(toggle).toBeVisible();
  const menu = page.locator(`#${await toggle.getAttribute('aria-controls')}`);
  await toggle.click();
  await expect(menu).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await toggle.click();
  await expect(menu).toBeHidden();
});

test('galerij: foto opent in het midden, bladeren en sluiten werken', async ({ page, request }) => {
  let tested = false;
  for (const path of await sitePages(request)) {
    await open(page, path);
    const items = page.locator('[data-gallery-item]');
    if ((await items.count()) === 0) continue;
    tested = true;
    await test.step(path, async () => {
      await items.first().scrollIntoViewIfNeeded();
      await items.first().click();
      const dialog = page.locator('dialog[open]');
      await expect(dialog).toBeVisible();
      const img = dialog.locator('img');
      await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
      const vp = page.viewportSize()!;
      const box = (await img.boundingBox())!;
      expect(box.x, 'foto valt links buiten beeld').toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, 'foto valt rechts buiten beeld').toBeLessThanOrEqual(vp.width + 1);
      expect(Math.abs(box.x + box.width / 2 - vp.width / 2), 'foto staat niet horizontaal in het midden').toBeLessThan(vp.width * 0.1);
      expect(box.y + box.height, 'foto valt onderaan buiten beeld').toBeLessThanOrEqual(vp.height + 1);
      // Volgende / vorige
      const first = await img.getAttribute('src');
      await dialog.getByRole('button', { name: /volgende/i }).click();
      await expect(img).not.toHaveAttribute('src', first!);
      await page.keyboard.press('ArrowLeft');
      await expect(img).toHaveAttribute('src', first!);
      // Sluiten: Escape, kruisje en klik naast de foto
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await items.first().click();
      await page.locator('dialog[open]').getByRole('button', { name: /sluiten/i }).click();
      await expect(page.locator('dialog[open]')).toHaveCount(0);
      await items.first().click();
      await page.mouse.click(5, vp.height / 3);
      await expect(page.locator('dialog[open]')).toHaveCount(0);
    });
  }
  test.skip(!tested, 'geen galerij op deze site');
});

test('formulieren: lege inzending wordt tegengehouden, Turnstile staat erop', async ({ page, request }) => {
  let tested = false;
  for (const path of await sitePages(request)) {
    await open(page, path);
    const forms = page.locator('form:has([required])');
    for (let f = 0; f < (await forms.count()); f++) {
      tested = true;
      await test.step(`${path} formulier ${f + 1}`, async () => {
        const form = forms.nth(f);
        const before = page.url();
        await form.locator('[type="submit"]').first().click();
        await page.waitForTimeout(500);
        expect(page.url(), 'leeg formulier werd toch verstuurd').toBe(before);
        expect(await form.locator(':invalid').count(), 'geen verplichte velden gemarkeerd').toBeGreaterThan(0);
        const turnstile = form.locator('.cf-turnstile, [data-sitekey]');
        if (await turnstile.count()) {
          if (isLive) {
            expect(await turnstile.first().getAttribute('data-sitekey'), 'live site gebruikt nog de Turnstile-testsleutel').not.toBe(TEST_TURNSTILE_KEY);
          }
        }
      });
    }
  }
  test.skip(!tested, 'geen formulieren op deze site');
});

test('cookiebanner: keuze blijft bewaard', async ({ page }) => {
  await open(page, '/');
  const banner = page.locator('[aria-label="Cookietoestemming"]');
  test.skip(!(await banner.isVisible().catch(() => false)), 'geen cookiebanner op deze site');
  await banner.getByRole('button').first().click();
  await expect(banner).toBeHidden();
  await page.reload();
  await expect(banner).toBeHidden();
});
