# Stijn Suy Faunabeheer – stijnsuy.be

Statische nabouw van de oude WordPress-site (Themify Ultra): één pagina met dezelfde secties, teksten en foto's.

- **Homepage:** `src/pages/index.astro` (hero, onze services, diersoorten, werkwijze, ons personeel, impressie, FAQ, contact).
- **Foto's:** `src/assets/fotos/` (originelen van de oude site), galerij in `src/assets/fotos/impressie/` (volgorde = bestandsnaam).
- **Klantgegevens, beschikbaarheid en regio's:** `src/site.config.ts`.
- **Formulier:** via de mailbox info@stijnsuy.be (MXroute, everest.mxrouting.net). Secret `SMTP_PASSWORD` + `TURNSTILE_SECRET_KEY` op de Worker.
- **Oude adressen** (cookiebeleid, privacy-pdf's) worden doorverwezen in `public/_redirects`.

---

## Over de starter

Technisch fundament voor statische klantsites op Cloudflare. Dit is **geen kant-en-klare site**: zoals bij de Bricks blueprint zitten hier alleen header, footer, enkele standaardsecties en de techniek in. De homepage en de andere pagina's bouwen we per klant zelf.

## Wat zit erin

| Onderdeel | Waar |
|---|---|
| Klantgegevens, menu, formulier, mailverzending, analytics, privacy | `src/site.config.ts` |
| Huisstijl: kleuren, spacing, afrondingen | `src/styles/tokens.css` |
| Lettertypes (automatisch zelf gehost) | `astro.config.mjs` → `fonts` |
| Basisstijlen en hulpklassen (`.container`, `.section`, `.btn`, `.stack`, `.prose`) | `src/styles/global.css` |
| Layout met SEO, header, footer en cookiebanner | `src/layouts/BaseLayout.astro` |
| Standaardsecties: CTA, contactblok, FAQ, galerij met lightbox | `src/components/sections/` |
| Contactformulier (Turnstile, verzendlimiet, SMTP of Brevo) | `ContactForm.astro`, `src/pages/api/contact.ts`, `src/lib/mail.ts` |
| Privacyverklaring, automatisch opgebouwd uit de config | `src/pages/privacy.astro` |
| Beveiligingsheaders (HSTS, CSP, …) | `public/_headers` |
| 301-doorverwijzingen | `public/_redirects` |
| Vaste velden voor diensten, realisaties en blog (zoals ACF) | `src/content.config.ts` |
| 404, bedankt, robots.txt, sitemap | `src/pages/` + automatisch |

## Werkwijze per klant

1. **Repo aanmaken:** op GitHub "Use this template" en de repo naar de klant noemen (bv. `gotink-schilderwerken`).
2. **Basis invullen:** `site.config.ts`, `tokens.css` en de lettertypes in `astro.config.mjs`. Logo in `/public` en in `Header.astro`.
3. **Pagina's bouwen:** homepage en andere pagina's vrij in `src/pages/`. Secties die alleen voor deze klant zijn in `src/components/sections/`.
4. **Herhalende inhoud** (diensten, realisaties, blog): markdown in `src/content/<collectie>/`. Ongebruikte collecties weghalen uit `content.config.ts`.
5. **Foto's:** in `src/assets/` (niet in `public/`) en tonen met `<Image>` of `<Picture>` uit `astro:assets`. Astro maakt er tijdens de build WebP/AVIF in de juiste maten van. Originelen vooraf verkleinen tot max. ± 2400 px breed.
6. **Cloudflare:**
   - Worker koppelen aan de repo (build `npm run build`, deploy `npx wrangler deploy`) en de naam in `wrangler.jsonc` aanpassen.
   - `namespace_id` van de verzendlimiet in `wrangler.jsonc` uniek maken.
   - Turnstile-widget aanmaken; site key in `site.config.ts`.
   - Secrets instellen: `TURNSTILE_SECRET_KEY` + `SMTP_PASSWORD` (bij `provider: 'smtp'`) of `BREVO_API_KEY` (bij `provider: 'brevo'`).
7. **Bij een overzet van een bestaande site:** alle oude URL's doorverwijzen in `public/_redirects`.
8. **Live zetten:** domein bij `routes` in `wrangler.jsonc`, `site.url` invullen, `noindex` op de homepage weghalen.
9. **Meten:** Search Console (domeineigendom, verificatie via DNS-TXT in Cloudflare, `sitemap-index.xml` indienen), GA4-id in `site.config.ts`, GA4 koppelen aan Search Console, site toevoegen aan de uptime-monitoring.

## Mailverzending

- **`smtp`** (standaard): via de eigen mailbox van de klant, bv. een `website@`-adres bij MXroute. Poort 465 (TLS) of 587 (STARTTLS). De afzender moet het adres van die mailbox zijn.
- **`brevo`**: via de Brevo API, met een geverifieerde afzender.

Het formulier slaat niets op: de gegevens gaan alleen door naar de mailbox.

## Externe inhoud insluiten

De Content-Security-Policy in `public/_headers` laat alleen de eigen site, Turnstile en Google Analytics toe. Sluit een klant iets anders in (Google Maps, YouTube, Calendly, …), voeg dat domein dan toe aan de juiste regel (`frame-src`, `script-src`, `img-src`) en zet de dienst bij `privacy.extraProcessors`.

## Checklist voor de livegang

- [ ] `site.url` = het echte domein
- [ ] Echte Turnstile-sleutels (de testsleutel uit de starter laat alles door)
- [ ] Formulier getest: mail komt aan, reply-to is de bezoeker
- [ ] `privacy.retention` en `privacy.updated` ingevuld, `extraProcessors` volledig
- [ ] `og-image.jpg` (1200×630) en favicon van de klant
- [ ] Geen `noindex` meer op pagina's die gevonden moeten worden
- [ ] Doorverwijzingen voor oude URL's (bij een overzet)
- [ ] Search Console geverifieerd en sitemap ingediend
- [ ] GA4-id ingevuld (of bewust leeg: dan ook geen cookiebanner)
- [ ] Uptime-monitoring toegevoegd

## Lokaal

```bash
npm install
npm run dev        # ontwikkelserver
npm run build      # bouwen naar dist/
npm run check      # typecontrole
npm run preview    # gebouwde site + formulier lokaal draaien (wrangler)
```

Formulier lokaal testen: kopieer `.dev.vars.example` naar `.dev.vars`.

## Verbeteringen aan de starter

Een sterke sectie die je bij een klant bouwde en die herbruikbaar is? Zet een generieke versie in `src/components/sections/` van deze starter. Bestaande klantsites krijgen die niet automatisch: het is een gereedschapskist, geen gedeelde codebase.

> De privacyverklaring is een sjabloon en geen juridisch advies: laat het één keer nalezen.
