const { exec } = require("child_process");
import {Command, Flags} from '@oclif/core'

const cheerio = require('cheerio');

export default class GetPageLimit extends Command {
  static description = 'Get the max pages from a url'

  static flags = {
    url: Flags.string(),
    tab: Flags.string({
      required: true,
    }),
  }

  public async run(): Promise<string | null> {
    const {args, flags} = await this.parse(GetPageLimit)

    this.log(`GettingSource from: ${flags.url}`)
    

    if(flags.url) {

      await openUrl(flags.url, flags.tab);
  
      await new Promise(r => setTimeout(r, 2000));
  
      let source = null;
  
      await getTheSource((idk: any) => {
        source = idk
      });
  
      await new Promise(r => setTimeout(r, 1000));
  
      return source;
    }
    return null;
  }
}

async function getTheSource(callback: Function) {
  // results pages are several MB, well over exec's 1 MB default
  return exec("chrome-cli source", {maxBuffer: 50 * 1024 * 1024}, function(error: any, stdout: any, stderr: any) {
    return callback(stdout)
  })
}


async function openUrl(url: string, tab: string | null) {
  return exec(`chrome-cli open '${url}' ${ tab ? `-t ${tab}` : ''}`)
}

