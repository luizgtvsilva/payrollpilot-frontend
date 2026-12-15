import { useEffect, useState } from 'react'
import { api } from './api.ts'
import type { ChangeEvent, ChangeSetView, UploadStatus } from './api.ts'
import { ErrorLines } from './ui.tsx'

function Row({ event }: { event: ChangeEvent }) {
  const [open, setOpen] = useState(false)
  let field = '', values: React.ReactNode = '', effective = ''
  if (event.type === 'change') {
    field = event.field; values = `${event.old} → ${event.new}`; effective = event.effective_date
  } else if (event.type === 'payment') {
    field = event.field; values = event.amount; effective = event.effective_date
  } else if (event.type === 'joiner') {
    effective = event.effective_date
    const entries = Object.entries(event.values)
    values = (
      <>
        {entries.length} fields{' '}
        <button type="button" className="small" onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Show'} values</button>
        {open ? <ul>{entries.map(([k, v]) => <li key={k}>{k}: {v}</li>)}</ul> : null}
      </>
    )
  } else {
    values = <>end {event.end_date}{event.end_date_assumed ? <> <em>assumed</em></> : null}</>
  }
  return (
    <tr><td>{event.employee_id}</td><td>{event.type}</td><td>{field || '—'}</td><td>{values}</td><td>{effective || '—'}</td></tr>
  )
}

export function ChangeSet({ upload }: { upload: UploadStatus }) {
  const [view, setView] = useState<ChangeSetView | null>(null)
  const [error, setError] = useState<unknown>(null)
  const id = upload.upload_id
  useEffect(() => {
    let cancelled = false
    api<ChangeSetView>(`/uploads/${id}/change-set`)
      .then((v) => { if (!cancelled) setView(v) })
      .catch((e: unknown) => { if (!cancelled) setError(e) })
    return () => { cancelled = true }
  }, [id])
  if (error) return <ErrorLines error={error} />
  if (!view) return <p>Loading…</p>
  return (
    <div>
      <h2>Change-set · {upload.client_id} · {view.period} · round {view.round} · signed off by {view.signed_by}</h2>
      <div className="card">
        <table>
          <thead><tr><th>Employee</th><th>Event</th><th>Field</th><th>Values</th><th>Effective</th></tr></thead>
          <tbody>{view.events.map((e, i) => <Row key={i} event={e} />)}</tbody>
        </table>
      </div>
      {view.events.length === 0 ? <p>No events.</p> : null}
    </div>
  )
}
