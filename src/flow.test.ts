import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Status, UploadStatus } from './api.ts'
import { parseRoute, screenFor, isPolled, currentStep, stepLabels } from './flow.ts'

test('parseRoute', () => {
  assert.deepEqual(parseRoute('/'), { page: 'start' })
  assert.deepEqual(parseRoute('/uploads/f8ba'), { page: 'upload', id: 'f8ba' })
  assert.deepEqual(parseRoute('/uploads/f8ba/'), { page: 'upload', id: 'f8ba' })
  assert.deepEqual(parseRoute('/uploads/f8ba/remap'), { page: 'remap', id: 'f8ba' })
  assert.deepEqual(parseRoute('/uploads/f8ba/sign-off'), { page: 'signOff', id: 'f8ba' })
  assert.deepEqual(parseRoute('/elsewhere'), { page: 'start' })
})

test('screenFor and isPolled (R2)', () => {
  const cases: [string | null, string, boolean][] = [
    ['received', 'waiting', true], ['header_row_chosen', 'waiting', true], ['checking', 'waiting', true],
    [null, 'waiting', true], ['a_later_status', 'waiting', true],
    ['unreadable', 'unreadable', false], ['awaiting_header_row', 'headerRow', false],
    ['awaiting_mapping', 'mapping', false], ['in_review', 'review', false],
    ['check_failed', 'checkFailed', false], ['signed_off', 'changeSet', false],
  ]
  for (const [status, screen, polled] of cases) {
    assert.equal(screenFor(status as Status | null), screen)
    assert.equal(isPolled(status as Status | null), polled)
  }
})

test('currentStep (R3)', () => {
  assert.equal(currentStep('received', 1, 'upload'), 0)
  assert.equal(currentStep('received', 2, 'upload'), 2)
  assert.equal(currentStep('unreadable', 2, 'upload'), 2)
  assert.equal(currentStep('header_row_chosen', 1, 'upload'), 1)
  assert.equal(currentStep('awaiting_mapping', 1, 'upload'), 1)
  assert.equal(currentStep('checking', 1, 'upload'), 2)
  assert.equal(currentStep('in_review', 1, 'remap'), 1)
  assert.equal(currentStep('in_review', 2, 'signOff'), 3)
  assert.equal(currentStep('signed_off', 2, 'upload'), 4)
  assert.equal(currentStep(null, 1, 'upload'), 0)
})

test('stepLabels', () => {
  const upload: UploadStatus = { upload_id: 'x', client_id: 'co-andes', period: '2026-12', round: 2,
    status: 'in_review', tier: 'exact', findings: null }
  assert.deepEqual(stepLabels(upload, 1),
    ['Upload', 'Map columns · exact', 'Review · round 2 · mapping v1', 'Sign off', 'Change-set'])
  assert.deepEqual(stepLabels({ ...upload, round: 1, tier: null }, null),
    ['Upload', 'Map columns', 'Review · round 1', 'Sign off', 'Change-set'])
})
