// @ts-check
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import mermaid from 'astro-mermaid';
import { slug as slugify } from 'github-slugger';

const root = path.dirname(fileURLToPath(import.meta.url));
const contentDir = path.join(root, 'src/content/docs');

// One sidebar group per top-level design folder, built from whatever the sync
// script copied in. Adding a new folder to grounding/ adds a new group.
function buildSidebar() {
  if (!fs.existsSync(contentDir)) return [];
  const entries = fs.readdirSync(contentDir, { withFileTypes: true });
  const titleOf = (file) => {
    const m = fs.readFileSync(file, 'utf8').match(/^title:\s*"?(.+?)"?\s*$/m);
    return m?.[1];
  };

  const rootPages = entries
    .filter((e) => e.isFile() && /\.mdx?$/.test(e.name) && !/^index\./.test(e.name))
    .map((e) => slugify(e.name.replace(/\.mdx?$/, '')));

  const groups = entries
    .filter((e) => e.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((e) => {
      const index = ['index.md', 'index.mdx']
        .map((f) => path.join(contentDir, e.name, f))
        .find((f) => fs.existsSync(f));
      const label = (index && titleOf(index)) ?? e.name.replace(/[-_]+/g, ' ');
      return { label, collapsed: true, items: [{ autogenerate: { directory: slugify(e.name) } }] };
    });

  return [...rootPages, ...groups];
}

export default defineConfig({
  // Set by the GitHub Actions workflow from the Pages configuration.
  site: process.env.SITE_URL,
  base: process.env.BASE_PATH || '/',
  integrations: [
    // Renders ```mermaid code blocks as diagrams (must come before starlight).
    mermaid({ theme: 'default', autoTheme: true }),
    starlight({
      title: process.env.SITE_TITLE || 'Design Docs',
      sidebar: buildSidebar(),
    }),
  ],
});
