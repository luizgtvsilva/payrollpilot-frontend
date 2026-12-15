import { useEffect, useState } from 'react'
import { ApiError } from './api.ts'
import type { Client } from './api.ts'
import { currentStep, screenFor, stepLabels } from './flow.ts'
import type { Route } from './flow.ts'
import { ErrorLines, Link } from './ui.tsx'
import { HeaderRowPicker } from './HeaderRowPicker.tsx'
import { RoundUpload } from './RoundUpload.tsx'
import { MappingScreen } from './MappingScreen.tsx'
import { ChangeSet } from './ChangeSet.tsx'
import { SignOffScreen } from './SignOffScreen.tsx'
import { ReviewScreen } from './ReviewScreen.tsx'
import { usePolledUpload } from './usePolledUpload.ts'

function Waiting({ round, status }: { round: number; status: string }) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [])
  return (
    <div className="waiting">
      <p><strong>Checking round {round}…</strong></p>
      <p className="muted">Status: {status}</p>
      <p className="muted">{seconds} s</p>
    </div>
  )
}

export function UploadPage({ route, clients, onContext }: {
  route: Exclude<Route, { page: 'start' }>; clients: Client[]; onContext: (text: string) => void
}) {
  const { upload, error, refresh } = usePolledUpload(route.id)
  const [mappingVersion, setMappingVersion] = useState<number | null>(null)
  const client = upload ? clients.find((c) => c.id === upload.client_id) : undefined
  const context = upload ? `${client ? `${client.name} (${client.id})` : upload.client_id} · ${upload.period}` : ''
  useEffect(() => {
    onContext(context)
    return () => onContext('')
  }, [context, onContext])

  if (error instanceof ApiError && error.status === 403) {
    return (
      <div>
        <p className="error">This upload does not exist, or you have no access to it.</p>
        <Link to="/" className="button">Back to the start page</Link>
      </div>
    )
  }
  if (error instanceof ApiError && error.status >= 500) {
    return (
      <div>
        <p>The server failed:</p>
        <ErrorLines error={error} />
        <button type="button" onClick={refresh}>Try again.</button>
      </div>
    )
  }
  if (error) return <ErrorLines error={error} />
  if (!upload) return <p>Loading…</p>

  const labels = stepLabels(upload, mappingVersion)
  const screen = screenFor(upload.status)
  // Design 6.4: the re-map page works for in_review and check_failed; any other status shows its own screen.
  const remapPage = route.page === 'remap' && (screen === 'review' || screen === 'checkFailed')
  const signOffPage = route.page === 'signOff' && ['review', 'changeSet'].includes(screen)
  // The step bar follows the screen shown, so a route that falls back to the status screen uses the status rule.
  const current = currentStep(upload.status, upload.round, remapPage || signOffPage ? route.page : 'upload')
  const field = new URLSearchParams(location.search).get('field')
  return (
    <div>
      <ol className="steps">
        {labels.map((label, i) => (
          <li key={label} className={i < current ? 'done' : i === current ? 'current' : 'later'}>{label}</li>
        ))}
      </ol>
      {screen === 'waiting'
        ? <Waiting round={upload.round} status={upload.status ?? 'unknown'} />
        : remapPage
          ? <MappingScreen upload={upload} mode="remap" field={field} onDone={refresh} />
        : signOffPage
          ? <SignOffScreen upload={upload} onMappingVersion={setMappingVersion} onSignedOff={refresh} />
          : screen === 'changeSet'
            ? <ChangeSet upload={upload} />
            : screen === 'headerRow'
              ? <HeaderRowPicker upload={upload} onChosen={refresh} />
              : screen === 'mapping'
                ? <MappingScreen upload={upload} mode="confirm" field={null} onDone={refresh} />
                : screen === 'review'
                  ? <ReviewScreen upload={upload} onUploaded={refresh} onMappingVersion={setMappingVersion} />
                  : screen === 'unreadable'
                    ? <div>
                        <p className="error">Round {upload.round} could not be read.</p>
                        <RoundUpload key={upload.round} uploadId={upload.upload_id} nextRound={upload.round + 1} onUploaded={refresh} />
                      </div>
                    : <div>
                        <p className="error">The checks failed for round {upload.round}.</p>
                        <p><Link to={`/uploads/${upload.upload_id}/remap`} className="button">Re-map columns</Link></p>
                        <RoundUpload key={upload.round} uploadId={upload.upload_id} nextRound={upload.round + 1} onUploaded={refresh} />
                      </div>}
    </div>
  )
}
