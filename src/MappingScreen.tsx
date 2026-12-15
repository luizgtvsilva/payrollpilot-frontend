import { useEffect, useRef, useState } from 'react'
import { api, postJson } from './api.ts'
import type { MappingView, UploadStatus } from './api.ts'
import { ErrorLines, navigate } from './ui.tsx'
import { decidedCount, entryForField, firstToDecide, initialChoices, matched, missingLines, padRows, profileLine, remapBody, sourceTag, toDecide } from './mapping.ts'
import type { Choices } from './mapping.ts'

export function MappingScreen({ upload, mode, field, onDone }: {
  upload: UploadStatus; mode: 'confirm' | 'remap'; field: string | null; onDone: () => void
}) {
  const [view, setView] = useState<MappingView | null>(null)
  const [rows, setRows] = useState<string[][]>([])
  const [loadError, setLoadError] = useState<unknown>(null)
  const [choices, setChoices] = useState<Choices>({})
  const [selected, setSelected] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [postError, setPostError] = useState<unknown>(null)
  const headerCell = useRef<HTMLTableCellElement | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      api<MappingView>(`/uploads/${upload.upload_id}/mapping`),
      api<{ rows: string[][] }>(`/uploads/${upload.upload_id}/first-rows`),
    ]).then(([v, r]) => {
      if (cancelled) return
      setView(v)
      setRows(padRows(r.rows))
      const initial = initialChoices(v, mode)
      setChoices(initial)
      setSelected(mode === 'remap'
        ? entryForField(v.confirmed, field) ?? v.columns[0]?.entry ?? null
        : firstToDecide(v, initial)?.entry ?? null)
    }, (e) => { if (!cancelled) setLoadError(e) })
    return () => { cancelled = true }
  }, [upload.upload_id, mode, field])

  useEffect(() => {
    headerCell.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [selected, view])

  if (loadError) return <ErrorLines error={loadError} />
  if (!view) return <p>Loading…</p>

  const decide = toDecide(view)
  const same = matched(view)
  const index = view.columns.findIndex((c) => c.entry === selected)
  const column = view.columns[index]
  const remap = mode === 'remap'
  const editable = remap || (column?.needs_confirmation ?? false)
  const value = column ? choices[column.entry] ?? '' : ''
  const ready = decide.every((c) => choices[c.entry])

  const confirm = async () => {
    setBusy(true)
    setPostError(null)
    try {
      await postJson(`/uploads/${upload.upload_id}/mapping/confirm`, { round: view.round, columns: choices })
      onDone()
    } catch (e) {
      setPostError(e)
      setBusy(false)
    }
  }

  const changed = remap ? Object.keys(remapBody(view.round, choices, view.confirmed).columns).length > 0 : false

  const sendRemap = async () => {
    setBusy(true)
    setPostError(null)
    try {
      await postJson(`/uploads/${upload.upload_id}/mapping/remap`, remapBody(view.round, choices, view.confirmed))
      onDone() // the page key does not change, so refresh the polled upload
      navigate(`/uploads/${upload.upload_id}`)
    } catch (e) {
      setPostError(e)
      setBusy(false)
    }
  }

  const item = (c: MappingView['columns'][number]) => (
    <li key={c.entry}>
      <button type="button" className={c.entry === selected ? 'selected' : ''} aria-pressed={c.entry === selected}
        onClick={() => setSelected(c.entry)}>
        <span>{c.header}</span>
        <span className="target">{(c.entry in choices ? choices[c.entry] : c.target) || 'not decided'}</span>
      </button>
    </li>
  )

  return (
    <div className="mapping">
      <div className="card">
        <div className="caption">File · first {rows.length} rows · header row {view.header_row + 1}</div>
        <div className="file">
          <table>
            <tbody>
              {rows.map((row, r) => (
                <tr key={r} className={r < view.header_row ? 'above' : r === view.header_row ? 'header-row' : ''}>
                  {row.map((cell, i) => (
                    <td key={i} className={view.columns[i]?.entry === selected ? 'hl' : ''}
                      ref={r === view.header_row && i === index ? headerCell : undefined}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="panes">
        <div className="card list">
          {remap ? <ul>{view.columns.map(item)}</ul> : <>
            <h3 className="caption">To decide</h3>
            <ul>{decide.map(item)}</ul>
            <h3 className="caption">Match the saved mapping</h3>
            <ul>{same.map(item)}</ul>
          </>}
          <div className="actions">
            {postError ? <ErrorLines error={postError} /> : null}
            {remap
              ? <button type="button" className="primary" disabled={!changed || busy} onClick={sendRemap}>Re-map</button>
              : <button type="button" className="primary" disabled={!ready || busy} onClick={confirm}>
                  Confirm mapping ({decidedCount(choices)} of {decide.length})
                </button>}
          </div>
        </div>
        {column ? (
          <div className="card inspector">
            <h3 className="caption">
              <span>
                {column.header} →{' '}
                <select value={value} disabled={!editable || busy} aria-label="Target"
                  onChange={(e) => setChoices({ ...choices, [column.entry]: e.target.value })}>
                  <option value="">{editable ? 'Choose a target' : column.target ?? ''}</option>
                  {Object.entries(view.targets).map(([t, d]) => <option key={t} value={t}>{t} — {d}</option>)}
                </select>
                {editable && !value && column.target ? <span className="muted"> Proposed: {column.target}</span> : null}
              </span>
              <span className="tag">{sourceTag(column)}</span>
            </h3>
            {column.reason ? <p>{column.reason}</p> : null}
            {missingLines(view.missing).map((line) => <p key={line}>{line}</p>)}
            <p className="muted">{profileLine(column.profile)}</p>
          </div>
        ) : null}
      </div>
    </div>
  )
}
