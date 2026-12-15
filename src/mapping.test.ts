import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { MappingColumn, MappingView } from './api.ts'
import { toDecide, matched, initialChoices, decidedCount, missingLines, profileLine, sourceTag, padRows, remapBody, entryForField, firstToDecide } from './mapping.ts'

const col = (entry: string, target: string | null, extra: Partial<MappingColumn> = {}): MappingColumn => ({
  entry, header: entry, target, source: 'saved', needs_confirmation: false, reason: null, strong: false,
  profile: null, ...extra })

// Shape of co-andes February 2027 (tier close), from the live API.
const february: MappingView = {
  round: 1, tier: 'close', header_row: 0, missing: { 'ret mensual': 'base_salary' }, targets: {}, confirmed: null,
  columns: [
    col('codigo empleado', 'employee_id'),
    col('salario mensual', 'base_salary', { source: 'model', needs_confirmation: true, strong: true,
      reason: "Header 'Salario mensual' (monthly salary) …" }),
    col('banco', 'bank_code'),
  ],
}

test('groups: to decide and matched', () => {
  assert.deepEqual(toDecide(february).map((c) => c.entry), ['salario mensual'])
  assert.deepEqual(matched(february).map((c) => c.entry), ['codigo empleado', 'banco'])
})

test('initialChoices pre-selects strong proposals only', () => {
  assert.deepEqual(initialChoices(february, 'confirm'), { 'salario mensual': 'base_salary' })
  const weak = { ...february, columns: [col('x', 'bonus', { source: 'dictionary', needs_confirmation: true })] }
  assert.deepEqual(initialChoices(weak, 'confirm'), { x: '' })
  const none = { ...february, columns: [col('xq1', null, { source: null, needs_confirmation: true })] }
  assert.deepEqual(initialChoices(none, 'confirm'), { xq1: '' })
  assert.equal(decidedCount({ a: 'bonus', b: '' }), 1)
})

test('missingLines', () => {
  assert.deepEqual(missingLines({ 'ret mensual': 'base_salary' }),
    ["The saved mapping has 'ret mensual' (base_salary), which this file does not have."])
})

test('profileLine', () => {
  assert.equal(profileLine({ kind: 'number', format: 'whole numbers', empty_share: 0.75, distinct: 5, length: [5, 6] }),
    'number · whole numbers · 75% empty · 5 distinct · length 5–6')
  assert.equal(profileLine({ kind: 'text', format: null, empty_share: 0, distinct: 20, length: [7, 7] }),
    'text · 0% empty · 20 distinct · length 7')
  assert.equal(profileLine(null), '')
})

test('sourceTag shows strength for columns to decide only (R4)', () => {
  assert.equal(sourceTag(february.columns[0]), 'saved')
  assert.equal(sourceTag(february.columns[1]), 'model · strong')
  assert.equal(sourceTag(col('x', 'bonus', { source: 'dictionary', needs_confirmation: true })), 'dictionary · weak')
  assert.equal(sourceTag(col('xq1', null, { source: null, needs_confirmation: true })), 'unknown · weak')
})

test('padRows pads ragged rows (R5)', () => {
  assert.deepEqual(padRows([['Lumen'], [], ['a', 'b', 'c']]), [['Lumen', '', ''], ['', '', ''], ['a', 'b', 'c']])
})

const confirmed = { 'codigo empleado': 'employee_id', 'salario mensual': 'base_salary', 'valor horas extra': 'overtime' }
const inReview: MappingView = { ...february, confirmed,
  columns: [col('codigo empleado', 'employee_id'), col('salario mensual', 'base_salary'), col('valor horas extra', 'overtime')] }

test('initialChoices in re-map mode takes the confirmed targets', () => {
  assert.deepEqual(initialChoices(inReview, 'remap'), confirmed)
})

test('remapBody sends the changed entries only', () => {
  assert.deepEqual(remapBody(1, { ...confirmed, 'valor horas extra': 'expenses' }, confirmed),
    { round: 1, columns: { 'valor horas extra': 'expenses' } })
  assert.deepEqual(remapBody(1, confirmed, confirmed), { round: 1, columns: {} })
})

test('entryForField finds the column of an issue', () => {
  assert.equal(entryForField(confirmed, 'base_salary'), 'salario mensual')
  assert.equal(entryForField(confirmed, 'bonus'), null)
  assert.equal(entryForField(null, 'base_salary'), null)
})

test('firstToDecide picks the first undecided column to decide', () => {
  const view: MappingView = { ...february, columns: [
    col('a', 'x', { needs_confirmation: true, strong: true }), col('b', 'y', { needs_confirmation: true }), col('c', 'z') ] }
  assert.equal(firstToDecide(view, initialChoices(view, 'confirm'))?.entry, 'b')
  const done: MappingView = { ...view, columns: [view.columns[0], view.columns[2]] }
  assert.equal(firstToDecide(done, initialChoices(done, 'confirm'))?.entry, 'a')
})
