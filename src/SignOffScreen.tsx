import { useEffect, useState } from 'react'
import { ApiError, api, postJson } from './api.ts'
import type { SignOffView, UploadStatus } from './api.ts'
import { correctionColumn, correctionValues, itemLine, ticks } from './review.ts'
import type { Tick } from './review.ts'
import { ErrorLines, Link, navigate } from './ui.tsx'

export function SignOffScreen({ upload, onMappingVersion, onSignedOff }: {
  upload: UploadStatus; onMappingVersion: (v: number) => void; onSignedOff: () => void
}) {
  const id = upload.upload_id
  const [view, setView] = useState<SignOffView | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [reload, setReload] = useState(0)
  const [on, setOn] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState(false)
  const [conflict, setConflict] = useState<string[] | null>(null)
  const signedOff = upload.status === 'signed_off'

  useEffect(() => {
    if (signedOff) navigate(`/uploads/${id}`, true) // R7
  }, [signedOff, id])

  useEffect(() => {
    if (signedOff) return
    let cancelled = false
    api<SignOffView>(`/uploads/${id}/sign-off`)
      .then((v) => {
        if (cancelled) return
        setView(v)
        if (v.mapping_version !== null) onMappingVersion(v.mapping_version)
      })
      .catch((e: unknown) => { if (!cancelled) setError(e) })
    return () => { cancelled = true }
  }, [id, reload, signedOff, onMappingVersion])

  if (signedOff) return null
  if (error) return <ErrorLines error={error} />
  if (!view) return <p>Loading…</p>

  const refused = view.refusals.length > 0
  const list = refused ? [] : ticks(view)
  const ready = list.every((t) => on[t.key])
  const tickBox = (t: Tick) => (
    <label className="tick">
      <input type="checkbox" checked={!!on[t.key]} onChange={(e) => setOn({ ...on, [t.key]: e.target.checked })} />
      {' '}{t.label}
    </label>
  )
  const section = (key: Tick['key'], title: string, lines: string[]) => lines.length === 0 ? null : (
    <section className="card">
      <h3>{title}</h3>
      <ul>{lines.map((line, i) => <li key={i}>{line}</li>)}</ul>
      {refused ? null : tickBox(list.find((t) => t.key === key)!)}
    </section>
  )

  const signOff = async () => {
    if (busy) return
    setBusy(true)
    setConflict(null)
    try {
      await postJson(`/uploads/${id}/sign-off`, { round: view.round, mapping_version: view.mapping_version })
      onSignedOff()
      navigate(`/uploads/${id}`, true)
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setConflict(e.lines)
      else setError(e)
      setBusy(false)
    }
  }

  return (
    <div>
      {refused
        ? <ul className="refusals">{view.refusals.map((r) => <li key={r}>{r}</li>)}</ul>
        : <p className="ok">Round {view.round} can be signed off. You sign off the items below.</p>}
      {section('open_warnings', 'Open warnings', view.open_warnings.map(itemLine))}
      {section('kept', 'Values kept as they are', view.kept.map((c) => [c.employee_id, correctionColumn(c), c.reason].filter(Boolean).join(' · ')))}
      {section('outside', 'Changes outside the highlights',
        view.outside.map((c) => [`Round ${c.round}`, c.employee_id, correctionColumn(c), correctionValues(c)].filter(Boolean).join(' · ')))}
      {section('leavers', 'Confirmed leavers', view.leavers)}
      {refused ? <Link to={`/uploads/${id}`} className="button">Back to review</Link> : (
        <button type="button" className="primary" disabled={!ready || busy} onClick={() => void signOff()}>Sign off round {view.round}</button>
      )}
      {conflict ? (
        <div>
          <div className="error" role="alert">{conflict.map((line, i) => <div key={i}>{line}</div>)}</div>
          <button type="button" onClick={() => { setConflict(null); setOn({}); setView(null); setReload(reload + 1) }}>
            Read again
          </button>
        </div>
      ) : null}
    </div>
  )
}
