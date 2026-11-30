// @ts-check
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import starlightLinksValidator from 'starlight-links-validator';
import mermaid from 'astro-mermaid';
import { slug as slugify } from 'github-slugger';
import { satteri } from '@astrojs/markdown-satteri';
import { groundingPlugin } from './src/grounding-plugin.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
// Keep in sync with GROUNDING_DIR in src/content.config.ts.
const groundingDir = path.resolve(root, process.env.GROUNDING_DIR ?? '../grounding');
const base = process.env.BASE_PATH || '/';

// One sidebar group per top-level design folder in grounding/. Adding a new
// folder adds a new group.
function buildSidebar() {
  if (!fs.existsSync(groundingDir)) return [];
  const entries = fs.readdirSync(groundingDir, { withFileTypes: true }).filter((e) => !e.name.startsWith('.'));
  const mdFile = /\.mdx?$/;

  const titleOf = (file) => {
    const raw = fs.readFileSync(file, 'utf8');
    return raw.match(/^title:\s*"?(.+?)"?\s*$/m)?.[1] ?? raw.match(/^#\s+(.+?)\s*#*\s*$/m)?.[1];
  };

  const rootPages = entries
    .filter((e) => e.isFile() && mdFile.test(e.name) && !/^(readme|index)\./i.test(e.name))
    .map((e) => slugify(e.name.replace(mdFile, '')));

  const groups = entries
    .filter((e) => e.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((e) => {
      const index = fs
        .readdirSync(path.join(groundingDir, e.name))
        .find((f) => /^(readme|index)\.mdx?$/i.test(f));
      const label = (index && titleOf(path.join(groundingDir, e.name, index))) ?? e.name.replace(/[-_]+/g, ' ');
      return { label, collapsed: true, items: [{ autogenerate: { directory: slugify(e.name) } }] };
    });

  return [...rootPages, ...groups];
}

export default defineConfig({
  // Set by the GitHub Actions workflow from the Pages configuration.
  site: process.env.SITE_URL,
  base,
  markdown: {
    // astro-mermaid adds its own plugin to this processor.
    processor: satteri({
      mdastPlugins: [groundingPlugin({ groundingDir, base: process.env.BASE_PATH ?? '' })],
    }),
  },
  integrations: [
    // Renders ```mermaid code blocks as diagrams (must come before starlight).
    mermaid({ theme: 'default', autoTheme: true }),
    starlight({
      title: process.env.SITE_TITLE || 'Design Docs',
      sidebar: buildSidebar(),
      // Fails the build on broken internal links and anchors.
      plugins: [starlightLinksValidator()],
    }),
  ],
});
