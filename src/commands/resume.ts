import {Args, Command, Flags} from '@oclif/core'

import {closeTab, loadPage, openTab} from '../chrome'
import {getFiletype, getRunsDirectory} from '../config'
import {exportAs} from '../export'
import {showInFinder} from '../finder'
import {findRun, isRunning, Run, unfinishedRuns} from '../runs'
import {scrape} from '../scrape'

const inquirer = require('inquirer')

export default class Resume extends Command {
  static description = 'Carry on with a run that did not finish'

  static args = {
    name: Args.string({description: 'Name of a run folder. Leave out to pick from the unfinished runs'}),
  }

  static flags = {
    tab: Flags.string(),
  }

  public async run(): Promise<void> {
    const {args, flags} = await this.parse(Resume)
    const directory = getRunsDirectory()

    let run: Run
    if (args.name) {
      const named = findRun(directory, args.name)
      if (!named) this.error(`No run called ${args.name} in ${directory}`)
      if (isRunning(named)) this.error(`${named.name} is still running`)
      if (named.status === 'finished') {
        this.log(`${named.name} already finished`)
        return
      }

      run = named
    } else {
      const unfinished = unfinishedRuns(directory)
      if (unfinished.length === 0) {
        this.log('Nothing to resume')
        return
      }

      run = unfinished.length === 1 ? unfinished[0] : await choose(unfinished)
    }

    const ownTab = flags.tab ? null : await openTab()
    const tab = flags.tab ?? ownTab!
    this.log(`Resuming ${run.name} at page ${run.pages.next}`)

    let file: string
    try {
      file = await scrape(run, {
        directory,
        load: url => loadPage(url, tab),
        log: message => this.log(message),
        exportFile: jsonl => exportAs(jsonl, getFiletype()),
      })
    } catch (error) {
      this.error(`${(error as Error).message}\nRun "traktor resume" to try again`)
    }

    if (ownTab) await closeTab(ownTab)
    this.log(`Finished: ${file}`)
    showInFinder(file)
  }
}

async function choose(runs: Run[]): Promise<Run> {
  const {run} = await inquirer.prompt({
    type: 'list',
    name: 'run',
    message: 'Which run do you want to resume?',
    choices: runs.map(run => ({
      name: `${run.name}  (${run.pages.completed} of ${run.pages.expected ?? '?'} pages done)`,
      value: run,
    })),
  })
  return run
}
