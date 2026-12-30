/**
 * Resilience tests
 * What agents really send: missing data, wrong shapes, loops and core's own property names.
 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ComponentMapper } from '../../src/components/ComponentMapper'
import type { A2UIComponent } from '@ainative/ai-kit-a2ui-core/types'

const part = (
  type: string,
  properties: Record<string, unknown> = {},
  children?: string[]
): A2UIComponent => ({
  id: 'part',
  type,
  properties,
  ...(children && { children }),
})

interface Options {
  dataModel?: Record<string, unknown>
  others?: A2UIComponent[]
  onAction?: (action: string, context: Record<string, unknown>) => void
  onDataChange?: (path: string, value: unknown) => void
}

const ui = (
  component: A2UIComponent,
  { dataModel = {}, others = [], onAction = vi.fn(), onDataChange }: Options = {}
) => (
  <ComponentMapper
    component={component}
    componentsById={Object.fromEntries([component, ...others].map((c) => [c.id, c]))}
    dataModel={dataModel}
    onAction={onAction}
    {...(onDataChange && { onDataChange })}
  />
)

const page = () => document.body.textContent

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Falsy values', () => {
  it.each(['text', 'heading'])('%s shows zero and false', (type) => {
    const { rerender } = render(ui(part(type, { value: '/v' }), { dataModel: { v: 0 } }))
    expect(page()).toBe('0')
    rerender(ui(part(type, { value: '/v' }), { dataModel: { v: false } }))
    expect(page()).toBe('false')
  })

  it('shows a lone slash as text, not the whole data model', () => {
    render(ui(part('text', { value: '/' }), { dataModel: { secret: 1 } }))
    expect(page()).toBe('/')
  })
})

describe('Paths with no data yet', () => {
  it('leaves a checkbox unticked', () => {
    render(ui(part('checkBox', { label: 'x', checked: '/none' })))
    expect(screen.getByRole('checkbox')).not.toBeChecked()
  })

  it('leaves a text field empty', () => {
    render(ui(part('textField', { label: 'x', value: '/none/here' })))
    expect(screen.getByRole('textbox')).toHaveValue('')
  })

  it('keeps a modal closed', () => {
    render(ui(part('modal', { open: '/none' })))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('starts a slider at its minimum', () => {
    render(ui(part('slider', { label: 'x', value: '/none', min: 5 })))
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuenow', '5')
  })

  it.each([
    ['list', { items: '/none' }],
    ['choicePicker', { label: 'x', options: '/none' }],
    ['tabs', { tabs: '/none' }],
  ])('renders an empty %s', (type, properties) => {
    render(ui(part(type, properties)))
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('Malformed data', () => {
  it.each([
    ['an unreadable date', part('dateTimeInput', { label: 'x', value: 'soon' })],
    ['empty list entries', part('list', { items: [null, undefined, 3, 'Text', {}] })],
    ['odd options', part('choicePicker', { label: 'x', options: [null, 'a', { value: '' }] })],
    [
      'children that are not a list',
      { ...part('container'), children: 'text' as unknown as string[] },
    ],
    ['no properties', { id: 'part', type: 'textField' }],
    [
      'null properties',
      { id: 'part', type: 'card', properties: null as unknown as Record<string, unknown> },
    ],
    ['an inherited icon name', part('icon', { name: 'constructor' })],
    ['an inherited variant name', part('button', { variant: 'constructor' })],
  ])('survives %s', (_, component) => {
    render(ui(component))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('treats the text "false" as false', () => {
    render(ui(part('checkBox', { label: 'x', checked: 'false' })))
    expect(screen.getByRole('checkbox')).not.toBeChecked()
  })

  it('contains a failure to one component, and recovers with new data', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const good: A2UIComponent = { id: 'good', type: 'text', properties: { value: 'Still here' } }
    const bad = (style: unknown): A2UIComponent => ({
      id: 'bad',
      type: 'text',
      properties: { value: 'Fixed', color: style },
    })
    const parent = part('container', {}, ['good', 'bad'])
    const thrower = {
      toString: () => {
        throw new Error('bad value')
      },
    }

    const { rerender } = render(ui(parent, { others: [good, bad(thrower)] }))
    expect(screen.getByText('Still here')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toBeInTheDocument()

    rerender(ui(parent, { others: [good, bad('red')] }))
    expect(screen.getByText('Fixed')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('Loops', () => {
  it('stops when a component contains itself', () => {
    render(
      ui(part('container', {}, ['part', 'text']), {
        others: [{ id: 'text', type: 'text', properties: { value: 'Once' } }],
      })
    )
    expect(page()).toBe('Once')
  })

  it('stops when two components contain each other', () => {
    const other: A2UIComponent = {
      id: 'other',
      type: 'card',
      properties: { title: 'Other' },
      children: ['part'],
    }
    render(ui(part('container', {}, ['other']), { others: [other] }))
    expect(page()).toBe('Other')
  })

  it('still shows one component in two places', () => {
    const shared: A2UIComponent = { id: 'shared', type: 'text', properties: { value: 'x' } }
    const left: A2UIComponent = { id: 'left', type: 'container', children: ['shared'] }
    const right: A2UIComponent = { id: 'right', type: 'container', children: ['shared'] }
    render(ui(part('row', {}, ['left', 'right']), { others: [shared, left, right] }))
    expect(page()).toBe('xx')
  })
})

describe('Changing type under the same id', () => {
  it('moves between any two types', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const types = [
      'checkBox',
      'dateTimeInput',
      'text',
      'modal',
      'slider',
      'textField',
      'choicePicker',
      'checkBox',
    ]
    const { rerender } = render(ui(part('text')))
    for (const type of types) rerender(ui(part(type, { label: 'x' })))
    expect(screen.getByRole('checkbox')).toBeInTheDocument()
    expect(error).not.toHaveBeenCalled()
  })
})

describe('Property names from core', () => {
  it.each([{ disabled: true }, { loading: true }, { disabled: '/off' }])(
    'does not run a button with %j',
    async (extra) => {
      const onAction = vi.fn()
      render(
        ui(part('button', { label: 'Go', action: 'go', ...extra }), {
          onAction,
          dataModel: { off: true },
        })
      )
      await userEvent.click(screen.getByRole('button'))
      expect(onAction).not.toHaveBeenCalled()
    }
  )

  it('applies a button variant and size', () => {
    render(ui(part('button', { label: 'Go', variant: 'secondary', size: 'lg' })))
    expect(screen.getByRole('button')).toHaveClass('bg-secondary', 'h-11')
  })

  it('reads textField type and error', () => {
    render(ui(part('textField', { label: 'Email', type: 'email', error: 'Enter an email' })))
    const field = screen.getByRole('textbox', { name: 'Email' })
    expect(field).toHaveAttribute('type', 'email')
    expect(field).toBeInvalid()
    expect(field).toHaveAccessibleDescription('Enter an email')
  })

  it('reads and writes through dataBinding', async () => {
    const onDataChange = vi.fn()
    render(
      ui(part('textField', { label: 'x', dataBinding: '/name' }), {
        dataModel: { name: 'Ada' },
        onDataChange,
      })
    )
    expect(screen.getByRole('textbox')).toHaveValue('Ada')
    await userEvent.type(screen.getByRole('textbox'), '!')
    expect(onDataChange).toHaveBeenCalledWith('/name', 'Ada!')
  })

  it('reads tab ids and activeTab', () => {
    render(
      ui(
        part('tabs', {
          activeTab: 'b',
          tabs: [
            { id: 'a', label: 'A' },
            { id: 'b', label: 'B' },
          ],
        })
      )
    )
    expect(screen.getByRole('tab', { name: 'B' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'A' })).toHaveAttribute('aria-selected', 'false')
  })

  it('reads a modal title, and reports closing', async () => {
    const onAction = vi.fn()
    const onDataChange = vi.fn()
    render(
      ui(part('modal', { open: '/open', title: 'Details', onClose: 'closed' }), {
        dataModel: { open: true },
        onAction,
        onDataChange,
      })
    )
    expect(screen.getByRole('dialog', { name: 'Details' })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(onAction).toHaveBeenCalledWith('closed', { componentId: 'part' })
    expect(onDataChange).toHaveBeenCalledWith('/open', false)
  })

  it('shows plain list items and an empty message', () => {
    const { rerender } = render(ui(part('list', { items: ['One', 2] })))
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['One', '2'])
    rerender(ui(part('list', { items: [], emptyMessage: 'Nothing yet' })))
    expect(page()).toBe('Nothing yet')
  })

  it('sizes an image, and sets media options', () => {
    const { container, rerender } = render(
      ui(part('image', { src: '/a.png', alt: 'A', width: 40, objectFit: 'cover' }))
    )
    expect(screen.getByRole('img')).toHaveStyle({ width: '40px', objectFit: 'cover' })
    expect(screen.getByRole('img')).toHaveAttribute('src', '/a.png')
    rerender(ui(part('video', { src: 'a.mp4', controls: false, loop: true, muted: true })))
    const video = container.querySelector('video')!
    expect([video.controls, video.loop, video.muted]).toEqual([false, true, true])
  })

  it('styles text and dividers', () => {
    const { rerender } = render(ui(part('text', { value: 'x', color: 'red', align: 'center' })))
    expect(screen.getByText('x')).toHaveStyle({ color: 'rgb(255, 0, 0)', textAlign: 'center' })
    rerender(ui(part('divider', { orientation: 'vertical' })))
    expect(screen.getByRole('separator')).toHaveAttribute('aria-orientation', 'vertical')
  })

  it('names a slider, and shows a date label', () => {
    const { rerender } = render(ui(part('slider', { label: 'Volume', value: 3 })))
    expect(screen.getByRole('slider', { name: 'Volume' })).toBeInTheDocument()
    rerender(ui(part('dateTimeInput', { label: 'Start date' })))
    expect(screen.getByText('Start date')).toBeVisible()
  })

  it('blocks dates outside min and max', async () => {
    render(
      ui(
        part('dateTimeInput', {
          label: 'x',
          value: '2026-12-15',
          min: '2026-12-10',
          max: '2026-12-20',
        })
      )
    )
    await userEvent.click(screen.getByRole('button', { name: 'x' }))
    expect(screen.getByRole('gridcell', { name: '9' })).toBeDisabled()
    expect(screen.getByRole('gridcell', { name: '12' })).toBeEnabled()
    expect(screen.getByRole('gridcell', { name: '21' })).toBeDisabled()
  })
})
