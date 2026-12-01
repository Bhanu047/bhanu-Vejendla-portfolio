# Bhanu Vejendla: Data Engineering Portfolio

The personal site and blog of Bhanu Vejendla, Senior Data Engineer. Live at [bhanuvejendla.com](https://bhanuvejendla.com/).

It is a static site with no build step. Netlify publishes the repository root.

## Layout

| Path | What it is |
| --- | --- |
| `index.html` | The whole home page: about, tools, experience with the career globe, pipeline diagram, projects, writing, skills, contact |
| `blog/` | One page per post, plus `feed.xml` (RSS) |
| `assets/` | Styles, scripts, logos, globe textures and images |
| `assets/vendor/` | Self-hosted libraries at fixed versions: three.js 0.149.0, GSAP 3.12.5 with ScrollTrigger, Lenis 1.1.13 |
| `notes/` | Fallback copies of the old `/notes/` URLs |
| `_redirects` | Netlify redirects. The old `/notes/*` URLs go to `/blog/*` |
| `_headers` | Netlify security headers, including a Content Security Policy for each page |
| `404.html`, `robots.txt`, `sitemap.xml`, `site.webmanifest` | Standard site files |

## Security

- **Scripts:** every script is served from this domain, except the Cloudflare Web Analytics beacon. The only other outside request is the Google Fonts stylesheet.
- **Content Security Policy:** `_headers` gives each page its own policy (the 404 page carries its own in a meta tag, because Netlify serves it for any unknown path). Scripts are allowed from this domain, from the analytics beacon, and from that page's own inline scripts, which are listed by SHA-256 hash. Any other inline script is blocked. **If you edit an inline `<script>`, recompute its hash in `_headers`, or the browser will block it.** `scripts/check_site.py` fails when a hash is out of date.
- **Other headers:** `nosniff`, `X-Frame-Options: DENY` (with `frame-ancestors 'none'`), a strict referrer policy, a locked-down permissions policy, and HSTS. Only the versioned files in `assets/vendor/` are cached as immutable.
- **CI:** the workflow runs with read-only repository permissions and does not keep the checkout token.
- **Visitor input:** anything typed into the terminal or the ⌘K search is escaped before it is shown.
- **External links:** every external link opens with `rel="noreferrer"`.

## Motion and accessibility

All motion respects the reduced-motion setting, and animations pause when they are off screen or the tab is hidden. If WebGL is unavailable, the career globe is hidden and the job cards use the full width.

## Checks

`python scripts/check_site.py` uses only the standard library. It checks every page for a title, working in-page anchors, local files that exist, image alt text and leftover placeholders, and that every inline script is allowed by its page's CSP.

In CI, `node scripts/check_browser.cjs` loads every page in Chromium at six widths from 360px to 1692px, with and without reduced motion. It fails on any script error or any sideways scroll.

```bash
npm install --no-save --ignore-scripts playwright@1.56.1
npx playwright install chromium
node scripts/check_browser.cjs
```
