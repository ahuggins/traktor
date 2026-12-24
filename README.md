# Traktor

## Set up (one time)

**1. Install Google Chrome**, if you don't have it: [google.com/chrome](https://www.google.com/chrome).

**2. Open the Terminal.** Press `cmd + space`, type `Terminal` and press Enter. The application Terminal should enter, this is where you will type Traktor's commands.

**3. Install Node.** Traktor needs version 24 or later. Check what you have:

```sh
node -v
```

If the number is below `v24`, or you see "command not found", download the "LTS" installer from [nodejs.org](https://nodejs.org/en/download/) and double click it. Then close the Terminal and open it again.

**4. Install Traktor:**

```sh
npm install -g https://github.com/ahuggins/traktor/releases/latest/download/traktor.tgz
```

If it says permission denied (`EACCES`), run it again with `sudo` in front and enter your Mac password.

## Start Traktor

In the Terminal, run:

```sh
traktor view
```

Traktor's page opens in your web browser. You do everything from there.

Keep that Terminal window open while you use the page. Press `ctrl + C` in it to close Traktor, which also stops any run that is going.

## Get your results

1. Click "New run" on Traktor's page. (The first time, you are already there.)
2. On Machinery Pete's [auction results page](https://www.machinerypete.com/auction_results?manual_sort=&old_location_str=&category=tractors&make_name=&model_name=&year%5Bmin%5D=&year%5Bmax%5D=&price%5Bmin%5D=&price%5Bmax%5D=&hours%5Bmin%5D=&hours%5Bmax%5D=&sale_date%5Bmin%5D=&sale_date%5Bmax%5D=&sale_type=&country=&commit=Submit+Filters&sort_term=auction_listing_sold_date_recent_first&limit=72), set up the search you want.
3. **Submit the filter form (MOST IMPORTANT).** This puts your filters into the address.
4. After the page reloads, copy the address from the top of your browser.
5. Paste it into Traktor's page and click "Start scraping".

A separate Chrome window opens, and Traktor works through every page of the search. Leave that window open while it does. You can keep using your normal Chrome, which Traktor doesn't touch. Big searches take a long time, so try a narrow one first.

## Manage your runs

On Traktor's page you can:

- see every run and whether it finished
- look through and filter its listings
- download the results as CSV (for Excel or Numbers) or JSONL
- stop a run, or resume one that didn't finish
- see which listings were skipped, and why

The results are also in the `traktor_runs` folder on your Desktop, with one folder for each run.

## If Machinery Pete shows an error

Sometimes the site shows an error page. Traktor pauses, and its page shows a red alert. Press `cmd + R` in Traktor's Chrome window, and it carries on.

## Settings

| To                                         | Run                    |
| ------------------------------------------ | ---------------------- |
| Also save a CSV file at the end of each run | `traktor filetype csv` |
| Go back to JSONL only                      | `traktor filetype jsonl` |
| Save runs in a different folder            | `traktor setup`        |
| Get the latest version of Traktor          | `traktor update`       |
| List all commands                          | `traktor help`         |

---

Working on the code? See the [Dev readme](DEVELOPMENT.md).
