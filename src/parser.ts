import {createHash} from 'node:crypto'

const cheerio = require('cheerio')

const SITE = 'https://www.machinerypete.com'

export interface Listing {
  id: string
  title: string
  year: number | null
  category: string | null
  subcategory: string | null
  condition: string | null
  hours: number | null
  serial_number: string | null
  price: number | null
  price_text: string | null
  sold_date: string | null
  auction: {
    event_id: string | null
    event_url: string | null
    location: string | null
    map_url: string | null
    type: string | null
    item_count: number | null
    house: string | null
    house_url: string | null
    phone: string | null
  }
  raw_spec: string | null
  specs: string[]
  /** any labelled fields on the listing that don't have a property above */
  other_fields: Record<string, string>
}

/** Turns the HTML of a results page into one object per listing */
export function parseListings(source: string, url?: string): Listing[] {
  const $ = cheerio.load(source)
  const subcategory = url ? new URL(url, SITE).searchParams.get('last_category') : null

  return $('.listing-wrapper').toArray().map((element: any) => parseListing($, $(element), subcategory))
}

function parseListing($: any, listing: any, subcategory: string | null): Listing {
  const text = (node: any): string | null => node.first().text().replace(/\s+/g, ' ').trim() || null
  const link = (node: any): string | null => {
    const href = node.first().attr('href')
    return href ? new URL(href, SITE).href : null
  }

  // Fields such as "Hours: 4389", keyed by their label
  const fields: Record<string, string> = {}
  listing.find('.auction-listing-fields .listing-field-label').each((_: number, element: any) => {
    const label = $(element).text().split(':')[0].trim()
    const value = text($(element).find('.listing-field-value'))
    if (value) fields[label] = value
  })
  const {Category, Condition, Hours, 'Serial Number': serialField, Specs, ...otherFields} = fields

  const title = text(listing.find('h3')) ?? ''
  const rawSpec = Specs ?? null
  const priceText = text(listing.find('.auction-listing-price > .listing-price').first())
  const soldDate = toIsoDate(text(listing.find('.auction-listing-price .basic-non-bold')))

  const eventLink = listing.find('a[href*="/auction_events/"]')
  const eventUrl = link(eventLink)
  const eventId = eventUrl?.split('/').pop() ?? null
  const itemCount = eventLink.text().match(/\(([\d,]+)\)/)

  const location = listing.find('.auction-event-details .auction-event-details').first().clone()
  location.find('a').remove()
  location.find('br').replaceWith(' ')

  const type = listing.find('.basic-bold').filter((_: number, element: any) => $(element).text().includes('Auction Type'))

  // The site's Serial Number field drops everything after a hyphen, so prefer the one in the specs
  // Sellers write "SN: X", "SN X" or "Serial: X". A serial is 6+ characters and contains a digit
  const specSerial = rawSpec?.match(/\b(?:SN|S\/N|VIN|PIN|Serial(?: Number)?)\b\s*[#:]?\s*((?=[A-Z-]*\d)[A-Z0-9-]{6,})/i)?.[1]
  const serial = specSerial ?? serialField ?? null

  const id = serial
    ? `${serial}|${soldDate}`
    : [eventId, title, priceText, createHash('sha1').update(rawSpec ?? '').digest('hex').slice(0, 8)].join('|')

  return {
    id,
    title,
    year: /^(19|20)\d\d\b/.test(title) ? Number(title.slice(0, 4)) : null,
    category: Category ?? null,
    subcategory,
    condition: Condition ?? null,
    hours: toNumber(Hours),
    serial_number: serial,
    price: toNumber(priceText),
    price_text: priceText,
    sold_date: soldDate,
    auction: {
      event_id: eventId,
      event_url: eventUrl,
      location: text(location),
      map_url: link(listing.find('a[href*="maps.google"]')),
      type: text(type.find('.basic-non-bold')),
      item_count: toNumber(itemCount?.[1]),
      house: text(listing.find('.auction-event a')),
      house_url: link(listing.find('.auction-event a')),
      phone: text(listing.find('a[href^="tel:"]')),
    },
    raw_spec: rawSpec,
    specs: rawSpec ? rawSpec.split(/,\s+/) : [],
    other_fields: otherFields,
  }
}

/** "$149,000" -> 149000; anything that isn't a plain amount -> null */
function toNumber(value: string | null | undefined): number | null {
  const digits = value?.replace(/[$,]/g, '') ?? ''
  return /^\d+(\.\d+)?$/.test(digits) ? Number(digits) : null
}

/** "12/21/2026" -> "2026-12-21" */
function toIsoDate(value: string | null): string | null {
  const match = value?.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  return match ? `${match[3]}-${match[1].padStart(2, '0')}-${match[2].padStart(2, '0')}` : value
}
