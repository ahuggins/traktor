# Traktor

A Cli tool to help extract data


## Intro/Installation

#### Basic Intro

This is a Node package which used [OCLIF](https://oclif.io/) to be built. That means you will need to install Node and NPM to your machine in order to use it.

## Open a Terminal

The easiest way to get to a Terminal is to open Spotlight (this is opened by `cmd + space`). You should see something that says "Spotlight Search"

In that, type "Terminal", it should show something like:

`Terminal -- Application`

Select that one and it should open a new Terminal.

### Check if Node/NPM are installed

In the "Terminal" run `node -v && npm -v` and if you see two version strings like (X.X.X where X is a number), then you should be good to go to the next step.

The easiest way to do that is to go to [nodejs.org](https://nodejs.org/en/download/) and then choose the appropriate installer.

For Mac you can probably use this link: [node-v16.17.0.pkg](https://nodejs.org/dist/v16.17.0/node-v16.17.0.pkg)

Once downloaded, you may have to double click the file in order for it to install.

### Node/NPM has been installed

We are going to just use Git to share code (I think it's easier than publishing new versions for quick changes because you can update with a `git pull` command rather than me publishing a new version of the Traktor tool, and then you having to update.

Somewhere on your computer, you have a "code" folder, hopefully you can navigate there with terminal commands, if not, just hit me up.

But when you get to the folder you want to store this application, then you need to run:

`git clone git@github.com:ahuggins/traktor.git`

This will create a new folder in the one you are in called `traktor`

Now you will want to `cd traktor` to enter that folder. (You only want to `git clone` one time... just navigate to the folder we just created in the future.)

### Install dependencies

Because this is a Node application (essentially) we need some dependencies in order to run our application. So you will need to run `npm install` in the directory. You will only need to do this after `git pull` in the future.

### Install the `traktor` command

After `npm install`, run this once from the `traktor` folder:

`npm link`

You can then run `traktor` from any folder. After a `git pull`, run `npm install` again to pick up the changes.

### Run Traktor

There is one setting you have to enable in Chrome for all this to work. Go to Chrome, then in the menu bar, go to, "VIEW" -> "DEVELOPER" -> "ALLOW JAVASCRIPT FROM APPLE EVENTS".

^^^^^ THIS HAS to be enabled in order for this to work. If not it will crap out and look like it doesn't do shit. IT IS THIS Setting that allows the `chrome-cli` tool to be able to interact/control Chrome. So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.So do not skip this step.

Most things should be installed now, there are a couple other tools that are required, but I tried to make this easy, so I setup a command you can run that should pull in the other tools needed.

Simply run:

`traktor ready`

What this is doing is checking to see if you have [Homebrew](https://brew.sh/) installed, if you do it does nothing, if you dont it tries to install it.

> You may have to give it permission to install this.

Once Homebrew is installed, it then checks for the `chrome-cli` tool. If it is found, it does nothing, if not, it installs it with homebrew.

Ideally this should be done by running this command, but once those are installed, you should be good to go.

## Looking through your runs

`traktor view` opens a page in your browser showing each run, its status and its listings. Any run can be downloaded as a CSV there, whatever your filetype setting. You can stop a running scrape, or resume one that did not finish, with a button. A run resumed this way also stops if you stop `view`. Press Ctrl+C to stop it.

The page is a React app using shadcn components, in `web/`. `npm install` builds it. While changing it, run `npm run watch -w web` and the open page reloads itself.

## Choosing a filetype

Exports are saved as `.jsonl` (one sale per line). If you would rather open them in Excel or Numbers, run this once:

`traktor filetype csv`

Your choice is remembered. Run `traktor filetype jsonl` to switch back, or `traktor filetype` to see the current setting.

## Scraping data

Run `traktor scrape` to save the search open in Chrome, or give it the address of a search, in quotes:

`traktor scrape "https://www.machinerypete.com/auction_results?category=tractors"`

Each run gets its own folder in `~/Desktop/traktor_runs`, named by date and category. It holds `listings.jsonl` (and `listings.csv` if you chose CSV), a `skipped.jsonl` saying why any listing was left out, and a `run.json` record: the search, pages done, output files and any error. To save runs somewhere else, run `traktor setup`. If a run stops, `traktor resume` carries on with it. If more than one run is unfinished, you pick from a list.

This is probably what you are most interested in.

There are a couple things that are weird, and we may have to make some adjustments.

> SUPER IMPORTANT!
> 
> Only have one tab open with Machinery Pete loaded.
> 
> Also, dont have multiple chrome windows open. Only have one window, and one tab with Machinery Pete open. 
> 
> You can have other tabs open, but just dont have more than one window.

1. You need to have Chrome open in order for this to work
2. You should load Machinery Pete search results for the results you want
   1. As in, set the category, and other filters you want reflected and submit it. You'll want to start from the first page