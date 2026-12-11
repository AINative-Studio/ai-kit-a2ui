/**
 * A2UIAgentProvider / useComponentState / useAgentAction / useA2UIConnection
 * TDD: RED phase - Write failing tests first
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, renderHook, waitFor, act } from '@testing-library/react'
import type { ReactNode } from 'react'
import { A2UIAgentProvider } from '../../src/hooks/A2UIAgentProvider'
import { useComponentState } from '../../src/hooks/useComponentState'
import { useAgentAction } from '../../src/hooks/useAgentAction'
import { useA2UIConnection } from '../../src/hooks/useA2UIConnection'

let lastWebSocketInstance: MockWebSocket | null = null

class MockWebSocket {
  static CONNECTING = 0
  static OPEN = 1
  static CLOSING = 2
  static CLOSED = 3

  readyState = MockWebSocket.CONNECTING
  onopen: ((event: Event) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  sent: string[] = []

  constructor(public url: string) {
    lastWebSocketInstance = this
    setTimeout(() => {
      this.readyState = MockWebSocket.OPEN
      if (this.onopen) this.onopen(new Event('open'))
    }, 10)
  }

  send(data: string): void {
    if (this.readyState !== MockWebSocket.OPEN) {
      throw new Error('WebSocket is not open')
    }
    this.sent.push(data)
  }

  close(): void {
    this.readyState = MockWebSocket.CLOSED
    if (this.onclose) this.onclose(new CloseEvent('close'))
  }
}

class MockCloseEvent extends Event {
  constructor(type: string) {
    super(type)
  }
}
global.CloseEvent = MockCloseEvent as any
global.WebSocket = MockWebSocket as any

function wrapper({ children }: { children: ReactNode }) {
  return <A2UIAgentProvider agentUrl="wss://test.example.com">{children}</A2UIAgentProvider>
}

async function createSurfaceWithDataModel(dataModel: Record<string, unknown>) {
  await waitFor(() => expect(lastWebSocketInstance?.readyState).toBe(MockWebSocket.OPEN))

  act(() => {
    lastWebSocketInstance!.onmessage!(
      new MessageEvent('message', {
        data: JSON.stringify({
          type: 'createSurface',
          surfaceId: 'surface-1',
          components: [],
          dataModel,
        }),
      })
    )
  })
}

describe('useA2UIConnection', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    lastWebSocketInstance = null
  })

  it('reflects the shared connection status', async () => {
    const { result } = renderHook(() => useA2UIConnection(), { wrapper })

    expect(result.current.status).toBe('connecting')
    await waitFor(() => expect(result.current.status).toBe('connected'))
  })
})

describe('useComponentState', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    lastWebSocketInstance = null
  })

  it('returns the current value at a JSON Pointer path', async () => {
    const { result } = renderHook(() => useComponentState('/user/name'), { wrapper })

    await createSurfaceWithDataModel({ user: { name: 'Ada' } })

    await waitFor(() => expect(result.current[0]).toBe('Ada'))
  })

  it('re-renders when updateDataModel changes the bound path', async () => {
    const { result } = renderHook(() => useComponentState('/user/name'), { wrapper })

    await createSurfaceWithDataModel({ user: { name: 'Ada' } })
    await waitFor(() => expect(result.current[0]).toBe('Ada'))

    act(() => {
      lastWebSocketInstance!.onmessage!(
        new MessageEvent('message', {
          data: JSON.stringify({
            type: 'updateDataModel',
            surfaceId: 'surface-1',
            updates: [{ path: '/user/name', operation: 'set', value: 'Grace' }],
          }),
        })
      )
    })

    await waitFor(() => expect(result.current[0]).toBe('Grace'))
  })
})

describe('useAgentAction', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    lastWebSocketInstance = null
  })

  it('sends a userAction message for the active surface when invoked', async () => {
    const { result } = renderHook(() => useAgentAction('submit'), { wrapper })

    await createSurfaceWithDataModel({})

    act(() => {
      result.current({ componentId: 'button-1' })
    })

    await waitFor(() => {
      expect(lastWebSocketInstance!.sent).toHaveLength(1)
    })
    const sent = JSON.parse(lastWebSocketInstance!.sent[0])
    expect(sent).toMatchObject({
      type: 'userAction',
      surfaceId: 'surface-1',
      action: 'submit',
      context: { componentId: 'button-1' },
    })
  })
})
