import { useEffect, useState } from 'react'
import { api, downloadCopy } from './api.ts'
import type { CorrectionsView, FindingGroup, FindingsView, SignOffView, UploadStatus } from './api.ts'
import { COPY_STEPS, SEVERITY_LABELS, checkLabel, correctionColumn, correctionCounts, correctionValues, formatAmount, itemLine } from './review.ts'
import { RoundUpload } from './RoundUpload.tsx'
import { ErrorLines, Link, SeverityTag } from './ui.tsx'

const SHOWN = 5

function GroupCard({ group, uploadId }: { group: FindingGroup; uploadId: string }) {
  const [all, setAll] = useState(false)
  const items = all ? group.items : group.items.slice(0, SHOWN)
  return (
    <section className="card">
      <h3>
        <span>
          <SeverityTag severity={group.severity} /> {checkLabel(group.check)}
          {group.field ? ` · ${group.field}` : ''}
        </span>
        <span className="muted">{group.amount ? `${formatAmount(group.amount)} at stake` : group.items.length}</span>
      </h3>
      <ul>{items.map((item) => <li key={item.id}>
        {itemLine(item)}
        {item.level === 'column' && group.field ? (
          <> <Link to={`/uploads/${uploadId}/remap?field=${encodeURIComponent(group.field)}`}>Re-map this column</Link> or fix the column in the file</>
        ) : null}
        {item.suggestion ? <div className="suggestion">{item.suggestion}</div> : null}
      </li>)}</ul>
      {!all && group.items.length > SHOWN
        ? <p><button type="button" onClick={() => setAll(true)}>Show all {group.items.length}</button></p> : null}
    </section>
  )
}

function RoundSummary({ round, view, error }: { round: number; view: CorrectionsView | null; error: unknown }) {
  if (error) return <ErrorLines error={error} />
  if (!view) return null
  const c = correctionCounts(view.items)
  return (
    <section className="card">
      <h3>What changed in round {round}</h3>
      <p>{c.fixed} fixed · {c.kept} kept · {c.removed} removed · {c.outside} changed outside the highlights</p>
      {view.items.length > 0 ? (
        <table>
          <thead><tr><th>Employee</th><th>Column</th><th>Outcome</th><th>Values</th><th>Reason or fix kind</th></tr></thead>
          <tbody>{view.items.map((i) => (
            <tr key={i.id}>
              <td>{i.employee_id}</td><td>{correctionColumn(i)}</td><td>{i.outcome}</td>
              <td>{correctionValues(i)}</td><td>{(i.outcome === 'kept' ? i.reason : i.fix_kind) ?? ''}</td>
            </tr>))}
          </tbody>
        </table>
      ) : null}
    </section>
  )
}

export function ReviewScreen({ upload, onUploaded, onMappingVersion }: {
  upload: UploadStatus; onUploaded: () => void; onMappingVersion: (v: number) => void
}) {
  const [findings, setFindings] = useState<FindingsView | null>(null)
  const [signOff, setSignOff] = useState<SignOffView | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [corrections, setCorrections] = useState<CorrectionsView | null>(null)
  const [correctionsError, setCorrectionsError] = useState<unknown>(null)
  const [downloading, setDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState<unknown>(null)
  const id = upload.upload_id

  useEffect(() => {
    let cancelled = false
    Promise.all([api<FindingsView>(`/uploads/${id}/findings`), api<SignOffView>(`/uploads/${id}/sign-off`)])
      .then(([f, s]) => {
        if (cancelled) return
        setFindings(f)
        setSignOff(s)
        onMappingVersion(f.mapping_version)
      })
      .catch((e: unknown) => { if (!cancelled) setError(e) })
    return () => { cancelled = true }
  }, [id, upload, onMappingVersion]) // `upload` changes on every refresh, so a re-map shows its new findings

  useEffect(() => {
    setCorrections(null)
    setCorrectionsError(null)
    if (upload.round < 2) return
    let cancelled = false
    api<CorrectionsView>(`/uploads/${id}/corrections`)
      .then((c) => { if (!cancelled) setCorrections(c) })
      .catch((e: unknown) => { if (!cancelled) setCorrectionsError(e) })
    return () => { cancelled = true }
  }, [id, upload])

  const download = async () => {
    setDownloading(true)
    setDownloadError(null)
    try {
      await downloadCopy(id)
    } catch (e) {
      setDownloadError(e)
    }
    setDownloading(false)
  }

  if (error) return <ErrorLines error={error} />
  if (!findings || !signOff) return <p>Loading…</p>

  const count = findings.groups.reduce((n, g) => n + g.items.length, 0)
  return (
    <div className="review">
      <div className="main">
        {upload.round >= 2 ? <RoundSummary round={upload.round} view={corrections} error={correctionsError} /> : null}
        <h2>{findings.groups.length === 0
          ? `No findings in round ${upload.round}.`
          : `${count} ${count === 1 ? 'finding' : 'findings'} in ${findings.groups.length} ${findings.groups.length === 1 ? 'group' : 'groups'}`}</h2>
        {findings.groups.map((g) => <GroupCard key={`${g.check}|${g.field}|${g.direction}`} group={g} uploadId={id} />)}
      </div>
      <aside className="side card">
        <p className="caption">Round {upload.round} · mapping v{findings.mapping_version}</p>
        {upload.findings ? (
          <p className="counts">{(Object.keys(SEVERITY_LABELS) as (keyof typeof SEVERITY_LABELS)[])
            .map((s) => <span key={s}><span className={`severity severity-${s}`}>{upload.findings![s]}</span> {SEVERITY_LABELS[s]}</span>)}</p>
        ) : null}
        <ol>
          <li>
            <button type="button" className="primary" disabled={downloading} onClick={() => void download()}>
              Download the highlighted copy
            </button>
            {downloadError ? <ErrorLines error={downloadError} /> : null}
          </li>
          <li><ul>{COPY_STEPS.map((text) => <li key={text}>{text}</li>)}</ul></li>
          <li><RoundUpload key={upload.round} uploadId={id} nextRound={upload.round + 1} onUploaded={onUploaded} /></li>
        </ol>
        <p><Link to={`/uploads/${id}/remap`}>Re-map columns</Link></p>
        <h3>Sign-off</h3>
        {signOff.refusals.length > 0
          ? <ul className="refusals">{signOff.refusals.map((r) => <li key={r}>{r}</li>)}</ul>
          : <p><Link to={`/uploads/${id}/sign-off`} className="button primary">Go to sign-off</Link></p>}
      </aside>
    </div>
  )
}
