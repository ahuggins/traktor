# Traktor dev readme

For changing Traktor. To use it, see the [README](README.md).

## Set up

Needs Node 24+, Google Chrome and Git.

```sh
git clone git@github.com:ahuggins/traktor.git
cd traktor
npm install   # also builds, through "prepare"
npm link      # makes `traktor` run this copy
```

Update your copy with `git pull && npm install`. `traktor update` is for installed releases, and refuses to run from a Git copy.

## Everyday commands

| Command                       | What it does                                        |
| ----------------------------- | --------------------------------------------------- |
| `npm run build`               | Builds `src/` into `dist/` and the web page         |
| `npm test --ignore-scripts`   | Runs the tests, without the linter in `posttest`    |
| `npm run watch -w web`        | Rebuilds the web page, and open pages reload        |
| `bin/dev <command>`           | Runs a command from the TypeScript source           |

`traktor` runs the built code, so build after changing `src/`. A running `traktor view` also needs restarting to pick up server changes.

## Where things are

| Path                | What's in it                                                     |
| ------------------- | ---------------------------------------------------------------- |
| `src/commands/`     | One file per command; the file name is the command name          |
| `src/browser.ts`    | Drives Chrome with Playwright                                    |
| `src/scrape.ts`     | The page by page loop, with retries and pauses                   |
| `src/parser.ts`     | Reads listings out of a results page                             |
| `src/store.ts`      | Saves listings, leaving out repeats                              |
| `src/skipped.ts`    | Records why listings were left out                               |
| `src/runs.ts`       | The `run.json` record                                            |
| `src/export.ts`     | CSV export                                                       |
| `src/config.ts`     | Settings                                                         |
| `src/viewer.ts`     | The local server behind `traktor view`                           |
| `src/resumer.ts`    | Start, resume and stop from the web page                         |
| `web/`              | The page itself: React, Tailwind and shadcn, built to `assets/view.html` |

Two commands are only for debugging: `preview <saved.html>` shows what the parser reads from a saved page, and `parse-source` parses HTML passed to it.

## Data on disk

- `~/.traktor/config.json`: filetype and runs folder
- `~/.traktor/chrome-profile`: the Chrome profile Traktor uses
- `~/Desktop/traktor_runs/<date>_<time>_<category>/`: `run.json`, `listings.jsonl`, `skipped.jsonl` and sometimes `listings.csv`

## Good to know

- **Permission.** Machinery Pete gave permission to collect their data. Because of that, `browser.ts` starts Chrome with `--disable-blink-features=AutomationControlled`; without it the site serves an empty page.
- **The first response looks wrong.** The site answers with status 247, then serves the real page about 10 seconds later. `load` waits for the listings.
- **Listings may be missed on long runs.** The site's order can shift between pages when the search has no sort set, so some listings repeat (and are skipped) while others may never appear.
- **The site's error page.** A page with "unknown error" and "back on track" is reloaded once. After that the run records `attention`, the view page raises an alert, and `load` waits up to 30 minutes, reloading every minute.
- **One scrape at a time.** They share one Chrome profile.

## Releasing

[.github/workflows/build.yml](.github/workflows/build.yml) builds and tests every push and pull request. A push to `master` also publishes a release with `traktor.tgz` attached, which is what the install line and `traktor update` download.

The version is one patch above the last release tag, worked out by `.github/next-version.js`. To start a new minor or major version, raise `version` in `package.json`. The workflow doesn't commit the number back, so `package.json` can be behind the latest release.
