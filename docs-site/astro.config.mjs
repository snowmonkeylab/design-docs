// @ts-check
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import starlightThemeBlack from 'starlight-theme-black';
import mermaid from 'astro-mermaid';
import { slug as slugify } from 'github-slugger';
import { satteri } from '@astrojs/markdown-satteri';
import { groundingPlugin } from './src/grounding-plugin.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
// Keep in sync with GROUNDING_DIR in src/content.config.ts.
const groundingDir = path.resolve(root, process.env.GROUNDING_DIR ?? '../grounding');
const base = process.env.BASE_PATH || '/';

// Sidebar built from grounding/: one collapsible group per top-level folder, with
// explicit page lists (a folder's README first, then its pages, then subfolders).
// Adding a new folder or file adds it automatically.
function buildSidebar() {
  if (!fs.existsSync(groundingDir)) return [];
  const mdFile = /\.mdx?$/;
  const isIndex = (n) => /^(readme|index)\.mdx?$/i.test(n);
  const visible = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).filter((e) => !/^[._]/.test(e.name));

  const titleOf = (file) => {
    const raw = fs.readFileSync(file, 'utf8');
    return raw.match(/^title:\s*"?(.+?)"?\s*$/m)?.[1] ?? raw.match(/^#\s+(.+?)\s*#*\s*$/m)?.[1];
  };
  const slugFor = (rel) =>
    rel
      .replace(mdFile, '')
      .split('/')
      .map((s, i, all) => (i === all.length - 1 && /^(readme|index)$/i.test(s) ? '' : slugify(s)))
      .filter(Boolean)
      .join('/');

  const pageItem = (rel) => {
    const file = path.join(groundingDir, rel);
    return {
      slug: slugFor(rel),
      label: titleOf(file) ?? path.basename(rel).replace(mdFile, '').replace(/[-_]+/g, ' '),
    };
  };

  const itemsFor = (relDir) => {
    const entries = visible(path.join(groundingDir, relDir));
    const files = entries
      .filter((e) => e.isFile() && mdFile.test(e.name))
      .sort((a, b) => Number(isIndex(b.name)) - Number(isIndex(a.name)) || a.name.localeCompare(b.name));
    const dirs = entries.filter((e) => e.isDirectory()).sort((a, b) => a.name.localeCompare(b.name));
    return [
      ...files.map((e) => pageItem(path.posix.join(relDir, e.name))),
      ...dirs.map((e) => ({
        label: e.name.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        collapsed: true,
        items: itemsFor(path.posix.join(relDir, e.name)),
      })),
    ];
  };

  const top = visible(groundingDir);
  const rootPages = top
    .filter((e) => e.isFile() && mdFile.test(e.name) && !isIndex(e.name))
    .map((e) => pageItem(e.name));
  const groups = top
    .filter((e) => e.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((e) => {
      const index = visible(path.join(groundingDir, e.name)).find((f) => isIndex(f.name));
      const label =
        (index && titleOf(path.join(groundingDir, e.name, index.name))) ??
        e.name.replace(/[-_]+/g, ' ');
      return { label, collapsed: true, items: itemsFor(e.name) };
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
      plugins: [
        // Shadcn-style theme. Its "Open in ChatGPT/Claude" page actions are off: they
        // send page URLs to external services, which internal docs shouldn't do.
        starlightThemeBlack({ docs: { showMarkdownActions: false } }),
      ],
    }),
  ],
});
