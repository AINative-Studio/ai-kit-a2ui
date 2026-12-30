/** Helpers for agent-supplied data, which may be missing or malformed. */

export type DataRow = Record<string, unknown>

/** Keeps the entries that are plain records. Anything else becomes an empty list. */
export function toRows(value: unknown): DataRow[] {
  if (!Array.isArray(value)) return []
  return value.filter(
    (item): item is DataRow => typeof item === 'object' && item !== null && !Array.isArray(item)
  )
}

/** Like toRows, but also accepts plain text and numbers, as `{ value }` */
export function toEntries(value: unknown): DataRow[] {
  if (!Array.isArray(value)) return []
  return toRows(value.map((item: unknown) => (typeof item === 'object' ? item : { value: item })))
}

/** Reads an own field, so a key such as "constructor" never returns an inherited value. */
export function readField(row: DataRow, key: string): unknown {
  return Object.prototype.hasOwnProperty.call(row, key) ? row[key] : undefined
}

/** Text for a value. Zero and false are kept, missing values are blank. */
export function formatValue(value: unknown): string {
  if (value === null || value === undefined) return ''
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}
