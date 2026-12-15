import { useState } from 'react'
import { ApiError, postFile, sheetNames } from './api.ts'
import { ErrorLines, SheetChoice } from './ui.tsx'

export function RoundUpload({ uploadId, nextRound, onUploaded }: {
  uploadId: string; nextRound: number; onUploaded: () => void
}) {
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [sheets, setSheets] = useState<string[] | null>(null)

  const send = async (sheet?: string) => {
    if (!file || busy) return
    setBusy(true)
    setError(null)
    try {
      await postFile(`/uploads/${uploadId}/rounds`, sheet === undefined ? {} : { sheet }, file)
      onUploaded()
    } catch (e) {
      const names = e instanceof ApiError ? sheetNames(e.lines) : null
      setSheets(names)
      setError(names ? null : e)
      setBusy(false)
    }
  }

  return (
    <div className="round-upload">
      <input type="file" accept=".xlsx,.csv" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setSheets(null) }} />
      <button type="button" className="primary" disabled={busy || !file} onClick={() => void send()}>Upload as round {nextRound}</button>
      {sheets ? <SheetChoice names={sheets} onPick={(name) => void send(name)} /> : null}
      {error ? <ErrorLines error={error} /> : null}
    </div>
  )
}
