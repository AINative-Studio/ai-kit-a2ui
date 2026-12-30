/**
 * useA2UIAgent
 * Owns a WebSocket connection to an A2UI agent: connection status, the
 * current surface's components and data model, sending actions, and
 * reconnecting after a failed or dropped connection.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import type { A2UIComponent, A2UIMessage } from '@ainative/ai-kit-a2ui-core/types'
import { A2UITransport, type TransportStatus } from '@ainative/ai-kit-a2ui-core/transport'
import { applyComponentUpdates, applyDataUpdates, toComponents, toDataModel } from '../lib/surface'
import type { DataModel } from '../lib/surface'

const MAX_RECONNECT_DELAY_MS = 30_000

export interface UseA2UIAgentOptions {
  /**
   * Delay before the first reconnect attempt, in ms. Doubles after each
   * failed attempt, up to 30 seconds. Default 1000.
   */
  reconnectDelayMs?: number
  /** Components to start with, before the agent sends a surface. */
  initialComponents?: A2UIComponent[]
  /** Data model to start with, before the agent sends a surface. */
  initialDataModel?: Record<string, unknown>
}

export interface UseA2UIAgentResult {
  /** Current connection status. */
  status: TransportStatus
  /** Last connection error, cleared once connected. */
  error: Error | null
  /** Current surface id, or null if no surface has been created yet. */
  surfaceId: string | null
  /** Current component list for the active surface. */
  components: A2UIComponent[]
  /** Current data model for the active surface. */
  dataModel: Record<string, unknown>
  /** Sends a userAction message for the active surface. No-op if disconnected or no surface. */
  sendAction: (action: string, context?: Record<string, unknown>) => void
  /** Writes a value into the local data model, for two-way binding. */
  setDataValue: (path: string, value: unknown) => void
}

/**
 * Connects to an A2UI agent over WebSocket and exposes its live surface
 * state. Reconnects until the hook unmounts.
 */
export function useA2UIAgent(
  agentUrl: string,
  options: UseA2UIAgentOptions = {}
): UseA2UIAgentResult {
  const { reconnectDelayMs = 1000, initialComponents, initialDataModel } = options

  const [status, setStatus] = useState<TransportStatus>('connecting')
  const [error, setError] = useState<Error | null>(null)
  const [surfaceId, setSurfaceId] = useState<string | null>(null)
  const [components, setComponents] = useState(() => toComponents(initialComponents))
  const [dataModel, setDataModel] = useState(() => toDataModel(initialDataModel))

  const transportRef = useRef<A2UITransport | null>(null)
  // Refs hold the latest values, so an action sent in the same event as a
  // change already carries that change
  const surfaceIdRef = useRef(surfaceId)
  const dataModelRef = useRef(dataModel)

  const commitDataModel = useCallback((next: DataModel) => {
    dataModelRef.current = next
    setDataModel(next)
  }, [])

  const setDataValue = useCallback(
    (path: string, value: unknown) =>
      commitDataModel(applyDataUpdates(dataModelRef.current, [{ path, operation: 'set', value }])),
    [commitDataModel]
  )

  useEffect(() => {
    let active = true
    let attempts = 0
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined

    const setSurface = (id: string | null, nextComponents: unknown, nextDataModel: unknown) => {
      surfaceIdRef.current = id
      setSurfaceId(id)
      setComponents(toComponents(nextComponents))
      commitDataModel(toDataModel(nextDataModel))
    }

    const connect = () => {
      // Reconnecting is handled here, so the transport must not do it as well
      const transport = new A2UITransport(agentUrl, { autoReconnect: false })
      transportRef.current = transport

      // A closed connection can still report events. Only the current one counts.
      const listen = <T>(event: string, handler: (data: T) => void) =>
        transport.on<T>(event, (data) => {
          if (active && transportRef.current === transport) handler(data)
        })

      const onSurface = <K extends A2UIMessage['type']>(
        type: K,
        handler: (message: Extract<A2UIMessage, { type: K }>) => void
      ) =>
        listen<Extract<A2UIMessage, { type: K }> & { surfaceId?: string }>(type, (message) => {
          const current = surfaceIdRef.current
          const forAnother = current && message.surfaceId && message.surfaceId !== current
          if (!forAnother) handler(message)
        })

      listen<TransportStatus>('statusChange', (next) => {
        setStatus(next)
        if (next === 'connected') {
          attempts = 0
          setError(null)
        }
        if (next === 'disconnected') {
          const delay = Math.min(reconnectDelayMs * 2 ** attempts, MAX_RECONNECT_DELAY_MS)
          attempts += 1
          clearTimeout(reconnectTimer)
          reconnectTimer = setTimeout(connect, delay)
        }
      })

      listen<Error>('error', setError)

      listen<Extract<A2UIMessage, { type: 'createSurface' }>>('createSurface', (message) =>
        setSurface(message.surfaceId, message.components, message.dataModel)
      )
      onSurface('updateComponents', (message) =>
        setComponents((previous) => applyComponentUpdates(previous, message.updates))
      )
      onSurface('updateDataModel', (message) =>
        commitDataModel(applyDataUpdates(dataModelRef.current, message.updates))
      )
      onSurface('deleteSurface', () => setSurface(null, [], {}))

      transport.connect().catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err : new Error(String(err)))
      })
    }

    connect()

    return () => {
      active = false
      clearTimeout(reconnectTimer)
      transportRef.current?.disconnect()
      transportRef.current = null
    }
  }, [agentUrl, reconnectDelayMs, commitDataModel])

  const sendAction = useCallback((action: string, context: Record<string, unknown> = {}) => {
    const transport = transportRef.current
    const surface = surfaceIdRef.current
    if (!transport?.isConnected || !surface) return

    try {
      transport.send({
        type: 'userAction',
        surfaceId: surface,
        action,
        context,
        dataModel: dataModelRef.current,
      })
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)))
    }
  }, [])

  return { status, error, surfaceId, components, dataModel, sendAction, setDataValue }
}
