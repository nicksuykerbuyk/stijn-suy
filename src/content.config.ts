/**
 * Vaste velden voor inhoud die zich herhaalt (vergelijkbaar met ACF-veldgroepen).
 * Enkel gebruiken waar het zinvol is: diensten, realisaties, blog, team…
 * Eenmalige pagina's (homepage, over ons) bouw je gewoon vrij in src/pages.
 *
 * Elk item = één markdownbestand in src/content/<collectie>/.
 * Bestanden die met _ beginnen worden genegeerd (handig voor drafts).
 * Ongebruikte collecties mag je per klant gewoon weghalen.
 */
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const diensten = defineCollection({
  loader: glob({ base: './src/content/diensten', pattern: '**/[^_]*.md' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      /** Korte intro voor overzichten en de meta description */
      summary: z.string().max(170),
      image: image().optional(),
      imageAlt: z.string().optional(),
      order: z.number().default(0),
      seoTitle: z.string().optional(),
    }),
});

const realisaties = defineCollection({
  loader: glob({ base: './src/content/realisaties', pattern: '**/[^_]*.md' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      summary: z.string().max(170).optional(),
      location: z.string().optional(),
      date: z.coerce.date().optional(),
      cover: image(),
      coverAlt: z.string(),
      gallery: z.array(z.object({ src: image(), alt: z.string() })).default([]),
    }),
});

const blog = defineCollection({
  loader: glob({ base: './src/content/blog', pattern: '**/[^_]*.md' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string().max(170),
      date: z.coerce.date(),
      updated: z.coerce.date().optional(),
      cover: image().optional(),
      coverAlt: z.string().optional(),
      draft: z.boolean().default(false),
    }),
});

export const collections = { diensten, realisaties, blog };
