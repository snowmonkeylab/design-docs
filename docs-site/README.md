# Design docs site

A [Starlight](https://starlight.astro.build) site built from the repo's `grounding/` folder and published to GitHub Pages by `.github/workflows/docs.yml`.

## How it works

The site reads `grounding/` directly (no copy step):

- `src/content.config.ts` loads the markdown files. Each folder's `README.md` becomes that folder's landing page, and the title comes from frontmatter, else the first `# Heading`, else the file name.
- `src/grounding-plugin.mjs` removes that first heading (Starlight renders the title) and rewrites relative `.md` links to site URLs, so the files still read correctly on GitHub.
- `astro.config.mjs` builds the sidebar: one collapsible group per top-level folder in `grounding/`, so a new design folder appears automatically.

` ```mermaid ` code blocks render as diagrams, search is built in, and `starlight-links-validator` fails the build on broken links.

Only markdown files are loaded; images and other files in `grounding/` are not served.

## Local preview

```sh
cd docs-site
npm install
npm run dev
```

## One-time GitHub setup

Go to **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**. Pages sites are public unless the org is on GitHub Enterprise Cloud and the site's visibility is set to **Private**.

## Options

- `GROUNDING_DIR`: path to the grounding folder (default `../grounding`)
- `SITE_TITLE`: site title (set in the workflow)
- Custom sidebar order: add `sidebar: { order: 1 }` to a page's frontmatter
