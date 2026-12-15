import type { Status, UploadStatus } from './api.ts'

export type Page = 'start' | 'upload' | 'remap' | 'signOff'
export type Route = { page: 'start' } | { page: 'upload' | 'remap' | 'signOff'; id: string }
export type Screen = 'waiting' | 'unreadable' | 'headerRow' | 'mapping' | 'review' | 'checkFailed' | 'changeSet'

export function parseRoute(pathname: string): Route {
  const match = pathname.match(/^\/uploads\/([^/]+)(\/remap|\/sign-off)?\/?$/)
  if (!match) return { page: 'start' }
  const page = match[2] === '/remap' ? 'remap' : match[2] === '/sign-off' ? 'signOff' : 'upload'
  return { page, id: match[1] }
}

const SCREENS: Partial<Record<Status, Screen>> = {
  unreadable: 'unreadable', awaiting_header_row: 'headerRow', awaiting_mapping: 'mapping',
  in_review: 'review', check_failed: 'checkFailed', signed_off: 'changeSet',
}

// R2: a null or unknown status shows the waiting screen.
export function screenFor(status: Status | null): Screen {
  return (status && SCREENS[status]) || 'waiting'
}

export function isPolled(status: Status | null): boolean {
  return screenFor(status) === 'waiting'
}

export const STEPS = ['Upload', 'Map columns', 'Review', 'Sign off', 'Change-set'] as const

// R3: index into STEPS.
export function currentStep(status: Status | null, round: number, page: Page): number {
  if (page === 'remap') return 1
  if (page === 'signOff') return 3
  switch (status) {
    case 'awaiting_header_row': case 'header_row_chosen': case 'awaiting_mapping': return 1
    case 'checking': case 'in_review': case 'check_failed': return 2
    case 'signed_off': return 4
    default: return round >= 2 && status ? 2 : 0 // received, unreadable, null, unknown
  }
}

export function stepLabels(upload: UploadStatus, mappingVersion: number | null): string[] {
  return [
    STEPS[0],
    upload.tier ? `${STEPS[1]} · ${upload.tier}` : STEPS[1],
    `${STEPS[2]} · round ${upload.round}` + (mappingVersion === null ? '' : ` · mapping v${mappingVersion}`),
    STEPS[3],
    STEPS[4],
  ]
}
