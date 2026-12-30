/**
 * Connection tests
 * Dropped, failed, replaced and misbehaving connections.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderToString } from 'react-dom/server'
import { A2UIRenderer } from '../../src/components/A2UIRenderer'
import type { A2UIRendererProps } from '../../src/components/A2UIRenderer'
import { useA2UIAgent } from '../../src/hooks/useA2UIAgent'

/** A socket the test drives by hand. Like a real one, it reports closing later. */
class FakeSocket {
  static OPEN = 1
  static all: FakeSocket[] = []
  readyState = 0
  sent: Array<Record<string, unknown>> = []
  onopen?: () => void
  onclose?: () => void
  onerror?: () => void
  onmessage?: (event: { data: string }) => void

  constructor(public url: string) {
    FakeSocket.all.push(this)
  }
  send(data: string) {
    this.sent.push(JSON.parse(data) as Record<string, unknown>)
  }
  close() {
    this.readyState = 2
  }
  open() {
    this.readyState = 1
    this.onopen?.()
  }
  receive(message: unknown) {
    this.onmessage?.({ data: JSON.stringify(message) })
  }
  drop() {
    this.readyState = 3
    this.onclose?.()
  }
  fail() {
    this.onerror?.()
    this.drop()
  }
}

const socket = (index = 0) => FakeSocket.all[index]!
const surface = (properties: Record<string, unknown>, dataModel = {}, type = 'text') => ({
  type: 'createSurface',
  surfaceId: 's',
  components: [{ id: 'a', type, properties }],
  dataModel,
})
const show = (props: Partial<A2UIRendererProps> = {}) =>
  render(<A2UIRenderer agentUrl="ws://one" {...props} />)
const page = () => document.body.textContent

beforeEach(() => {
  FakeSocket.all = []
  vi.stubGlobal('WebSocket', FakeSocket)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Before connecting', () => {
  it('renders initial components on the server', () => {
    const html = renderToString(
      <A2UIRenderer
        agentUrl="ws://one"
        initialComponents={[{ id: 'a', type: 'text', properties: { value: '/greeting' } }]}
        initialDataModel={{ greeting: 'Hello from the server' }}
      />
    )
    expect(html).toContain('Hello from the server')
    expect(html).not.toContain('Connecting')
  })

  it('shows the loading component', () => {
    show({ loadingComponent: 'One moment', className: 'mine', theme: 'dark' })
    expect(screen.getByText('One moment')).toHaveClass('a2ui-renderer', 'dark', 'mine')
  })
})

describe('Losing the connection', () => {
  it('keeps the screen, says so, and recovers', () => {
    vi.useFakeTimers()
    show()
    act(() => socket().open())
    act(() => socket().receive(surface({ value: 'First' })))
    act(() => socket().drop())
    expect(page()).toContain('First')
    expect(screen.getByRole('status')).toHaveTextContent('Reconnecting')

    act(() => void vi.advanceTimersByTime(1000))
    act(() => socket(1).open())
    act(() => socket(1).receive(surface({ value: 'Second' })))
    expect(page()).toBe('Second')
  })

  it('keeps trying when the first connection fails, waiting longer each time', () => {
    vi.useFakeTimers()
    const onError = vi.fn()
    show({ onError, errorComponent: (error) => `Sorry: ${error.message}` })
    act(() => socket(0).fail())
    expect(screen.getByRole('alert')).toHaveTextContent('Sorry: ')
    expect(onError).toHaveBeenCalled()

    act(() => void vi.advanceTimersByTime(1000))
    expect(FakeSocket.all).toHaveLength(2)
    act(() => socket(1).fail())
    act(() => void vi.advanceTimersByTime(1000))
    expect(FakeSocket.all).toHaveLength(2)
    act(() => void vi.advanceTimersByTime(1000))
    expect(FakeSocket.all).toHaveLength(3)

    act(() => socket(2).open())
    act(() => socket(2).receive(surface({ value: 'Back' })))
    expect(page()).toBe('Back')
  })

  it('opens one replacement connection, not several', () => {
    vi.useFakeTimers()
    const Hook = () => {
      useA2UIAgent('ws://one')
      return null
    }
    render(<Hook />)
    act(() => socket(0).open())
    act(() => socket(0).drop())
    act(() => void vi.advanceTimersByTime(1000))
    act(() => socket(1).open())
    act(() => void vi.advanceTimersByTime(20_000))
    expect(FakeSocket.all).toHaveLength(2)
  })

  it('stops trying after unmounting', () => {
    vi.useFakeTimers()
    const { unmount } = show()
    act(() => socket().open())
    act(() => socket().drop())
    unmount()
    act(() => void vi.advanceTimersByTime(60_000))
    expect(FakeSocket.all).toHaveLength(1)
  })

  it('ignores an old connection that closes late', () => {
    const { rerender } = show()
    act(() => socket(0).open())
    rerender(<A2UIRenderer agentUrl="ws://two" />)
    act(() => socket(1).open())
    act(() => socket(1).receive(surface({ value: 'New' })))
    act(() => socket(0).receive(surface({ value: 'Old' })))
    act(() => socket(0).drop())
    expect(page()).toBe('New')
  })
})

describe('Messages', () => {
  it('skips a bad data update and applies the rest', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    show()
    act(() => socket().open())
    act(() => socket().receive(surface({ value: '/v' }, { v: 'old', list: [1] })))
    act(() =>
      socket().receive({
        type: 'updateDataModel',
        surfaceId: 's',
        updates: [
          { path: '/list/9/x', operation: 'set', value: 1 },
          { path: 'no-slash', operation: 'remove' },
          null,
          { path: '/v', operation: 'set', value: 'new' },
        ],
      })
    )
    expect(page()).toBe('new')
  })

  it.each([
    [{ type: 'updateDataModel', updates: [{ path: '/v', operation: 'set', value: 'theirs' }] }],
    [{ type: 'updateComponents', updates: [{ id: 'a', operation: 'remove' }] }],
    [{ type: 'deleteSurface' }],
  ])('ignores %j for another surface', (message) => {
    show()
    act(() => socket().open())
    act(() => socket().receive(surface({ value: '/v' }, { v: 'mine' })))
    act(() => socket().receive({ ...message, surfaceId: 'other' }))
    expect(page()).toBe('mine')
  })

  it.each([
    [{ type: 'createSurface', surfaceId: 's' }],
    [{ type: 'createSurface', surfaceId: 's', components: [null, 'x', { id: 1 }], dataModel: [] }],
    [{ type: 'updateComponents', surfaceId: 's' }],
    [{ type: 'updateDataModel', surfaceId: 's' }],
  ])('survives %j', (message) => {
    show()
    act(() => socket().open())
    act(() => socket().receive(message))
    expect(screen.getByRole('main')).toBeInTheDocument()
  })

  it('does not duplicate a component that is added twice', () => {
    show()
    act(() => socket().open())
    act(() => socket().receive(surface({ value: 'One' })))
    act(() =>
      socket().receive({
        type: 'updateComponents',
        surfaceId: 's',
        updates: [
          {
            id: 'a',
            operation: 'add',
            component: { id: 'a', type: 'text', properties: { value: 'Two' } },
          },
        ],
      })
    )
    expect(page()).toBe('Two')
  })

  it('sends the value the user just chose', async () => {
    show()
    act(() => socket().open())
    act(() =>
      socket().receive(
        surface({ label: 'On', checked: '/on', action: 'toggle' }, { on: false }, 'checkBox')
      )
    )
    await userEvent.click(screen.getByRole('checkbox'))
    expect(socket().sent[0]).toMatchObject({ action: 'toggle', dataModel: { on: true } })
  })
})
