/**
 * useA2UIAgent Tests
 * TDD: RED phase - Write failing tests first
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { useA2UIAgent } from '../../src/hooks/useA2UIAgent'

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

  constructor(public url: string) {
    lastWebSocketInstance = this
    setTimeout(() => {
      this.readyState = MockWebSocket.OPEN
      if (this.onopen) this.onopen(new Event('open'))
    }, 10)
  }

  send(_data: string): void {
    if (this.readyState !== MockWebSocket.OPEN) {
      throw new Error('WebSocket is not open')
    }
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

describe('useA2UIAgent', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    lastWebSocketInstance = null
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('starts in a connecting state and transitions to connected', async () => {
    const { result } = renderHook(() => useA2UIAgent('wss://test.example.com'))

    expect(result.current.status).toBe('connecting')

    await waitFor(() => {
      expect(result.current.status).toBe('connected')
    })
  })

  it('applies a createSurface message to components and dataModel', async () => {
    const { result } = renderHook(() => useA2UIAgent('wss://test.example.com'))

    await waitFor(() => expect(result.current.status).toBe('connected'))

    const message = {
      type: 'createSurface',
      surfaceId: 'surface-1',
      components: [{ id: 'text-1', type: 'text', properties: { value: 'Hello' } }],
      dataModel: { greeting: 'Hello' },
    }

    act(() => {
      lastWebSocketInstance!.onmessage!(
        new MessageEvent('message', { data: JSON.stringify(message) })
      )
    })

    await waitFor(() => {
      expect(result.current.components).toHaveLength(1)
      expect(result.current.dataModel).toEqual({ greeting: 'Hello' })
      expect(result.current.surfaceId).toBe('surface-1')
    })
  })

  it('reconnects automatically after an unexpected disconnect', async () => {
    const { result } = renderHook(() =>
      useA2UIAgent('wss://test.example.com', { reconnectDelayMs: 10 })
    )

    await waitFor(() => expect(result.current.status).toBe('connected'))

    const firstInstance = lastWebSocketInstance!
    act(() => {
      firstInstance.close()
    })

    await waitFor(() => {
      expect(lastWebSocketInstance).not.toBe(firstInstance)
    })

    await waitFor(() => {
      expect(result.current.status).toBe('connected')
    })
  })

  it('disconnects and stops reconnecting on unmount', async () => {
    const { result, unmount } = renderHook(() =>
      useA2UIAgent('wss://test.example.com', { reconnectDelayMs: 10 })
    )

    await waitFor(() => expect(result.current.status).toBe('connected'))

    const closeSpy = vi.spyOn(lastWebSocketInstance!, 'close')
    unmount()

    expect(closeSpy).toHaveBeenCalled()
  })
})
