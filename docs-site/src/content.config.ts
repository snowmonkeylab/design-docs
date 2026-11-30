import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { docsSchema } from '@astrojs/starlight/schema';
import { ExtendDocsSchema } from 'starlight-theme-black/schema';
import { slug as slugify } from 'github-slugger';

// Reads the repo's grounding/ folder directly: no copy step, and the files need
// no Starlight frontmatter.
//  - README.md in any folder becomes that folder's index page
//  - the title comes from frontmatter, else the first "# Heading", else the file name
//    (the heading is stripped from the body by the mdast plugin in astro.config.mjs)
export const GROUNDING_DIR = fileURLToPath(
  new URL(process.env.GROUNDING_DIR ?? '../grounding', new URL('..', import.meta.url)),
);

const MD_EXT = /\.(md|mdx|markdown)$/i;
const prettify = (name: string) => name.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

function titleFromFile(filePath: string): string {
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
  const h1 = raw.match(/^#\s+(.+?)\s*#*\s*$/m);
  if (h1) return h1[1].trim();
  const base = path.basename(filePath).replace(MD_EXT, '');
  return /^(readme|index)$/i.test(base) ? prettify(path.basename(path.dirname(filePath))) : prettify(base);
}

const groundingLoader = () => {
  const inner = glob({
    base: GROUNDING_DIR,
    pattern: '**/[^_.]*.{md,mdx}',
    generateId: ({ entry }) => {
      const parts = entry.replace(MD_EXT, '').split('/');
      // A folder's README is that folder's page; the root README is the home page.
      if (/^(readme|index)$/i.test(parts[parts.length - 1])) parts.pop();
      return parts.length ? parts.map((s) => slugify(s)).join('/') : 'index';
    },
  });
  return {
    name: 'grounding-loader',
    load: (ctx: Parameters<typeof inner.load>[0]) =>
      inner.load({
        ...ctx,
        parseData: (e) =>
          ctx.parseData({
            ...e,
            data: { ...(e.data as object), title: (e.data as any).title ?? titleFromFile(e.filePath!) },
          }),
      }),
  };
};

export const collections = {
  docs: defineCollection({ loader: groundingLoader(), schema: docsSchema({ extend: ExtendDocsSchema }) }),
};
