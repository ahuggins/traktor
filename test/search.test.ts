import {expect} from 'chai'

import {isUnfiltered} from '../src/search'

describe('isUnfiltered', () => {
  const page = 'https://www.machinerypete.com/auction_results'

  it('flags the link Traktor gives, or the bare page', () => {
    expect(isUnfiltered(page)).to.equal(true)
    expect(isUnfiltered(`${page}?category=tractors&make_name=&year%5Bmin%5D=&sort_term=x&limit=72&page=2`)).to.equal(true)
  })

  it('flags the filter form submitted with nothing chosen', () => {
    expect(isUnfiltered(`${page}?category=tractors&make_name=&commit=Submit+Filters&limit=72`)).to.equal(true)
  })

  it('accepts a search with filters of its own', () => {
    expect(isUnfiltered(`${page}?category=tractors&make_name=John+Deere&limit=72`)).to.equal(false)
    expect(isUnfiltered(`${page}?category=combines`)).to.equal(false)
    expect(isUnfiltered(`${page}?category=tractors&year%5Bmin%5D=2010`)).to.equal(false)
  })
})
