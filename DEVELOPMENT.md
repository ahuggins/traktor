# Traktor dev readme

For changing Traktor. To use it, see the [README](README.md).

## Set up

Needs a Mac, Node 24+ and Git.

```sh
git clone git@github.com:ahuggins/traktor.git
cd traktor
npm install
npm start
```

## Everyday commands

| Command         | What it does                                      |
| --------------- | ------------------------------------------------- |
| `npm start`     | Builds and opens the app                          |
| `npm test`      | Runs the tests                                    |
| `npm run build` | Builds `src/` into `dist/` and the page           |
| `npm run dist`  | Builds `release/Traktor.dmg`                      |

To try things without touching your own runs: `TRAKTOR_RUNS=/tmp/traktor-test npm start`.

## Where things are

| Path               | What's in it                                                             |
| ------------------ | ------------------------------------------------------------------------ |
| `src/main.ts`      | The app: window, menus, starting and stopping runs                       |
| `src/site.ts`      | The views that show Machinery Pete, and loading a results page           |
| `src/preload.ts`   | What the page can ask of the app, typed by `src/api.ts`                  |
| `src/scrape.ts`    | The page by page loop, with retries and pauses                           |
| `src/parser.ts`    | Reads listings out of a results page                                     |
| `src/store.ts`     | Saves listings, leaving out repeats                                      |
| `src/skipped.ts`   | Records why listings were left out                                       |
| `src/runs.ts`      | The `run.json` record                                                    |
| `src/export.ts`    | CSV export                                                               |
| `src/config.ts`    | Settings                                                                 |
| `src/viewer.ts`    | The local server the page reads runs from                                |
| `web/`             | The page itself: React, Tailwind and shadcn, built to `assets/view.html` |
| `build/`           | The logo: `icon.png` for the app, `icon.svg` for the page                |

## Data on disk

- `~/.traktor/config.json`: filetype and runs folder
- `~/Library/Application Support/Traktor`: the app's cookies and other browser data
- `~/Desktop/traktor_runs/<date>_<time>_<category>/`: `run.json`, `listings.jsonl`, `skipped.jsonl` and sometimes `listings.csv`

## Good to know

- **Permission.** Machinery Pete gave permission to collect their data. Because of that, the app removes its own name and Electron's from the browser's user agent (`main.ts`), so the site sees plain Chrome.
- **The first response looks wrong.** The site answers with status 247, then serves the real page about 10 seconds later. `load` waits for the listings.
- **Listings may be missed on long runs.** The site's order can shift between pages when the search has no sort set, so some listings repeat (and are skipped) while others may never appear.
- **The site's error page.** A page with "unknown error" and "back on track" is reloaded once. After that the run records `attention`, the app raises an alert, and `load` waits up to 30 minutes, reloading every minute.
- **One scrape at a time**, so the site is never asked for two sets of pages at once.

## Releasing

[.github/workflows/build.yml](.github/workflows/build.yml) builds and tests every push and pull request. A push to `master` also publishes a release with `Traktor.dmg` attached, which is what the README links to.

The app is signed ad hoc, not notarized, so macOS asks each user to allow it the first time. Removing that step needs an Apple Developer account, then `identity` and notarization set up under `build.mac` in `package.json`.

The version is one patch above the last release tag, worked out by `.github/next-version.js`. To start a new minor or major version, raise `version` in `package.json`. The workflow doesn't commit the number back, so `package.json` can be behind the latest release.
