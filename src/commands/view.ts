import {Command, Flags} from '@oclif/core'
import {execFile} from 'node:child_process'
import {once} from 'node:events'
import type {AddressInfo} from 'node:net'

import {getRunsDirectory} from '../config'
import {createViewer} from '../viewer'

export default class View extends Command {
  static description = 'Look through your runs in the browser'

  static flags = {
    port: Flags.integer({default: 4321}),
    open: Flags.boolean({default: true, allowNo: true, description: 'Open the browser'}),
  }

  public async run(): Promise<void> {
    const {flags} = await this.parse(View)
    const directory = getRunsDirectory()
    const server = createViewer(directory)

    try {
      await once(server.listen(flags.port, '127.0.0.1'), 'listening')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw error
      // port taken, so let the system pick a free one
      await once(server.listen(0, '127.0.0.1'), 'listening')
    }

    const url = `http://localhost:${(server.address() as AddressInfo).port}`
    this.log(`Showing ${directory} at ${url}\nPress Ctrl+C to stop`)
    if (flags.open) execFile('open', [url], () => {})
  }
}
