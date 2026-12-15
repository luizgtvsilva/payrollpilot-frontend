import type { CorrectionItem, FindingItem, Severity, SignOffView } from './api.ts'

export const SEVERITY_LABELS: Record<Severity, string> = {
  blocking: 'Blocking', awaiting_approval: 'Awaiting second approval', warning: 'Warning',
}

export const CHECK_LABELS: Record<string, string> = {
  required_value: 'Required value empty',
  type_format: 'Value not valid',
  duplicate_row: 'Duplicate employee',
  invalid_national_id: 'National ID not valid',
  invalid_bank_account: 'Bank account not valid',
  critical_change: 'Critical change',
  joiner_id_clash: 'New employee with a known national ID',
  joiner_incomplete: 'New employee without a required field',
  new_joiner: 'New employee',
  possible_leaver: 'Possible leaver',
  outside_history: 'Outside the usual range',
  change_above: 'Change above the limit',
  below_minimum: 'Below the minimum pay',
  same_as_last_cycle: 'Same as the last cycle',
  required_column: 'Required column missing',
  unknown_ids: 'Unknown employee IDs',
  column_range: 'Column outside the usual range',
}

export function checkLabel(check: string): string {
  return CHECK_LABELS[check] ?? check
}

// R9: en-US grouping, at most 2 decimals. The amount is a string; Number is exact enough for display.
export function formatAmount(amount: string): string {
  return Number(amount).toLocaleString('en-US', { maximumFractionDigits: 2 })
}

export function itemLine(item: FindingItem): string {
  return [item.row === null ? null : `Row ${item.row + 1}`, item.employee_id, item.message]
    .filter((part) => part !== null).join(' · ')
}

export const COPY_STEPS: readonly string[] = [
  'Edit the downloaded copy, not your own file. Save it as .xlsx, not CSV. Only the edited copy can confirm a leaver.',
  "To keep a highlighted value, leave the cell as it is and write the reason after Reason: in the cell's note.",
  'To confirm a leaver, delete the added-back row (in italics, at the end). A kept row means the person still works here.',
]

export type Tick = { key: 'open_warnings' | 'kept' | 'outside' | 'leavers'; label: string }

export function ticks(view: SignOffView): Tick[] {
  const n = (list: unknown[]) => list.length
  const one = (list: unknown[], singular: string, plural: string) => (n(list) === 1 ? singular : plural)
  const all: Tick[] = [
    { key: 'open_warnings', label: `I sign off the ${n(view.open_warnings)} open ${one(view.open_warnings, 'warning', 'warnings')}` },
    { key: 'kept', label: `I sign off the ${n(view.kept)} ${one(view.kept, 'value kept as it is', 'values kept as they are')}` },
    { key: 'outside', label: `I sign off the ${n(view.outside)} ${one(view.outside, 'change', 'changes')} outside the highlights` },
    { key: 'leavers', label: `I confirm the ${n(view.leavers)} ${one(view.leavers, 'leaver', 'leavers')}` },
  ]
  return all.filter((t) => view[t.key].length > 0)
}

export function correctionCounts(items: CorrectionItem[]): { fixed: number; kept: number; removed: number; outside: number } {
  const c = { fixed: 0, kept: 0, removed: 0, outside: 0 }
  for (const i of items) {
    if (i.check === 'none') c.outside++
    else c[i.outcome]++
  }
  return c
}

export const correctionColumn = (c: CorrectionItem): string => c.field === null ? 'whole row' : c.header ?? c.field

// R8: a row outcome has empty values and shows no arrow.
export function correctionValues(item: CorrectionItem): string {
  return item.original === '' && item.new === '' ? '' : `${item.original} → ${item.new}`
}
