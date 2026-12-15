import { useEffect, useState } from 'react'
import { api, postJson } from './api.ts'
import type { UploadStatus } from './api.ts'
import { ErrorLines } from './ui.tsx'
import { padRows } from './mapping.ts'

export function HeaderRowPicker({ upload, onChosen }: { upload: UploadStatus; onChosen: () => void }) {
  const [rows, setRows] = useState<string[][] | null>(null)
  const [loadError, setLoadError] = useState<unknown>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [postError, setPostError] = useState<unknown>(null)

  useEffect(() => {
    let cancelled = false
    api<{ rows: string[][] }>(`/uploads/${upload.upload_id}/first-rows`)
      .then((r) => { if (!cancelled) setRows(padRows(r.rows)) }, (e) => { if (!cancelled) setLoadError(e) })
    return () => { cancelled = true }
  }, [upload.upload_id])

  const choose = async () => {
    if (selected === null) return
    setBusy(true)
    setPostError(null)
    try {
      await postJson(`/uploads/${upload.upload_id}/header-row`, { round: upload.round, header_row: selected })
      onChosen()
    } catch (e) {
      setPostError(e)
      setBusy(false)
    }
  }

  if (loadError) return <ErrorLines error={loadError} />
  if (!rows) return <p>Loading…</p>
  return (
    <div className="header-row-picker">
      <p>The system did not find the header row. Click the row that holds the column names.</p>
      <div className="card">
        <div className="file">
          <table>
            <tbody>
              {rows.map((row, r) => (
                <tr key={r} className={r === selected ? 'header-row' : ''} onClick={() => setSelected(r)}>
                  <th scope="row">{r + 1}</th>
                  {row.map((cell, i) => <td key={i}>{cell}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <button type="button" className="primary" disabled={selected === null || busy} onClick={() => void choose()}>
        {selected === null ? 'Choose a row' : `Use row ${selected + 1} as the header row`}
      </button>
      {postError ? <ErrorLines error={postError} /> : null}
    </div>
  )
}
