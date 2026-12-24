// Prints the version to release: one patch above the latest release tag, or the
// version in package.json when that is higher (how a new major or minor starts).
const {execFileSync} = require('node:child_process')

const parse = version => version.split('.').map(Number)
const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]

const tags = execFileSync('git', ['ls-remote', '--tags', '--refs', 'origin'], {encoding: 'utf8'})
const latest = [...tags.matchAll(/refs\/tags\/v(\d+\.\d+\.\d+)$/gm)]
  .map(match => parse(match[1]))
  .sort(compare)
  .pop()
const base = parse(require('../package.json').version)
const next = latest && compare(latest, base) >= 0 ? [latest[0], latest[1], latest[2] + 1] : base

console.log(next.join('.'))
