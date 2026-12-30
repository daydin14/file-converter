import { describe, expect, it } from 'vitest'
import { queueStatusText } from './statusText'

describe('queueStatusText', () => {
  it('describes ready files in plain language', () => {
    expect(queueStatusText([{ status: 'done' }])).toBe('1 file ready')
    expect(queueStatusText([{ status: 'done' }, { status: 'done' }, { status: 'done' }])).toBe('3 files ready')
  })

  it('describes conversion progress', () => {
    expect(
      queueStatusText([
        { status: 'done' },
        { status: 'working' },
        { status: 'ready' },
        { status: 'ready' },
        { status: 'ready' },
      ]),
    ).toBe('Converting 2 of 5…')
  })

  it('mentions errors only when a file failed', () => {
    expect(queueStatusText([{ status: 'done' }, { status: 'error' }])).toBe("1 file ready. 1 file couldn't be converted")
    expect(queueStatusText([{ status: 'error' }, { status: 'error' }])).toBe("2 files couldn't be converted")
  })
})
