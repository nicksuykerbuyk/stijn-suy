/**
 * Maakt public/apple-touch-icon.png (180×180) uit public/favicon.svg.
 * iPhone/iPad gebruiken dit icoon als iemand de site aan het beginscherm toevoegt.
 * Transparante hoeken worden opgevuld met de eerste fill-kleur uit de SVG
 * (iOS maakt zelf de afgeronde hoeken).
 *
 * Gebruik (eenmalig per klant, na het aanpassen van favicon.svg):
 *   npm run icons
 * Tip: staat er tekst in de SVG, installeer dat lettertype dan lokaal,
 * anders valt de tekst terug op een standaardlettertype.
 */
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';

const svg = await readFile(new URL('../public/favicon.svg', import.meta.url));
const background = /fill="(#[0-9a-fA-F]{3,8})"/.exec(svg.toString())?.[1] ?? '#ffffff';

await sharp(svg, { density: 1200 })
  .resize(180, 180)
  .flatten({ background })
  .png()
  .toFile(new URL('../public/apple-touch-icon.png', import.meta.url).pathname);

console.log(`public/apple-touch-icon.png gemaakt (achtergrond ${background})`);
