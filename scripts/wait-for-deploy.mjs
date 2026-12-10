/**
 * Voor de klikronde op GitHub: bepaalt welk adres getest wordt en wacht tot
 * Cloudflare de nieuwe versie online heeft (herkenbaar aan /build.txt).
 * Schrijft KLIKRONDE_URL en KLIKRONDE_LIVE naar $GITHUB_ENV.
 * Nog geen adres (nieuwe repo: url is example.be en previewUrl is leeg)? Dan
 * schrijft het KLIKRONDE_SKIP=1 en wordt de klikronde overgeslagen, zonder foutmail.
 */
import { readFile, appendFile } from 'node:fs/promises';
import { execSync } from 'node:child_process';

const config = await readFile(new URL('../src/site.config.ts', import.meta.url), 'utf8');
const pick = (key) => new RegExp(`\\b${key}:\\s*['"]([^'"]*)['"]`).exec(config)?.[1] ?? '';
const live = !/\blive:\s*false\b/.test(config);
const url = (process.env.KLIKRONDE_URL || (live ? pick('url') : pick('previewUrl'))).replace(/\/$/, '');
const sha = process.env.EXPECTED_SHA;

if (!url || /example\.be/.test(url)) {
  console.log('::notice::Klikronde overgeslagen: nog geen adres om te testen (vul previewUrl of url in site.config.ts in).');
  if (process.env.GITHUB_ENV) await appendFile(process.env.GITHUB_ENV, 'KLIKRONDE_SKIP=1\n');
  process.exit(0);
}
if (process.env.GITHUB_ENV) {
  await appendFile(process.env.GITHUB_ENV, `KLIKRONDE_URL=${url}\nKLIKRONDE_LIVE=${live && !process.env.KLIKRONDE_URL ? 1 : 0}\n`);
}
console.log(`Te testen: ${url}${live ? ' (live)' : ' (preview)'}`);

if (sha) {
  const deadline = Date.now() + 15 * 60_000;
  for (;;) {
    const res = await fetch(`${url}/build.txt?klikronde=${Date.now()}`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) BillieBranding-Klikronde', Accept: 'text/plain,*/*' },
    }).catch((e) => ({ ok: false, status: String(e) }));
    const online = res.ok ? (await res.text()).trim() : undefined;
    if (!res.ok) console.log(`build.txt: ${res.status}`);
    if (online === sha) break;
    // Staat er al een nóg nieuwere versie online (die deze commit bevat)? Dan ook goed.
    if (online && /^[0-9a-f]{40}$/.test(online)) {
      try {
        execSync(`git merge-base --is-ancestor ${sha} ${online}`, { stdio: 'ignore' });
        console.log(`Er staat al een nieuwere versie online (${online.slice(0, 7)}).`);
        break;
      } catch {}
    }
    if (Date.now() > deadline) {
      console.error(`De nieuwe versie (${sha.slice(0, 7)}) staat na 15 minuten nog niet online (nu: ${online?.slice(0, 7) ?? 'onbekend'}). Is de Cloudflare-build mislukt?`);
      process.exit(1);
    }
    await new Promise((r) => setTimeout(r, 15_000));
  }
  console.log('Nieuwe versie staat online.');
}
