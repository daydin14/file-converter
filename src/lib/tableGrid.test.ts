import { describe, expect, it } from 'vitest'
import { unzipSync, strFromU8 } from 'fflate'
import { buildTableGrid, gridToCsv, gridToSheetRows, gridToXlsx, tableFileStem, type RawTableCell } from './tableGrid'

const cell = (text: string, colSpan = 1, rowSpan = 1): RawTableCell => ({ text, colSpan, rowSpan })

describe('table export', () => {
  it('lays out colspan and rowspan so columns line up', () => {
    const grid = buildTableGrid([
      [cell('Region', 1, 2), cell('Sales', 2)],
      [cell('Q1'), cell('Q2')],
      [cell('East'), cell('10'), cell('12')],
    ])
    expect(grid).toEqual([
      ['Region', 'Sales', ''],
      ['', 'Q1', 'Q2'],
      ['East', '10', '12'],
    ])
  })

  it('pads short rows and treats rowspan 0 as the rest of the table', () => {
    expect(buildTableGrid([[cell('A', 1, 0), cell('B')], [cell('C')], [cell('D'), cell('E')]])).toEqual([
      ['A', 'B', ''],
      ['', 'C', ''],
      ['', 'D', 'E'],
    ])
  })

  it('drops trailing empty rows and handles empty tables', () => {
    expect(buildTableGrid([[cell('A')], [cell('')]])).toEqual([['A']])
    expect(buildTableGrid([])).toEqual([])
  })

  it('writes CSV with quoting', () => {
    expect(gridToCsv([['a', 'b,c'], ['say "hi"', 'line\nbreak']])).toBe('a,"b,c"\r\n"say ""hi""","line\nbreak"')
  })

  it('keeps numbers as numbers and IDs with leading zeros as text', () => {
    expect(gridToSheetRows([['1,200.5', '007', '', 'x', '-3']])).toEqual([
      [{ type: Number, value: 1200.5 }, { type: String, value: '007' }, null, { type: String, value: 'x' }, { type: Number, value: -3 }],
    ])
  })

  it('writes a real XLSX file', async () => {
    const bytes = await gridToXlsx([['Name', 'Qty'], ['Pen', '3']])
    const files = unzipSync(bytes)
    const sheet = Object.keys(files).find((name) => /worksheets\/sheet1\.xml$/.test(name))
    expect(sheet).toBeTruthy()
    expect(strFromU8(files[sheet!]!)).toContain('<v>3</v>')
  })

  it('names files from the caption or the page title', () => {
    expect(tableFileStem('2024 Prices: East/West', 'Shop')).toBe('2024 Prices- East-West')
    expect(tableFileStem('', '  Shop  ')).toBe('Shop')
    expect(tableFileStem('', '')).toBe('table')
  })
})
