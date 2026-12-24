import {Command} from '@oclif/core'
import {spawnSync} from 'node:child_process'
import {existsSync, readFileSync, readdirSync} from 'node:fs'
import path from 'node:path'

import {getRunsDirectory} from '../config'
import {findRun, isRunning} from '../runs'

// built and attached to each release by .github/workflows/build.yml
const PACKAGE = 'https://github.com/ahuggins/traktor/releases/latest/download/traktor.tgz'

export default class Update extends Command {
  static description = 'Get the latest version of Traktor'

  public async run(): Promise<void> {
    await this.parse(Update)
    const root = path.resolve(__dirname, '../..')

    // installing over a Git copy would replace it with the released one
    if (existsSync(path.join(root, '.git'))) {
      this.error(`This Traktor runs from a Git copy. To update it, run "git pull && npm install" in ${root}`)
    }

    if (scrapeRunning(getRunsDirectory())) {
      this.error('A scrape is running. Wait for it to finish, or stop it, then update')
    }

    const version = (): string => JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).version
    const before = version()

    if (spawnSync('npm', ['install', '-g', PACKAGE], {stdio: 'inherit'}).status !== 0) {
      this.error(`Could not update. If the message above says permission denied (EACCES), run: sudo npm install -g ${PACKAGE}`)
    }

    const after = version()
    this.log(before === after ? `Already up to date: ${after}` : `Updated from ${before} to ${after}`)
    this.log('If "traktor view" is running, restart it')
  }
}

function scrapeRunning(directory: string): boolean {
  if (!existsSync(directory)) return false

  return readdirSync(directory).some(name => {
    try {
      const run = findRun(directory, name)
      return run !== null && isRunning(run)
    } catch {
      // a damaged record shouldn't block updating
      return false
    }
  })
}
