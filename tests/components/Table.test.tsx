/**
 * Table Adapter Tests
 */

import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ComponentMapper } from '../../src/components/ComponentMapper'
import type { A2UIComponent } from '@ainative/ai-kit-a2ui-core/types'

const columns = [
  { key: 'name', label: 'Account', sortable: true },
  { key: 'days', label: 'Days quiet', align: 'right', sortable: true },
]
const rows = [
  { id: 'a', name: 'Apex', days: 90 },
  { id: 'b', name: 'birch', days: 9 },
  { id: 'c', name: 'Cedar', days: null },
  { id: 'd', name: 'Delta', days: 72 },
]

const table = (properties: Record<string, unknown>): A2UIComponent => ({
  id: 'deals',
  type: 'table',
  properties: { caption: 'Open deals', columns, rows, ...properties },
})

const ui = (
  component: A2UIComponent,
  dataModel: Record<string, unknown> = {},
  onAction: (action: string, context: Record<string, unknown>) => void = vi.fn()
) => (
  <ComponentMapper
    component={component}
    componentsById={{ [component.id]: component }}
    dataModel={dataModel}
    onAction={onAction}
  />
)

const firstColumn = () => screen.getAllByRole('rowheader').map((cell) => cell.textContent)

describe('Table Component Adapter', () => {
  describe('Rendering', () => {
    it('renders a real table with a caption, column headers and row headers', () => {
      render(ui(table({})))

      const element = screen.getByRole('table', { name: 'Open deals' })
      expect(within(element).getAllByRole('columnheader')).toHaveLength(2)
      expect(firstColumn()).toEqual(['Apex', 'birch', 'Cedar', 'Delta'])
      expect(screen.getByRole('cell', { name: '90' })).toHaveStyle({ textAlign: 'right' })
    })

    it('renders zero, false and missing values', () => {
      render(
        ui(
          table({
            columns: [
              { key: 'name', label: 'Name' },
              { key: 'count', label: 'Count' },
              { key: 'live', label: 'Live' },
              { key: 'gone', label: 'Gone' },
            ],
            rows: [{ id: 1, name: 'Row', count: 0, live: false }],
          })
        )
      )
      expect(screen.getAllByRole('cell').map((cell) => cell.textContent)).toEqual([
        '0',
        'false',
        '',
      ])
    })

    it('does not read inherited fields', () => {
      render(
        ui(
          table({
            columns: [
              { key: 'name', label: 'Name' },
              { key: 'constructor', label: 'X' },
            ],
            rows: [{ name: 'Row' }],
          })
        )
      )
      expect(screen.getByRole('cell').textContent).toBe('')
    })

    it.each([[[]], ['/missing'], [undefined], ['not rows']])(
      'shows the empty text for rows %j',
      (value) => {
        render(ui(table({ rows: value, emptyText: 'No open deals' })))
        expect(screen.getByText('No open deals')).toBeInTheDocument()
        expect(screen.getAllByRole('columnheader')).toHaveLength(2)
      }
    )

    it('survives missing columns and malformed rows', () => {
      render(ui(table({ columns: undefined, rows: [null, 'x', 3] })))
      expect(screen.getByRole('table')).toBeInTheDocument()
    })

    it('renders rows that share an id', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {})
      render(
        ui(
          table({
            rows: [
              { id: 1, name: 'One' },
              { id: 1, name: 'Two' },
            ],
          })
        )
      )
      expect(firstColumn()).toEqual(['One', 'Two'])
      expect(error).not.toHaveBeenCalled()
      error.mockRestore()
    })
  })

  describe('Data binding', () => {
    it('updates when bound rows change', () => {
      const component = table({ rows: '/deals' })
      const { rerender } = render(ui(component, { deals: rows.slice(0, 1) }))
      expect(firstColumn()).toEqual(['Apex'])

      rerender(ui(component, { deals: rows.slice(0, 2) }))
      expect(firstColumn()).toEqual(['Apex', 'birch'])
    })

    it('keeps the chosen sort when bound rows change', async () => {
      const component = table({ rows: '/deals' })
      const { rerender } = render(ui(component, { deals: rows.slice(0, 2) }))
      await userEvent.click(screen.getByRole('button', { name: 'Days quiet' }))
      expect(firstColumn()).toEqual(['birch', 'Apex'])

      rerender(ui(component, { deals: [...rows.slice(0, 2), { id: 'e', name: 'Elm', days: 1 }] }))
      expect(firstColumn()).toEqual(['Elm', 'birch', 'Apex'])
    })
  })

  describe('Sorting', () => {
    it('sorts numbers by value, then reverses, then restores the original order', async () => {
      render(ui(table({})))
      const header = screen.getByRole('columnheader', { name: 'Days quiet' })
      const button = within(header).getByRole('button')

      await userEvent.click(button)
      expect(firstColumn()).toEqual(['birch', 'Delta', 'Apex', 'Cedar'])
      expect(header).toHaveAttribute('aria-sort', 'ascending')

      await userEvent.click(button)
      expect(firstColumn()).toEqual(['Apex', 'Delta', 'birch', 'Cedar'])
      expect(header).toHaveAttribute('aria-sort', 'descending')

      await userEvent.click(button)
      expect(firstColumn()).toEqual(['Apex', 'birch', 'Cedar', 'Delta'])
      expect(header).toHaveAttribute('aria-sort', 'none')
    })

    it('sorts text without regard to case', async () => {
      render(ui(table({ rows: [...rows].reverse() })))
      await userEvent.click(screen.getByRole('button', { name: 'Account' }))
      expect(firstColumn()).toEqual(['Apex', 'birch', 'Cedar', 'Delta'])
    })

    it('works from the keyboard', async () => {
      render(ui(table({})))
      screen.getByRole('button', { name: 'Days quiet' }).focus()
      await userEvent.keyboard('{Enter}')
      expect(firstColumn()[0]).toBe('birch')
    })

    it('does not change the data it was given', async () => {
      const original = [...rows]
      render(ui(table({})))
      await userEvent.click(screen.getByRole('button', { name: 'Days quiet' }))
      expect(rows).toEqual(original)
    })

    it('offers no sort on other columns', () => {
      render(ui(table({ columns: [{ key: 'name', label: 'Account' }] })))
      expect(screen.queryByRole('button')).toBeNull()
      expect(screen.getByRole('columnheader')).not.toHaveAttribute('aria-sort')
    })
  })

  describe('Row actions', () => {
    it('sends the row, even after sorting', async () => {
      const onAction = vi.fn()
      render(ui(table({ rowAction: 'open-deal' }), {}, onAction))
      await userEvent.click(screen.getByRole('button', { name: 'Days quiet' }))
      await userEvent.click(screen.getByRole('button', { name: 'birch' }))

      expect(onAction).toHaveBeenCalledTimes(1)
      expect(onAction).toHaveBeenCalledWith('open-deal', {
        componentId: 'deals',
        rowId: 'b',
        row: rows[1],
      })
    })

    it('uses rowKey to identify the row', async () => {
      const onAction = vi.fn()
      render(ui(table({ rowAction: 'open-deal', rowKey: 'name' }), {}, onAction))
      screen.getByRole('button', { name: 'Apex' }).focus()
      await userEvent.keyboard('{Enter}')
      expect(onAction).toHaveBeenCalledWith('open-deal', expect.objectContaining({ rowId: 'Apex' }))
    })

    it('renders no row buttons without an action', () => {
      render(ui(table({})))
      expect(screen.queryByRole('button', { name: 'Apex' })).toBeNull()
    })
  })

  it('scrolls sideways inside its own box', () => {
    const { container } = render(ui(table({})))
    expect(container.querySelector('.a2ui-table')).toHaveStyle({ overflowX: 'auto' })
  })
})
