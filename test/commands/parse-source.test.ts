import {expect} from 'chai'
import {existsSync, readFileSync, rmSync} from 'node:fs'
import path from 'node:path'

import ParseSource from '../../src/commands/parse-source'
import {parseListings} from '../../src/parser'

const root = path.resolve(__dirname, '../..')
const source = readFileSync(path.join(root, 'test/fixtures/results-page.html'), 'utf8')
const url = 'https://www.machinerypete.com/auction_results?limit=72&last_category=Row+Crop'

describe('parseListings', () => {
  const listings = parseListings(source, url)

  it('reads every field of a listing', () => {
    const [{raw_spec, specs, ...listing}] = listings

    expect(listing).to.deep.equal({
      id: '1RW9460RLCP901469|2026-12-21',
      title: '2012 John Deere 9460RT',
      year: 2012,
      category: 'Tractors',
      subcategory: 'Row Crop',
      condition: 'Excellent',
      hours: 4389,
      serial_number: '1RW9460RLCP901469',
      price: 149000,
      price_text: '$149,000',
      sold_date: '2026-12-21',
      auction: {
        event_id: '51960',
        event_url: 'https://www.machinerypete.com/auction_events/51960',
        location: 'Knox City, MO 63446',
        map_url: 'http://maps.google.com/?q=,%20Knox%20City,%20Missouri,%2063446',
        type: 'Online',
        item_count: 149,
        house: 'BigIron Auctions',
        house_url: 'https://www.machinerypete.com/auction_companies/bigiron-auctions',
        phone: '(800) 937-3558',
      },
      other_fields: {},
    })
    expect(raw_spec).to.match(/^2012 John Deere 9460RT Track Tractor, 4,389 hrs showing/)
    expect(specs.slice(0, 2)).to.deep.equal(['2012 John Deere 9460RT Track Tractor', '4,389 hrs showing'])
  })

  it('leaves missing values empty', () => {
    const auger = listings[1]

    expect(auger.title).to.equal('Westfield MK100-61')
    expect(auger.year).to.equal(null)
    expect(auger.hours).to.equal(null)
  })

  it('keeps the part of a serial number after a hyphen', () => {
    const html = `<div class="listing-wrapper"><div class="auction-listing-fields">
      <div class="listing-field-label">Serial Number: <span class="listing-field-value">JM0117</span></div>
      <div class="listing-field-label">Specs: <span class="listing-field-value">Blade, SN: JM0117-2975</span></div>
    </div></div>`

    expect(parseListings(html)[0].serial_number).to.equal('JM0117-2975')
  })

  it('finds serial numbers however the seller wrote them', () => {
    const serialIn = (spec: string) => parseListings(`<div class="listing-wrapper"><div class="auction-listing-fields">
      <div class="listing-field-label">Specs: <span class="listing-field-value">${spec}</span></div>
    </div></div>`)[0].serial_number

    expect(serialIn('2,333 on meter Serial: 1L06155MKLG980470 Engine')).to.equal('1L06155MKLG980470')
    expect(serialIn('407 hours, SN 1L06130REMK105048')).to.equal('1L06130REMK105048')
    expect(serialIn('VIN: 1M2N179Y7GA004292')).to.equal('1M2N179Y7GA004292')
    expect(serialIn('Serial number plate is missing')).to.equal(null)
  })
})

describe('ParseSource', () => {
  // ParseSource writes to the project root
  const name = `test-output-${process.pid}`
  const output = path.join(root, `${name}.jsonl`)
  // called the same way a command calls it
  const parse = (html = source) => ParseSource.run(['--source', html, '--file', name, '--url', url], root)

  afterEach(() => rmSync(output, {force: true}))

  it('writes one JSON line per listing and does not save a sale twice', async () => {
    await parse()
    await parse()

    const saved = readFileSync(output, 'utf8').trimEnd().split('\n').map(line => JSON.parse(line))
    expect(saved).to.deep.equal(parseListings(source, url))
  })

  it('finishes without writing when a page has no listings', async () => {
    await parse('<html></html>')

    expect(existsSync(output)).to.equal(false)
  })
})
