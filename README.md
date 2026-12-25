# Traktor

Saves auction results for tractors from [Machinery Pete](https://www.machinerypete.com), for Mac.

## Install (one time)

1. Download [Traktor.dmg](https://github.com/ahuggins/traktor/releases/latest/download/Traktor.dmg).
2. Open it and drag **Traktor** into **Applications**.

   <img src="img/install.png" alt="Drag Traktor.app onto the Applications folder" width="500">

3. Open Traktor. The first time, your Mac will say it can't check the app. Click **Done**, open **System Settings → Privacy & Security**, scroll down and click **Open Anyway**.

   <img src="img/override.png" alt="The Open Anyway button in Privacy & Security" width="500">

Nothing else to install.

## Get your results

1. Click **New run**. The first time, click **Get started**.
2. Set your filters on Machinery Pete, which shows inside Traktor.
3. **Submit the filter form (MOST IMPORTANT).** This turns on the next button.
4. Click **Scrape this search**.

Traktor works through every page of the search. Big searches take a long time, so try a narrow one first. You can use other apps meanwhile, and even close Traktor's window: the run carries on, and clicking Traktor in the Dock brings the window back. Quitting (`cmd + Q`) stops the run.

## Your runs

- Click a run on the left to see and filter its listings.
- Download them as **CSV** (for Excel or Numbers) or **JSONL**.
- **Stop** a run, or **Resume** one that didn't finish.
- Right-click a run to **rename** or **delete** it. Deleted runs go to the Trash.
- **View Machinery Pete** shows the run's search on the site, or the page being scraped.

The results are also in the `traktor_runs` folder on your Desktop, with one folder for each run. **View runs data**, above the list of runs, opens it. To save them elsewhere, or to save a CSV file with every run, open **Settings**. You can also choose light or dark there; until you do, Traktor matches your Mac.

## See how far a run has got

While a run is going, the Dock icon has a progress bar and a tractor appears in the menu bar. Hover over the tractor, or right-click the Dock icon, for the page and listing counts.

## Notifications

Traktor sends a Mac notification if a run fails or needs you. Click it to see the run. If your Mac asks whether to allow notifications from Traktor, allow them.

## If Machinery Pete shows an error

Sometimes the site shows an error page. Traktor pauses and shows a red alert. Click **Show run**, then **View Machinery Pete**, and press `cmd + R`. It carries on.

## Get a newer version

In the menu bar, choose **Traktor → Get the Latest Version…**, download `Traktor.dmg` and drag it into Applications, replacing the old one. Your runs and settings stay.

### If you used the Terminal version

Your runs and settings carry over. You can remove the old version with `npm uninstall -g traktor`.

---

Working on the code? See the [Dev readme](DEVELOPMENT.md).
