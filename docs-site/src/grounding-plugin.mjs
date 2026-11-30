// Sätteri mdast plugin (Astro 7's markdown engine) for pages read straight from grounding/:
//  - drops the first "# Heading" (Starlight renders the title itself), unless the
//    file has its own frontmatter title
//  - rewrites relative links to .md files into site URLs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { slug as slugify } from 'github-slugger';

const MD_EXT = /\.(md|mdx|markdown)$/i;

export function urlFor(relPath, base = '') {
  const parts = relPath.split('/');
  let file = parts.pop().replace(MD_EXT, '');
  if (/^(readme|index)$/i.test(file)) file = '';
  const segs = [...parts, file].filter(Boolean).map((s) => slugify(s));
  return `${base.replace(/\/$/, '')}/${segs.join('/')}${segs.length ? '/' : ''}`;
}

export function groundingPlugin({ groundingDir, base = '' }) {
  // A factory: runs once per document, so `removedH1` is per-page state.
  return ({ fileURL, source }) => {
    if (!fileURL) return null;
    const abs = fileURLToPath(fileURL);
    if (!abs.startsWith(groundingDir + path.sep)) return null;

    const rel = path.relative(groundingDir, abs).split(path.sep).join('/');
    const fromDir = path.posix.dirname(rel);
    const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
    let removedH1 = /^title\s*:/m.test(frontmatter);

    return {
      name: 'grounding',
      heading(node, ctx) {
        if (removedH1 || node.depth !== 1) return;
        removedH1 = true;
        ctx.removeNode(node);
      },
      link(node, ctx) {
        const [target, hash = ''] = node.url.split(/(?=#)/);
        if (!target || /^[a-z][a-z0-9+.-]*:|^\//i.test(target) || !MD_EXT.test(target)) return;
        const resolved = path.posix.normalize(path.posix.join(fromDir, target));
        if (resolved.startsWith('..')) return; // points outside grounding/
        ctx.setProperty(node, 'url', urlFor(resolved, base) + hash);
      },
    };
  };
}
