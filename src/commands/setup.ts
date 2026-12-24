import {Command} from '@oclif/core'
import {mkdirSync} from 'node:fs'

import {getRunsDirectory, setRunsDirectory, toFullPath} from '../config'
import {prompt} from '../prompt'

export default class Setup extends Command {
  static description = 'Choose where your runs are saved'

  public async run(): Promise<void> {
    await this.parse(Setup)
    const current = getRunsDirectory()

    const answer = await prompt(`Where should runs be saved? (press Enter for ${current})`)
    const directory = answer ? toFullPath(answer) : current

    mkdirSync(directory, {recursive: true})
    setRunsDirectory(directory)
    this.log(`Runs will be saved in ${directory}`)
  }
}
