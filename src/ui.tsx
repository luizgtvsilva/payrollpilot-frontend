import type { MouseEvent, ReactNode } from 'react'
import { ApiError } from './api.ts'
import type { Severity } from './api.ts'
import { SEVERITY_LABELS } from './review.ts'

export function navigate(path: string, replace = false): void {
  if (replace) history.replaceState(null, '', path)
  else history.pushState(null, '', path)
  dispatchEvent(new PopStateEvent('popstate'))
}

export function Link({ to, children, className }: { to: string; children: ReactNode; className?: string }) {
  const onClick = (event: MouseEvent) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return
    event.preventDefault()
    navigate(to)
  }
  return <a href={to} onClick={onClick} className={className}>{children}</a>
}

export function ErrorLines({ error }: { error: unknown }) {
  const lines = error instanceof ApiError ? error.lines : [String(error)]
  return <div className="error" role="alert">{lines.map((line, i) => <div key={i}>{line}</div>)}</div>
}

export function SheetChoice({ names, onPick }: { names: string[]; onPick: (name: string) => void }) {
  return (
    <div className="sheet-choice">
      <p>This workbook has more than one sheet. Choose the sheet to use.</p>
      {names.map((name) => <button key={name} type="button" onClick={() => onPick(name)}>{name}</button>)}
    </div>
  )
}

export function SeverityTag({ severity }: { severity: Severity }) {
  return <span className={`severity severity-${severity}`}>{SEVERITY_LABELS[severity]}</span>
}
