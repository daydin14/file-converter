import type { QuickAction } from '../lib/quickConvert'
import type { RawTableCell } from '../lib/tableGrid'

export type OffscreenRequest =
  | { target: 'offscreen'; type: 'quick-convert'; srcUrl: string; action: QuickAction }
  | { target: 'offscreen'; type: 'export-table'; rows: RawTableCell[][]; format: 'csv' | 'xlsx'; stem: string }

export interface OffscreenResponse {
  ok: boolean
  message: string
}

export function isOffscreenRequest(value: unknown): value is OffscreenRequest {
  return Boolean(value && typeof value === 'object' && (value as { target?: unknown }).target === 'offscreen')
}
