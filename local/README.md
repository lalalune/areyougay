# AI gayness comparison studio

[Open the studio](http://127.0.0.1:47642/). Start it from the project root with `npm run studio` if the server has stopped. It listens only on 127.0.0.1 and uses the same Clef 2 rubric as the main game.

## One person, two takes

1. Tap a sample or capture, drop, paste or upload a photo you own. A new image gets a local preview. Send it to Clef 2 only when you are ready.
2. Clef returns Femininity, Masculinity, Gayness, Bisexualness, Queerness, Transness and Straightness scores. The overall meter averages Gayness, Queerness and reversed Straightness.
3. Select **Compare a take**. Change the styling or try the built-in black-and-white treatment. Repeat A unchanged to check cache reproducibility. The last column shows B minus A.
4. **Save card** exports a photo-free PNG. **Export data** saves scores in tenths and the model’s weighted indices and level probabilities. No filenames, photos or credentials are exported.

These are exaggerated party-game ratings of visible styling and cultural vibes, not factual identity claims. An incomplete model response produces an error, never a random, fixed or substitute score.

## Data flow and repeatability

The local server uses Sharp to orient the file, remove metadata and create a JPEG no larger than 768 pixels on its long edge. On a cache miss the browser previews that exact JPEG before sending it for evaluation. Cloudflare Clef 2 runs remotely and uses the configured Workers AI account. Account usage charges can apply.

A digest of the normalized image, model and rubric indexes a private JSON file in `local/.scores`. It contains model responses and derived values. The app writes no source images to disk. Repeating an unchanged preview with that cache intact reuses the first valid response, including after a restart. Cropping, re-encoding, deleting the cache or changing the rubric can produce a new result.

## Setup and checks

The ignored `local/.env` file sets the Cloudflare account and Wrangler authentication paths. Alternatively set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` in the server environment. Keep credentials out of browser code.

On a fresh checkout run `npm ci`, then `node --env-file-if-exists=local/.env local/probe.js` to score the four fictional portraits before starting the server. To run the browser tests while the studio is up, use `npm run test:studio`. On the first test run only, `LIVE=1 npm run test:studio` allows scoring the monochrome synthetic sample. The camera tests use a simulated stream.
