import {Args, Command} from '@oclif/core'

import {FILETYPES, Filetype, getFiletype, setFiletype} from '../config'

export default class FiletypeCommand extends Command {
  static description = 'Set the filetype you want exports saved as'

  static args = {
    type: Args.string({description: 'Leave out to see the current setting', options: [...FILETYPES]}),
  }

  public async run(): Promise<void> {
    const {args} = await this.parse(FiletypeCommand)

    if (args.type) {
      setFiletype(args.type as Filetype)
      this.log(`Exports will be saved as ${args.type}`)
    } else {
      this.log(`Exports are saved as ${getFiletype()}. To change it: traktor filetype ${FILETYPES.join('|')}`)
    }
  }
}
