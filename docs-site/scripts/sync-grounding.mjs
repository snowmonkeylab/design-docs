// Copies the repo's grounding/ folder into Starlight's content directory so the
// grounding files themselves never need Starlight-specific frontmatter.
//
// - README.md in any folder becomes that folder's index page
// - Pages without a frontmatter `title` get one from their first "# Heading",
//   falling back to a prettified file name (the heading is then removed so it
//   isn't shown twice)
// - Relative links to other .md files are rewritten to site URLs
// - Every other file (images, PDFs, etc.) is copied as-is so relative refs work
//
// Usage: node scripts/sync-grounding.mjs   (GROUNDING_DIR overrides ../grounding)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { slug as slugify } from 'github-slugger';

const here = path.dirname(fileURLToPath(import.meta.url));
const siteRoot = path.resolve(here, '..');
const SRC = path.resolve(siteRoot, process.env.GROUNDING_DIR ?? '../grounding');
const DEST = path.join(siteRoot, 'src/content/docs');
const BASE = (process.env.BASE_PATH ?? '').replace(/\/$/, '');
const MD_EXT = /\.(md|mdx|markdown)$/i;

if (!fs.existsSync(SRC)) {
  console.error(`Grounding folder not found: ${SRC}`);
  process.exit(1);
}

fs.rmSync(DEST, { recursive: true, force: true });
fs.mkdirSync(DEST, { recursive: true });

const prettify = (name) =>
  name.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

// Maps a path relative to grounding/ (e.g. "payments/README.md") to its URL.
function urlFor(relPath) {
  const parts = relPath.split(/[\\/]/);
  let file = parts.pop().replace(MD_EXT, '');
  if (/^(readme|index)$/i.test(file)) file = '';
  const segs = [...parts, file].filter(Boolean).map((s) => slugify(s));
  return `${BASE}/${segs.join('/')}${segs.length ? '/' : ''}`;
}

function rewriteLinks(body, fromRel) {
  const fromDir = path.posix.dirname(fromRel.split(path.sep).join('/'));
  return body.replace(/\]\(([^)\s]+?)(#[^)\s]*)?\)/g, (match, target, hash = '') => {
    if (/^[a-z]+:|^\/|^#/i.test(target) || !MD_EXT.test(target)) return match;
    const resolved = path.posix.normalize(path.posix.join(fromDir, target));
    if (resolved.startsWith('..')) return match; // points outside grounding/
    return `](${urlFor(resolved)}${hash})`;
  });
}

function transformMarkdown(raw, relPath) {
  let front = '';
  let body = raw;
  const fm = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (fm) {
    front = fm[1];
    body = raw.slice(fm[0].length);
  }

  if (!/^title\s*:/m.test(front)) {
    const h1 = body.match(/^#\s+(.+?)\s*#*\s*$/m);
    let title;
    if (h1) {
      title = h1[1].trim();
      body = body.replace(h1[0], '').replace(/^\s*\n/, '');
    } else {
      const base = path.basename(relPath).replace(MD_EXT, '');
      title = /^(readme|index)$/i.test(base)
        ? prettify(path.basename(path.dirname(relPath)) || 'Home')
        : prettify(base);
    }
    front = `title: ${JSON.stringify(title)}\n${front}`.trim();
  }

  return `---\n${front}\n---\n\n${rewriteLinks(body, relPath)}`;
}

let pages = 0;
let assets = 0;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const abs = path.join(dir, entry.name);
    const rel = path.relative(SRC, abs);
    if (entry.isDirectory()) {
      walk(abs);
      continue;
    }
    let outRel = rel;
    if (MD_EXT.test(entry.name)) {
      if (/^readme\.(md|mdx|markdown)$/i.test(entry.name)) {
        outRel = path.join(path.dirname(rel), entry.name.replace(/^readme/i, 'index'));
      }
      const out = path.join(DEST, outRel);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, transformMarkdown(fs.readFileSync(abs, 'utf8'), rel));
      pages++;
    } else {
      const out = path.join(DEST, outRel);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.copyFileSync(abs, out);
      assets++;
    }
  }
}

walk(SRC);

// Starlight needs a home page; create a simple one if grounding/ has none.
const hasHome = ['index.md', 'index.mdx'].some((f) => fs.existsSync(path.join(DEST, f)));
if (!hasHome) {
  const designs = fs
    .readdirSync(SRC, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
    .map((d) => {
      const files = fs.readdirSync(path.join(SRC, d.name)).filter((f) => MD_EXT.test(f)).sort();
      const landing = files.find((f) => /^(readme|index)\./i.test(f)) ?? files[0];
      return landing ? `- [${prettify(d.name)}](${urlFor(`${d.name}/${landing}`)})` : null;
    })
    .filter(Boolean)
    .join('\n');
  fs.writeFileSync(
    path.join(DEST, 'index.md'),
    `---\ntitle: Designs\n---\n\nKey designs in this repository:\n\n${designs}\n`,
  );
  pages++;
}

console.log(`Synced ${pages} pages and ${assets} assets from ${SRC}`);
