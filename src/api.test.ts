import { test } from 'node:test'
import assert from 'node:assert/strict'
import { errorLines, sheetNames, filenameFrom } from './api.ts'

test('errorLines reads the three detail shapes', () => {
  assert.deepEqual(errorLines(401, '{"detail":"Unknown user"}'), ['Unknown user'])
  assert.deepEqual(errorLines(422, '{"detail":["row 1 has no header text"]}'), ['row 1 has no header text'])
  assert.deepEqual(errorLines(422, '{"detail":[{"type":"uuid_parsing","loc":["path","upload_id"],'
    + '"msg":"Input should be a valid UUID, invalid length: found 3"}]}'),
    ['Input should be a valid UUID, invalid length: found 3'])
})

test('errorLines falls back to the status and the body text', () => {
  assert.deepEqual(errorLines(500, 'Internal Server Error'), ['500 Internal Server Error'])
  assert.deepEqual(errorLines(502, ''), ['502'])
  assert.deepEqual(errorLines(500, '{"error":"x"}'), ['500 {"error":"x"}'])
})

test('sheetNames splits the sheet choice on ", "', () => {
  assert.deepEqual(sheetNames(['choose a sheet: Cedolini, Riepilogo']), ['Cedolini', 'Riepilogo'])
  // Known limit (design 6.1): a name that holds ", " splits in two.
  assert.deepEqual(sheetNames(['choose a sheet: Cedolini, Note, interne']), ['Cedolini', 'Note', 'interne'])
  assert.equal(sheetNames(['upload a .xlsx or .csv file']), null)
})

test('filenameFrom reads the quoted file name', () => {
  assert.equal(filenameFrom('attachment; filename="co-andes-2027-01-round-1.xlsx"', 'copy.xlsx'),
    'co-andes-2027-01-round-1.xlsx')
  assert.equal(filenameFrom(null, 'copy.xlsx'), 'copy.xlsx')
})
