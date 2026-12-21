# Running areyougay.fun

Open [index.html](../index.html) to play with the built-in samples. For camera access and sharing tests, use localhost or HTTPS.

## Local preview

Use Node.js 22 or newer and Google Chrome. From the project root, run

```sh
npm ci
npm run build
npm start
```

Open [localhost:47361](http://localhost:47361/). You can also run `npm run local` for [127.0.0.1:47642](http://127.0.0.1:47642/). `npm start` loads Cloudflare settings from `local/.env` when present. Keep credentials out of source control. The optional [comparison studio](../local/README.md) runs with `npm run studio`.

## Working on the game

- Edit the interface in `src/page.html`, `src/style.css` and `src/app.js`. The build embeds the fonts and images in the standalone page.
- The meter and punchlines live in `src/shared.js`. The scoring logic lives in `src/ai.js` and `src/scoring.js`.
- Sharing uses `src/share.js`, `src/metadata.js` and `src/render-card.js`. The home preview is served at `/social.jpg`. A score-only result at `/r/87` uses `/media/87/card.jpg`. Sharing a photo posts only its composed selfie-and-meter JPEG to `/api/share`, stores it in `local/.shared` during local development, and returns an unguessable `/?r={score}-{uuid}` link whose X/Open Graph image includes the selfie and meter.
- Run `npm test` for Worker and browser checks. Run `node shots.js` to refresh the screenshots in `previews/`.

## Cloudflare

Build with `npm run build` before checking the Worker bundle with `wrangler deploy --dry-run`. See [wrangler.jsonc](../wrangler.jsonc) for the custom domain, static assets, Workers AI binding and R2 bucket for shared cards. Cloudflare usage charges may apply.

For an authorized release, run `wrangler deploy` with access to the areyougay.fun zone.
