export type Status = 'received' | 'unreadable' | 'awaiting_header_row' | 'header_row_chosen' | 'awaiting_mapping'
  | 'checking' | 'in_review' | 'check_failed' | 'signed_off'
export type Severity = 'blocking' | 'awaiting_approval' | 'warning'
export interface Client { id: string; name: string; country: string }
export interface UploadStatus {
  upload_id: string; client_id: string; period: string; round: number
  status: Status | null; tier: 'exact' | 'close' | 'new' | null; findings: Record<Severity, number> | null
}
export interface Profile { kind: string; format: string | null; empty_share: number; distinct: number; length: [number, number] }
export interface MappingColumn {
  entry: string; header: string; target: string | null; source: 'saved' | 'dictionary' | 'model' | null
  needs_confirmation: boolean; reason: string | null; strong: boolean; profile: Profile | null
}
export interface MappingView {
  round: number; tier: 'exact' | 'close' | 'new'; header_row: number; columns: MappingColumn[]
  missing: Record<string, string>; targets: Record<string, string>; confirmed: Record<string, string> | null
}
export interface FindingItem {
  id: string; level: 'row' | 'column' | 'file'; row: number | null; employee_id: string | null
  message: string; suggestion: string | null
}
export interface FindingGroup {
  check: string; field: string | null; severity: Severity; direction: string | null; amount: string | null
  items: FindingItem[]
}
export interface FindingsView { round: number; mapping_version: number; groups: FindingGroup[] }
export interface CorrectionItem {
  id: string; round: number; employee_id: string; field: string | null; header: string | null; check: string
  outcome: 'fixed' | 'kept' | 'removed'; fix_kind: string | null; original: string; new: string; reason: string | null
}
export interface CorrectionsView { round: number; mapping_version: number; items: CorrectionItem[] }
export interface SignOffView {
  round: number; mapping_version: number | null; can_sign_off: boolean; refusals: string[]
  open_warnings: FindingItem[]; kept: CorrectionItem[]; outside: CorrectionItem[]; leavers: string[]
}
export type ChangeEvent =
  | { type: 'change'; employee_id: string; field: string; old: string; new: string; effective_date: string }
  | { type: 'payment'; employee_id: string; field: string; amount: string; effective_date: string }
  | { type: 'joiner'; employee_id: string; values: Record<string, string>; effective_date: string }
  | { type: 'leaver'; employee_id: string; end_date: string; end_date_assumed: boolean }
export interface ChangeSetView { upload_id: string; period: string; round: number; signed_by: string; events: ChangeEvent[] }

export const USERS = ['ana', 'bruno'] as const
const USER_KEY = 'payrollpilot.user'

// The user is read once per tab, so another tab that switches user does not change this tab's header.
let current: string | null = null

export function getUser(): string {
  return (current ??= localStorage.getItem(USER_KEY) ?? 'ana')
}

export function setUser(user: string): void {
  current = user
  localStorage.setItem(USER_KEY, user)
}

export class ApiError extends Error {
  status: number
  lines: string[]
  constructor(status: number, lines: string[]) {
    super(lines.join('\n'))
    this.status = status
    this.lines = lines
  }
}

export function errorLines(status: number, body: string): string[] {
  try {
    const detail: unknown = JSON.parse(body)?.detail
    if (typeof detail === 'string') return [detail]
    if (Array.isArray(detail) && detail.length > 0) {
      if (detail.every((d) => typeof d === 'string')) return detail
      if (detail.every((d) => typeof d?.msg === 'string')) return detail.map((d) => d.msg)
    }
  } catch {
    // not JSON: fall through to the status and the body text
  }
  return [`${status} ${body}`.trim()]
}

// Known limit (design 6.1): a sheet name that holds ", " splits in two.
export function sheetNames(lines: string[]): string[] | null {
  const prefix = 'choose a sheet: '
  const line = lines.find((l) => l.startsWith(prefix))
  return line ? line.slice(prefix.length).split(', ') : null
}

export function filenameFrom(disposition: string | null, fallback: string): string {
  return disposition?.match(/filename="([^"]+)"/)?.[1] ?? fallback
}

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  headers.set('X-User-Id', getUser())
  const response = await fetch('/api' + path, { ...init, headers })
  if (!response.ok) throw new ApiError(response.status, errorLines(response.status, await response.text()))
  return response
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  return (await request(path, init)).json() as Promise<T>
}

export function postJson<T>(path: string, body: unknown): Promise<T> {
  return api<T>(path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
}

export function postFile<T>(path: string, fields: Record<string, string>, file: File): Promise<T> {
  const form = new FormData()
  for (const [key, value] of Object.entries(fields)) form.append(key, value)
  form.append('file', file)
  return api<T>(path, { method: 'POST', body: form })
}

export async function downloadCopy(uploadId: string): Promise<void> {
  const response = await request(`/uploads/${uploadId}/review-copy`)
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = filenameFrom(response.headers.get('Content-Disposition'), 'review-copy.xlsx')
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
