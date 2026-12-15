import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { CorrectionItem, FindingItem, SignOffView } from './api.ts'
import { CHECK_LABELS, checkLabel, SEVERITY_LABELS, formatAmount, itemLine, ticks, correctionCounts, correctionValues, correctionColumn } from './review.ts'

const item = (extra: Partial<FindingItem>): FindingItem => ({
  id: 'i', level: 'row', row: null, employee_id: null, message: 'm', suggestion: null, ...extra })

test('labels', () => {
  assert.equal(Object.keys(CHECK_LABELS).length, 17)
  assert.equal(checkLabel('change_above'), 'Change above the limit')
  assert.equal(checkLabel('a_new_check'), 'a_new_check')
  assert.deepEqual(SEVERITY_LABELS,
    { blocking: 'Blocking', awaiting_approval: 'Awaiting second approval', warning: 'Warning' })
})

test('formatAmount (R9)', () => {
  assert.equal(formatAmount('67809160.00'), '67,809,160')
  assert.equal(formatAmount('2261700'), '2,261,700')
  assert.equal(formatAmount('1956.33'), '1,956.33')
})

test('itemLine shows the row in the copy (row + 1)', () => {
  assert.equal(itemLine(item({ row: 4, employee_id: 'EMP0004',
    message: 'Ret. mensual changed from 7,539,000 to 9,800,700: 30%, more than 25%.' })),
    'Row 5 · EMP0004 · Ret. mensual changed from 7,539,000 to 9,800,700: 30%, more than 25%.')
  assert.equal(itemLine(item({ level: 'file', message: 'Same file as last cycle.' })), 'Same file as last cycle.')
})

test('ticks: one per non-empty list, with plurals', () => {
  const view = (counts: [number, number, number, number]): SignOffView => ({
    round: 2, mapping_version: 1, can_sign_off: true, refusals: [],
    open_warnings: Array(counts[0]).fill(item({})), kept: Array(counts[1]).fill({}),
    outside: Array(counts[2]).fill({}), leavers: Array(counts[3]).fill('EMP0010') }) as SignOffView
  assert.deepEqual(ticks(view([2, 1, 1, 1])).map((t) => t.label), [
    'I sign off the 2 open warnings', 'I sign off the 1 value kept as it is',
    'I sign off the 1 change outside the highlights', 'I confirm the 1 leaver'])
  assert.deepEqual(ticks(view([1, 2, 2, 2])).map((t) => t.label), [
    'I sign off the 1 open warning', 'I sign off the 2 values kept as they are',
    'I sign off the 2 changes outside the highlights', 'I confirm the 2 leavers'])
  assert.deepEqual(ticks(view([0, 0, 0, 0])), [])
})

const fix = (employee_id: string, check: string, outcome: CorrectionItem['outcome'], original = '', next = ''): CorrectionItem =>
  ({ id: employee_id, round: 2, employee_id, field: null, header: null, check, outcome, fix_kind: null,
     original, new: next, reason: null })

test('correctionCounts: a change outside the highlights is not a fix', () => {
  const items = [fix('EMP0003', 'change_above', 'fixed', '85340000', '8534000'), fix('EMP0004', 'none', 'fixed'),
    fix('EMP0007', 'critical_change', 'fixed'), fix('EMP0010', 'possible_leaver', 'removed'),
    fix('EMP0021', 'new_joiner', 'kept')]
  assert.deepEqual(correctionCounts(items), { fixed: 2, kept: 1, removed: 1, outside: 1 })
})

test('correctionValues shows no arrow for row outcomes (R8)', () => {
  assert.equal(correctionValues(fix('EMP0003', 'change_above', 'fixed', '85340000', '8534000')), '85340000 → 8534000')
  assert.equal(correctionValues(fix('EMP0010', 'possible_leaver', 'removed')), '')
})

test('correctionColumn names the column or the whole row', () => {
  const c = fix('EMP0003', 'change_above', 'fixed')
  assert.equal(correctionColumn(c), 'whole row')
  assert.equal(correctionColumn({ ...c, field: 'base_salary', header: null }), 'base_salary')
  assert.equal(correctionColumn({ ...c, field: 'base_salary', header: 'Salario' }), 'Salario')
})
