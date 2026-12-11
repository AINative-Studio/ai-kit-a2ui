/**
 * useA2UIAgent
 * Owns a WebSocket connection to an A2UI agent: connection status, the
 * current surface's components and data model, sending actions, and
 * auto-reconnecting after an unexpected disconnect.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import type { A2UIComponent, A2UIMessage } from '@ainative/ai-kit-a2ui-core/types'
import { A2UITransport, type TransportStatus } from '@ainative/ai-kit-a2ui-core/transport'
import { JSONPointer } from '@ainative/ai-kit-a2ui-core/json-pointer'

export interface UseA2UIAgentOptions {
  /** Delay before attempting to reconnect after a disconnect, in ms. Default 1000. */
  reconnectDelayMs?: number
}

export interface UseA2UIAgentResult {
  /** Current connection status. */
  status: TransportStatus
  /** Last connection error, if any. */
  error: Error | null
  /** Current surface id, or null if no surface has been created yet. */
  surfaceId: string | null
  /** Current component list for the active surface. */
  components: A2UIComponent[]
  /** Current data model for the active surface. */
  dataModel: Record<string, unknown>
  /** Sends a userAction message for the active surface. No-op if disconnected or no surface. */
  sendAction: (action: string, context?: Record<string, unknown>) => void
}

/**
 * Connects to an A2UI agent over WebSocket and exposes its live surface
 * state. Reconnects automatically (with `reconnectDelayMs` backoff) if the
 * connection drops for any reason other than the hook unmounting.
 */
export function useA2UIAgent(
  agentUrl: string,
  options: UseA2UIAgentOptions = {}
): UseA2UIAgentResult {
  const { reconnectDelayMs = 1000 } = options

  const [status, setStatus] = useState<TransportStatus>('connecting')
  const [error, setError] = useState<Error | null>(null)
  const [surfaceId, setSurfaceId] = useState<string | null>(null)
  const [components, setComponents] = useState<A2UIComponent[]>([])
  const [dataModel, setDataModel] = useState<Record<string, unknown>>({})

  const transportRef = useRef<A2UITransport | null>(null)

  useEffect(() => {
    let unmounted = false
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined
    let transport: A2UITransport | undefined

    const connect = () => {
      transport = new A2UITransport(agentUrl)
      transportRef.current = transport

      transport.on<TransportStatus>('statusChange', (nextStatus) => {
        setStatus(nextStatus)

        if (nextStatus === 'disconnected' && !unmounted) {
          reconnectTimer = setTimeout(connect, reconnectDelayMs)
        }
      })

      transport.on('error', (err: Error) => {
        setError(err)
      })

      transport.on('createSurface', (message: A2UIMessage) => {
        if (message.type === 'createSurface') {
          setSurfaceId(message.surfaceId)
          setComponents(message.components)
          setDataModel(message.dataModel || {})
        }
      })

      transport.on('updateComponents', (message: A2UIMessage) => {
        if (message.type === 'updateComponents') {
          setComponents((prev) => {
            const updated = [...prev]
            message.updates.forEach((update) => {
              const index = updated.findIndex((c) => c.id === update.id)
              if (update.operation === 'add' && update.component) {
                updated.push(update.component)
              } else if (update.operation === 'update' && update.component && index >= 0) {
                updated[index] = update.component
              } else if (update.operation === 'remove' && index >= 0) {
                updated.splice(index, 1)
              }
            })
            return updated
          })
        }
      })

      transport.on('updateDataModel', (message: A2UIMessage) => {
        if (message.type === 'updateDataModel') {
          setDataModel((prev) => {
            const next = structuredClone(prev)
            for (const update of message.updates) {
              if (update.operation === 'remove') {
                JSONPointer.remove(next, update.path)
              } else {
                JSONPointer.set(next, update.path, update.value)
              }
            }
            return next
          })
        }
      })

      transport.on('deleteSurface', (message: A2UIMessage) => {
        if (message.type === 'deleteSurface') {
          setSurfaceId(null)
          setComponents([])
          setDataModel({})
        }
      })

      transport.connect().catch((err) => {
        setError(err as Error)
      })
    }

    connect()

    return () => {
      unmounted = true
      if (reconnectTimer) clearTimeout(reconnectTimer)
      transport?.disconnect()
      transportRef.current = null
    }
  }, [agentUrl, reconnectDelayMs])

  const sendAction = useCallback(
    (action: string, context: Record<string, unknown> = {}) => {
      const transport = transportRef.current
      if (!transport || !transport.isConnected || !surfaceId) return

      transport.send({
        type: 'userAction',
        surfaceId,
        action,
        context,
        dataModel,
      })
    },
    [surfaceId, dataModel]
  )

  return { status, error, surfaceId, components, dataModel, sendAction }
}
