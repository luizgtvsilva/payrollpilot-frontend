import { useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError, postFile, sheetNames } from './api.ts'
import type { Client, UploadStatus } from './api.ts'
import { ErrorLines, SheetChoice, navigate } from './ui.tsx'

export function StartPage({ clients }: { clients: Client[] }) {
  const [clientId, setClientId] = useState('')
  const [period, setPeriod] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [sheets, setSheets] = useState<string[] | null>(null)

  const send = async (sheet?: string) => {
    const id = clientId || clients[0]?.id
    if (!id || !file || busy) return
    setBusy(true)
    setError(null)
    try {
      const fields: Record<string, string> = sheet === undefined ? { period } : { period, sheet }
      const upload = await postFile<UploadStatus>(`/clients/${id}/uploads`, fields, file)
      navigate('/uploads/' + upload.upload_id)
    } catch (e) {
      const names = e instanceof ApiError ? sheetNames(e.lines) : null
      setSheets(names)
      setError(names ? null : e)
      setBusy(false)
    }
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    setSheets(null)
    void send()
  }

  return (
    <form onSubmit={onSubmit} className="card">
      <h1 className="caption">Upload a payroll file</h1>
      <p>
        <label>Client{' '}
          <select value={clientId || clients[0]?.id || ''} onChange={(e) => setClientId(e.target.value)}>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.id})</option>)}
          </select>
        </label>
      </p>
      <p>
        <label>Period{' '}
          <input type="month" required value={period} onChange={(e) => setPeriod(e.target.value)} />
        </label>
      </p>
      <p>
        <label>File{' '}
          <input type="file" accept=".csv,.xlsx" required onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
      </p>
      <p><button type="submit" className="primary" disabled={busy}>Upload</button></p>
      {sheets ? <SheetChoice names={sheets} onPick={(name) => void send(name)} /> : null}
      {error ? <ErrorLines error={error} /> : null}
    </form>
  )
}
