import { describe, expect, it } from 'vitest'
import { decidePanelDrop, panelTargetFor } from './panelFiles'

describe('panel file targeting', () => {
  it('appends files that match the open tool or PDF mode', () => {
    expect(decidePanelDrop([{ name: 'b.pdf', type: 'application/pdf' }], panelTargetFor('pdf', 'merge'))).toEqual({
      action: 'append',
    })
    expect(decidePanelDrop([{ name: 'photo.png', type: 'image/png' }], panelTargetFor('images'))).toEqual({
      action: 'append',
    })
    expect(decidePanelDrop([{ name: 'rows.csv', type: 'text/csv' }], panelTargetFor('data'))).toEqual({ action: 'append' })
  })

  it('routes a mismatched drop and explains the switch', () => {
    const decision = decidePanelDrop([{ name: 'photo.png', type: 'image/png' }], panelTargetFor('pdf', 'merge'))
    expect(decision.action).toBe('route')
    if (decision.action === 'route') {
      expect(decision.route.tool).toBe('images')
      expect(decision.message).toContain('Merge')
    }
  })

  it('keeps the merge hint and allows more than one PDF', () => {
    const target = panelTargetFor('pdf', 'merge')
    expect(target.hint).toBe('Add PDFs to merge')
    expect(target.multiple).toBe(true)
    expect(panelTargetFor('pdf', 'edit').multiple).toBe(false)
  })
})
