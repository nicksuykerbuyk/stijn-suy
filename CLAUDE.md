# Instructies voor Claude

Dit is de Astro-starter van Billie Branding (of een klantsite die ervan afgeleid is). Lees eerst `README.md`.

## Uitgangspunten

- **Geen sjabloonsite.** Homepage en pagina's worden per klant op maat ontworpen. Kopieer geen pagina-opbouw van een andere klant tenzij Nick dat vraagt.
- **Huisstijl alleen via `src/styles/tokens.css`.** Gebruik in componenten altijd de CSS-variabelen (`var(--color-primary)`, `var(--space-m)`, …), nooit losse kleurcodes of pixelmaten.
- **Klantgegevens alleen via `src/site.config.ts`.** Geen telefoonnummers, adressen of e-mailadressen hardcoderen in pagina's.
- **Niets verzinnen** in klantteksten: alleen info die Nick gaf of die in de bronnen staat.
- Componenten zijn `.astro` met scoped `<style>`. Geen extra frameworks (React, Tailwind, …) tenzij Nick erom vraagt.
- Favicon: `public/favicon.svg` per klant aanpassen en daarna `npm run icons` (maakt het iPhone-icoon `apple-touch-icon.png`).
- Lettertypes alleen via de Fonts API in `astro.config.mjs` (Astro host ze zelf). Nooit een `<link>` naar Google Fonts of een ander extern CDN (GDPR).
- Foto's in `src/assets/` en tonen met `<Picture formats={['avif', 'webp']}>` uit `astro:assets` (kleinste bestanden), altijd met een zinvolle `alt`. Originelen vooraf verkleinen tot max. ± 2400 px.
- Iets extern ingesloten (Maps, YouTube, …)? Domein toevoegen aan de CSP in `public/_headers` én aan `privacy.extraProcessors`.
- Bij een overzet van een bestaande site: alle oude URL's doorverwijzen in `public/_redirects`.
- Herhalende inhoud via de collecties in `src/content.config.ts`; eenmalige pagina's vrij in `src/pages/`.

## Techniek

- Astro (static) + `@astrojs/cloudflare`. Alle pagina's worden vooraf gebouwd; alleen `src/pages/api/contact.ts` draait als Worker (`prerender = false`).
- Mail via `src/lib/mail.ts`: `smtp` (mailbox van de klant, worker-mailer) of `brevo`, gekozen in `site.form.provider`.
- Secrets (`TURNSTILE_SECRET_KEY`, `SMTP_PASSWORD` of `BREVO_API_KEY`) staan als Secret in Cloudflare, nooit in de repo.
- Publiceren gebeurt via de Cloudflare Worker die aan de repo gekoppeld is: elke push naar `main` gaat live, andere branches krijgen een previewlink.
- Controleer na wijzigingen altijd met `npm run check` en `npm run build`.

## Controle vóór je zegt dat iets klaar is

Een screenshot is geen test. Klik alles echt aan op de preview (workers.dev), op desktopbreedte (± 1440 px) én op gsm-breedte (± 390 px):

- Elke knop en link in header, footer en pagina's, **op elke pagina waar hij staat** (ook de homepage): gebeurt er zichtbaar iets en kom je op de juiste plek?
- Gsm-menu: opent, sluit, de links werken.
- Galerij: foto opent gecentreerd, vorige/volgende, pijltjestoetsen, sluiten met kruisje, Escape en klik ernaast.
- Formulieren: verplichte velden, foutmeldingen, Turnstile zichtbaar. Een echte verzending gaat naar de mailbox van de klant: alleen na ok van Nick.
- Cookiebanner: verschijnt, keuze blijft bewaard.

Pas daarna "klaar" melden, en zeggen wat niet getest kon worden.

**Automatische klikronde:** `tests/klikronde.spec.ts` draait na elke push naar `main` op GitHub (desktop + gsm) en mailt bij een fout. Lokaal: `KLIKRONDE_URL=<adres> npm run klikronde`. Vul `previewUrl` in `site.config.ts` in zolang de site niet live is. Ze vervangt de handmatige ronde niet: ze vangt technische fouten (dode links, knoppen die niets doen, lightbox, formuliercontrole, kapotte foto's, JavaScript-fouten), niet of iets logisch is voor een bezoeker.
