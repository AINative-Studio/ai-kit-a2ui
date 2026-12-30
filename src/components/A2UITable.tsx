/**
 * A2UITable
 * Rows and columns, with optional sorting and row actions
 */

import { useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { formatValue, readField, toRows } from '../lib/data'
import type { DataRow } from '../lib/data'

interface TableColumn {
  key: string
  label: string
  align?: 'left' | 'center' | 'right'
  sortable?: boolean
}

interface Sort {
  key: string
  direction: 'ascending' | 'descending'
}

export interface A2UITableProps {
  id: string
  /** Agent-supplied, so checked before use */
  columns: unknown
  rows: unknown
  caption?: string | undefined
  rowKey?: string | undefined
  emptyText?: string | undefined
  /** Called with the chosen row. Row buttons only render when this is set. */
  onRowAction?: ((context: Record<string, unknown>) => void) | undefined
}

const isMissing = (value: unknown) => value === null || value === undefined || value === ''

/** Numbers by value, everything else as text. Missing values stay last in both directions. */
function compareValues(a: unknown, b: unknown, direction: Sort['direction']): number {
  if (isMissing(a) || isMissing(b)) return Number(isMissing(a)) - Number(isMissing(b))

  const order =
    typeof a === 'number' && typeof b === 'number'
      ? a - b
      : formatValue(a).localeCompare(formatValue(b), undefined, {
          numeric: true,
          sensitivity: 'base',
        })
  return direction === 'ascending' ? order : -order
}

const cellStyle = (column: TableColumn): CSSProperties => ({
  padding: '8px 12px',
  textAlign: column.align ?? 'left',
})

const plainButton: CSSProperties = {
  background: 'none',
  border: 0,
  padding: 0,
  font: 'inherit',
  color: 'inherit',
  textAlign: 'inherit',
  cursor: 'pointer',
}

export function A2UITable({
  id,
  columns: rawColumns,
  rows: rawRows,
  caption,
  rowKey = 'id',
  emptyText = 'No data',
  onRowAction,
}: A2UITableProps) {
  const [sort, setSort] = useState<Sort | null>(null)

  const columns = toRows(rawColumns) as unknown as TableColumn[]

  const rows = useMemo(() => {
    const indexed = toRows(rawRows).map((row, index) => ({ row, index }))
    if (!sort) return indexed

    return indexed.sort((a, b) =>
      compareValues(readField(a.row, sort.key), readField(b.row, sort.key), sort.direction)
    )
  }, [rawRows, sort])

  // Each press moves on: ascending, descending, then the agent's own order
  const toggleSort = (key: string) =>
    setSort((current) => {
      if (current?.key !== key) return { key, direction: 'ascending' }
      return current.direction === 'ascending' ? { key, direction: 'descending' } : null
    })

  const renderFirstCell = (row: DataRow, index: number, text: string) => {
    if (!onRowAction) return text

    const rowId = readField(row, rowKey) ?? index
    return (
      <button
        type="button"
        style={{ ...plainButton, textDecoration: 'underline' }}
        onClick={() => onRowAction({ componentId: id, rowId, row })}
      >
        {text || String(rowId)}
      </button>
    )
  }

  return (
    <div className="a2ui-table" style={{ overflowX: 'auto' }}>
      <table className="w-full text-sm" style={{ borderCollapse: 'collapse', width: '100%' }}>
        {caption && (
          <caption className="font-medium" style={{ textAlign: 'left', padding: '0 12px 8px' }}>
            {caption}
          </caption>
        )}
        <thead>
          <tr className="border-b">
            {columns.map((column) => {
              const direction = sort?.key === column.key ? sort.direction : 'none'
              return (
                <th
                  key={column.key}
                  scope="col"
                  style={cellStyle(column)}
                  {...(column.sortable && { 'aria-sort': direction })}
                >
                  {column.sortable ? (
                    <button
                      type="button"
                      style={plainButton}
                      onClick={() => toggleSort(column.key)}
                    >
                      {column.label}
                      <span aria-hidden="true">
                        {{ ascending: ' ↑', descending: ' ↓', none: ' ↕' }[direction]}
                      </span>
                    </button>
                  ) : (
                    column.label
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={Math.max(columns.length, 1)} style={{ padding: '16px 12px' }}>
                {emptyText}
              </td>
            </tr>
          )}
          {rows.map(({ row, index }) => (
            <tr key={index} className="border-b">
              {columns.map((column, columnIndex) => {
                const text = formatValue(readField(row, column.key))
                return columnIndex === 0 ? (
                  <th
                    key={column.key}
                    scope="row"
                    style={{ ...cellStyle(column), fontWeight: 500 }}
                  >
                    {renderFirstCell(row, index, text)}
                  </th>
                ) : (
                  <td key={column.key} style={cellStyle(column)}>
                    {text}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
