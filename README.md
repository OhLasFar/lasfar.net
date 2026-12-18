# LasFar.net

Bilingual portfolio with PixTray, ZoneLock, Dispattern and automatically published GitHub projects. Run with Node.js 20 or newer. No additional runtime packages are needed.

- `npm start` starts the site at http://localhost:3000. Set PORT for a different local port.
- `npm test` runs the server tests without depending on GitHub.
- `npm run dev` enables Node watch mode. Restart after editing static assets, which are loaded at startup.

## Pages and languages

The routes /pixtray, /zonelock and /dispattern select /en or /fr using the visitor's language cookie first, then Accept-Language. Localized URLs always take precedence. The sitemap lists eight canonical pages plus two pages for every additional repository.

`server.js` renders the shell from `site/layout.html`. The page bodies come from `site/index.html`, `site/dispattern.html`, `product.js` and `project-feed.js`. The shared JSON dictionaries in `locales/` are augmented by the matching project translations. Motion starts on for a new visitor. The footer switch saves an explicit choice in local storage.

## Publish a new GitHub project

1. Add the topic `lasfar-net` to a public repository owned by OhLasFar. Only mark repositories whose commit titles, release notes and documentation are meant to appear on the site.
2. Add an introductory paragraph to README.md and README.fr.md on the default branch. Use standard level-two headings for guide links.
3. Check the homepages and /sitemap.xml after the next refresh. A repository named Future-App appears at /en/future-app and /fr/future-app. Remove the topic to remove these pages on the next successful refresh. PixTray and ZoneLock always keep their custom pages. Names that conflict with site routes are reserved.

To update the page copy from a repository, optionally commit a file named `lasfar.json` at its root. Use plain text. For example, a project can supply its introduction and localized update summary.

```json
{
  "en": {
    "lead": "A small tool to organize your desktop.",
    "updates": "You can now save window layouts."
  },
  "fr": {
    "lead": "Un petit outil pour organiser ton bureau.",
    "updates": "Tu peux maintenant enregistrer tes dispositions de fenêtres."
  }
}
```

The two custom applications also accept the existing text keys from their files in `locales/`, including `headline`, `desc` and FAQ answers. Additional projects support `title` and `desc` for metadata. Removing a field restores the built-in copy. Commit subjects remain in the original language. French pages use translated release summaries when available and otherwise offer the original notes under a French label.

## Automatic refresh

`repository.js` reads public GitHub data on startup and approximately every 10 minutes. The delay grows as the number of projects increases to limit API usage. Each cycle checks the default branch, the four most recent commits, repository metadata and the latest stable release. Changes in the commit ID trigger a new read of the documentation, optional copy and the mapped PixTray and ZoneLock PNG screenshots. Update `screenshots()` when renaming image paths. Custom layouts, hand-written demonstrations and videos stay in this site.

`releases.js` expects stable vX.Y.Z tags and matching Windows installers for the two custom pages. Incomplete uploads keep the last working installer. Downloads point directly to GitHub. Extra projects link to their release page.

The server builds both languages and the sitemap in memory before swapping the active routes. It caches successful data under `~/.cache/lasfar-net/projects-v1.json`. Set LASFAR_CACHE to change this directory. After an outage it can restart from the cache or use the bundled artwork and known versions. No visitor request waits for GitHub.

## Artwork and documentation

- PixTray screenshots and logo come from OhLasFar/pixtray at 88b4680, under docs/images and docs/images/fr.
- ZoneLock screenshots, two silent demos and logo come from OhLasFar/ZoneLock at 4299046, under docs/assets. The GIFs are served as WebM with byte ranges for seeking.
- Dispattern uses its own SVG mark, desk and collector on a shared 3840 by 2160 canvas. Both layers must use the same transform. The three Heat Treated images and front-side coverage values are snapshots from dispattern.com for patterns 293, 490 and 80.
- See artwork.md for the illustration prompts. Font licences accompany the WOFF2 files. Social marks come from Simple Icons.
- The legacy Express directories public and views are not served.

## Production

Deploy server.js, product.js, project-feed.js, releases.js, repository.js, locales and site together. Package files and test can be included for testing. PM2 runs the lasfar process as nmony from /opt/lasfar on localhost port 3000 behind Cloudflare Tunnel.

## GitHub Pages migration

The standalone migration/index.html is for the existing OhLasFar/pixtray repository's site/index.html, outside the live LasFar server. Its current Pages workflow publishes that folder. The redirect keeps query parameters and old section links (#how, #agents, #privacy, #compare), with HTML fallbacks. The old English page identifies /en/pixtray as canonical. Publishing this redirect is independent of deploying LasFar.net.
