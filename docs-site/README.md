# Design docs site

A [Starlight](https://starlight.astro.build) site built from the repo's `grounding/` folder and published to GitHub Pages by `.github/workflows/docs.yml`.

## How it works

`npm run build` runs `scripts/sync-grounding.mjs` first. That script copies `grounding/` into `src/content/docs/` (git-ignored) and:

- turns each folder's `README.md` into that folder's landing page
- takes the page title from the first `# Heading` (or the file name), so grounding files need no frontmatter
- rewrites relative `.md` links to site URLs and copies images and other files as they are

The sidebar has one collapsible group per top-level folder in `grounding/`, so a new design folder appears automatically. ` ```mermaid ` code blocks render as diagrams, and search is built in.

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
