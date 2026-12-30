/**
 * Chart Adapter Tests
 */

import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { ComponentMapper } from '../../src/components/ComponentMapper'
import type { A2UIComponent } from '@ainative/ai-kit-a2ui-core/types'

const data = [
  { week: 'Nov 24', hours: 6.4, target: 2 },
  { week: 'Dec 1', hours: 2.8, target: 2 },
  { week: 'Dec 8', hours: 1.4, target: 2 },
]

const chart = (properties: Record<string, unknown> = {}): A2UIComponent => ({
  id: 'reply-time',
  type: 'chart',
  properties: {
    kind: 'line',
    title: 'Time to first reply',
    data,
    x: 'week',
    series: [{ key: 'hours', label: 'Hours' }],
    ...properties,
  },
})

const ui = (component: A2UIComponent, dataModel: Record<string, unknown> = {}) => (
  <ComponentMapper
    component={component}
    componentsById={{ [component.id]: component }}
    dataModel={dataModel}
    onAction={vi.fn()}
  />
)

const all = (container: HTMLElement, name: string) => [
  ...container.querySelectorAll(`[data-chart="${name}"]`),
]
const numbers = (element: Element | undefined, ...names: string[]) =>
  names.map((name) => Number(element?.getAttribute(name)))

describe('Chart Component Adapter', () => {
  describe('Line', () => {
    it('draws one line with a marker for each point', () => {
      const { container } = render(ui(chart()))
      expect(all(container, 'line')).toHaveLength(1)
      expect(all(container, 'point')).toHaveLength(3)
    })

    it('places higher values higher up and later points further right', () => {
      const { container } = render(ui(chart()))
      const [first, second, third] = all(container, 'point').map((p) => numbers(p, 'cx', 'cy'))
      expect(first![1]).toBeLessThan(second![1]!)
      expect(second![1]).toBeLessThan(third![1]!)
      expect(first![0]).toBeLessThan(second![0]!)
      expect(second![0]).toBeLessThan(third![0]!)
    })

    it('leaves a gap for a missing value', () => {
      const { container } = render(
        ui(chart({ data: [data[0], data[1], { week: 'x', hours: null }, data[2], data[2]] }))
      )
      const path = all(container, 'line')[0]!.getAttribute('d')!
      expect(path.match(/M/g)).toHaveLength(2)
      expect(all(container, 'point')).toHaveLength(4)
    })

    it('shows a single point', () => {
      const { container } = render(ui(chart({ data: [data[0]] })))
      expect(all(container, 'point')).toHaveLength(1)
      expect(container.innerHTML).not.toContain('NaN')
    })
  })

  describe('Bar', () => {
    it('draws a bar per point and series, scaled from zero', () => {
      const { container } = render(
        ui(
          chart({
            kind: 'bar',
            data: [
              { week: 'a', hours: 10 },
              { week: 'b', hours: 5 },
            ],
          })
        )
      )
      const [ten, five] = all(container, 'bar').map((bar) => numbers(bar, 'height')[0]!)
      expect(ten! / five!).toBeCloseTo(2, 5)
    })

    it('draws negative values below the zero line', () => {
      const { container } = render(
        ui(
          chart({
            kind: 'bar',
            data: [
              { week: 'a', hours: 4 },
              { week: 'b', hours: -4 },
            ],
          })
        )
      )
      const [up, down] = all(container, 'bar').map((bar) => numbers(bar, 'y', 'height'))
      expect(up![0]! + up![1]!).toBeCloseTo(down![0]!, 5)
      expect(down![1]).toBeGreaterThan(0)
    })

    it('does not overlap bars in a group', () => {
      const { container } = render(
        ui(
          chart({
            kind: 'bar',
            series: [
              { key: 'hours', label: 'Hours' },
              { key: 'target', label: 'Target' },
            ],
          })
        )
      )
      const bars = all(container, 'bar')
        .map((bar) => numbers(bar, 'x', 'width'))
        .sort((a, b) => a[0]! - b[0]!)
      expect(bars).toHaveLength(6)
      bars
        .slice(1)
        .forEach((bar, i) =>
          expect(bar[0]).toBeGreaterThanOrEqual(bars[i]![0]! + bars[i]![1]! - 0.01)
        )
    })
  })

  describe('Goal', () => {
    it('draws a labelled goal line inside the plot, even outside the data', () => {
      const { container } = render(ui(chart({ goal: 40 })))
      const [y] = numbers(all(container, 'goal')[0], 'y1')
      expect(y).toBeGreaterThanOrEqual(0)
      expect(y).toBeLessThan(numbers(all(container, 'point')[0], 'cy')[0]!)
      expect(screen.getByText('Goal 40')).toBeInTheDocument()
    })

    it('accepts a goal of zero, and one bound to the data model', () => {
      const { container, rerender } = render(ui(chart({ goal: 0 })))
      expect(all(container, 'goal')).toHaveLength(1)
      rerender(ui(chart({ goal: '/goal' }), { goal: 3 }))
      expect(screen.getByText('Goal 3')).toBeInTheDocument()
    })

    it.each([undefined, null, 'soon', '/missing', ''])('draws no line for goal %j', (goal) => {
      const { container } = render(ui(chart({ goal })))
      expect(all(container, 'goal')).toHaveLength(0)
    })
  })

  describe('Data binding', () => {
    it('updates when bound data changes', () => {
      const component = chart({ data: '/replyTime' })
      const { container, rerender } = render(ui(component, { replyTime: data.slice(0, 2) }))
      expect(all(container, 'point')).toHaveLength(2)
      rerender(ui(component, { replyTime: data }))
      expect(all(container, 'point')).toHaveLength(3)
    })
  })

  describe('Accessibility', () => {
    it('names the picture and gives the values as a table', () => {
      render(ui(chart()))
      expect(screen.getByRole('img', { name: 'Time to first reply' })).toBeInTheDocument()

      const table = screen.getByRole('table', { name: 'Time to first reply' })
      expect(within(table).getAllByRole('row')).toHaveLength(4)
      expect(within(table).getByRole('rowheader', { name: 'Dec 1' })).toBeInTheDocument()
      expect(within(table).getByRole('cell', { name: '2.8' })).toBeInTheDocument()
    })

    it('tells series apart by more than color', () => {
      const series = [
        { key: 'hours', label: 'Hours' },
        { key: 'target', label: 'Target' },
      ]
      const { container, rerender } = render(ui(chart({ series })))
      const dashes = all(container, 'line').map((line) => line.getAttribute('stroke-dasharray'))
      expect(new Set(dashes).size).toBe(2)

      rerender(ui(chart({ series, kind: 'bar' })))
      const fills = new Set(all(container, 'bar').map((bar) => bar.getAttribute('fill')))
      expect(fills.size).toBe(2)
      expect([...fills].some((fill) => fill!.startsWith('url(#'))).toBe(true)
    })

    it('shows a legend only for several series', () => {
      const { container, rerender } = render(ui(chart()))
      expect(all(container, 'legend')).toHaveLength(0)
      rerender(
        ui(
          chart({
            series: [
              { key: 'hours', label: 'Hours' },
              { key: 'target', label: 'Target' },
            ],
          })
        )
      )
      expect(all(container, 'legend')[0]).toHaveTextContent('HoursTarget')
    })
  })

  describe('Unusual data', () => {
    it.each([[[]], ['/missing'], [undefined], [[{ week: 'a', hours: 'n/a' }]]])(
      'shows the empty text for %j',
      (value) => {
        const { container } = render(ui(chart({ data: value, emptyText: 'No replies yet' })))
        expect(screen.getByText('No replies yet')).toBeInTheDocument()
        expect(container.querySelector('svg')).toBeNull()
      }
    )

    it.each([
      ['equal values', [5, 5, 5]],
      ['all zero', [0, 0]],
      ['very large', [1e12, 3e12]],
      ['very small', [0.0001, 0.0003]],
      ['infinite', [1, Infinity, 2]],
      ['numeric text', ['4', '8']],
    ])('draws %s without breaking', (_, values) => {
      for (const kind of ['line', 'bar']) {
        const { container, unmount } = render(
          ui(chart({ kind, data: values.map((hours, i) => ({ week: `w${i}`, hours })) }))
        )
        expect(container.querySelector('svg')).toBeInTheDocument()
        expect(container.innerHTML).not.toMatch(/NaN|Infinity"/)
        unmount()
      }
    })

    it('thins out crowded labels but keeps every value in the table', () => {
      const many = Array.from({ length: 60 }, (_, i) => ({ week: `Week ${i}`, hours: i }))
      const { container } = render(ui(chart({ data: many })))
      expect(all(container, 'x-label').length).toBeLessThanOrEqual(12)
      expect(screen.getAllByRole('row')).toHaveLength(61)
    })

    it('draws a line for an unknown kind', () => {
      const { container } = render(ui(chart({ kind: 'radar' })))
      expect(all(container, 'line')).toHaveLength(1)
    })
  })
})
