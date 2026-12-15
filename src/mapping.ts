import type { MappingColumn, MappingView, Profile } from './api.ts'

export type Choices = Record<string, string> // entry → target; '' means not decided

export const toDecide = (view: MappingView): MappingColumn[] => view.columns.filter((c) => c.needs_confirmation)
export const matched = (view: MappingView): MappingColumn[] => view.columns.filter((c) => !c.needs_confirmation)

export function initialChoices(view: MappingView, mode: 'confirm' | 'remap'): Choices {
  if (mode === 'remap') return Object.fromEntries(view.columns.map((c) => [c.entry, view.confirmed?.[c.entry] ?? c.target ?? '']))
  return Object.fromEntries(toDecide(view).map((c) => [c.entry, c.strong && c.target ? c.target : '']))
}

// First column the builder must still decide; falls back to the first column to decide, then the first column.
export const firstToDecide = (view: MappingView, initial: Choices): MappingColumn | undefined =>
  toDecide(view).find((c) => !initial[c.entry]) ?? toDecide(view)[0] ?? view.columns[0]

export const decidedCount = (choices: Choices): number => Object.values(choices).filter((t) => t !== '').length

export const missingLines = (missing: Record<string, string>): string[] =>
  Object.entries(missing).map(([entry, target]) => `The saved mapping has '${entry}' (${target}), which this file does not have.`)

export function profileLine(profile: Profile | null): string {
  if (!profile) return ''
  const [min, max] = profile.length
  const parts = [profile.kind]
  if (profile.format) parts.push(profile.format)
  parts.push(`${Math.round(profile.empty_share * 100)}% empty`, `${profile.distinct} distinct`,
    `length ${min === max ? min : `${min}–${max}`}`)
  return parts.join(' · ')
}

// R4: strength shows for columns to decide only.
export const sourceTag = (column: MappingColumn): string => {
  const source = column.source ?? 'unknown'
  return column.needs_confirmation ? `${source} · ${column.strong ? 'strong' : 'weak'}` : source
}

export function padRows(rows: string[][]): string[][] {
  const width = Math.max(0, ...rows.map((r) => r.length))
  return rows.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? ''))
}

// Only the entries whose target changed go to /mapping/remap.
export function remapBody(round: number, choices: Choices, confirmed: Record<string, string> | null) {
  const columns = Object.fromEntries(Object.entries(choices).filter(([entry, t]) => t !== (confirmed?.[entry] ?? '')))
  return { round, columns }
}

export const entryForField = (confirmed: Record<string, string> | null, field: string | null): string | null =>
  (confirmed && field && Object.entries(confirmed).find(([, t]) => t === field)?.[0]) || null
