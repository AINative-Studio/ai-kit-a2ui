/**
 * A2UIRenderer Component
 * Main renderer for A2UI protocol in React
 *
 * @example
 * ```tsx
 * <A2UIRenderer
 *   agentUrl="wss://agent.example.com"
 *   onAction={(action, context) => console.log(action, context)}
 * />
 * ```
 */

import { useEffect, useState, useCallback, useMemo } from 'react'
import type { A2UIComponent, A2UIMessage } from '@ainative/ai-kit-a2ui-core/types'
import { A2UITransport } from '@ainative/ai-kit-a2ui-core/transport'
import { JSONPointer } from '@ainative/ai-kit-a2ui-core/json-pointer'
import { ComponentMapper } from './ComponentMapper'

export interface A2UIRendererProps {
  /** WebSocket URL for agent connection */
  agentUrl: string
  /** Callback for user actions */
  onAction?: (action: string, context: Record<string, unknown>) => void
  /** Optional initial components */
  initialComponents?: A2UIComponent[]
  /** Optional initial data model */
  initialDataModel?: Record<string, unknown>
}

type RenderState = 'disconnected' | 'connecting' | 'connected' | 'error'

export function A2UIRenderer({
  agentUrl,
  onAction,
  initialComponents = [],
  initialDataModel = {},
}: A2UIRendererProps) {
  const [state, setState] = useState<RenderState>('connecting')
  const [surfaceId, setSurfaceId] = useState<string | null>(null)
  const [components, setComponents] = useState<A2UIComponent[]>(initialComponents)
  const [dataModel, setDataModel] = useState<Record<string, unknown>>(initialDataModel)
  const [error, setError] = useState<Error | null>(null)
  const [transport, setTransport] = useState<A2UITransport | null>(null)

  // Connect to agent
  useEffect(() => {
    const t = new A2UITransport(agentUrl)

    // Status change handler
    t.on('statusChange', (status) => {
      if (status === 'connected') {
        setState('connected')
      } else if (status === 'connecting') {
        setState('connecting')
      } else if (status === 'disconnected') {
        setState('disconnected')
      } else if (status === 'error') {
        setState('error')
      }
    })

    // Error handler
    t.on('error', (err: Error) => {
      setError(err)
      setState('error')
    })

    // createSurface handler
    t.on('createSurface', (message: A2UIMessage) => {
      if (message.type === 'createSurface') {
        setSurfaceId(message.surfaceId)
        setComponents(message.components)
        setDataModel(message.dataModel || {})
      }
    })

    // updateComponents handler
    t.on('updateComponents', (message: A2UIMessage) => {
      if (message.type === 'updateComponents') {
        // Apply component updates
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

    // updateDataModel handler - applies each JSON Pointer update to a
    // clone of the data model (not in place: JSONPointer.set/remove
    // mutate their target, and mutating React state directly would not
    // trigger a re-render).
    t.on('updateDataModel', (message: A2UIMessage) => {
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

    // deleteSurface handler
    t.on('deleteSurface', (message: A2UIMessage) => {
      if (message.type === 'deleteSurface') {
        setSurfaceId(null)
        setComponents([])
        setDataModel({})
      }
    })

    // Connect
    t.connect().catch((err) => {
      setError(err as Error)
      setState('error')
    })

    setTransport(t)

    // Cleanup
    return () => {
      t.disconnect()
    }
  }, [agentUrl])

  // Handle user actions
  const handleAction = useCallback(
    (action: string, context: Record<string, unknown>) => {
      // Call user's callback
      if (onAction) {
        onAction(action, context)
      }

      // Send to agent if connected
      if (transport && transport.isConnected && surfaceId) {
        try {
          transport.send({
            type: 'userAction',
            surfaceId,
            action,
            context,
            dataModel,
          })
        } catch (err) {
          console.error('Failed to send user action:', err)
          setError(err as Error)
        }
      }
    },
    [onAction, transport, dataModel, surfaceId]
  )

  // Local two-way binding: an interactive component (e.g. a textfield with
  // no `action` of its own) reports its new value here, and it's merged
  // into dataModel the same way an agent-pushed updateDataModel would be -
  // so the next userAction's dataModel snapshot reflects what's on screen.
  const handleDataChange = useCallback((path: string, value: unknown) => {
    setDataModel((prev) => {
      const next = structuredClone(prev)
      JSONPointer.set(next, path, value)
      return next
    })
  }, [])

  // Memoize error message
  const errorMessage = useMemo(() => {
    return error?.message || 'Connection failed'
  }, [error])

  // Flat id -> component lookup, as the A2UI protocol represents a surface
  // (component.children holds ids, not nested objects).
  const componentsById = useMemo(
    () => Object.fromEntries(components.map((c) => [c.id, c])),
    [components]
  )

  // Only render components that aren't referenced as someone else's child,
  // so a child isn't rendered once at the root and again inside its parent.
  const rootComponents = useMemo(() => {
    const childIds = new Set(components.flatMap((c) => c.children || []))
    return components.filter((c) => !childIds.has(c.id))
  }, [components])

  // Render states
  if (state === 'connecting') {
    return (
      <div className="a2ui-renderer" role="status" aria-live="polite">
        Connecting to agent...
      </div>
    )
  }

  if (state === 'error') {
    return (
      <div className="a2ui-renderer" role="alert" aria-live="assertive">
        Error: {errorMessage}
      </div>
    )
  }

  if (state === 'disconnected') {
    return (
      <div className="a2ui-renderer" role="status" aria-live="polite">
        Disconnected from agent
      </div>
    )
  }

  // Render components
  return (
    <div className="a2ui-renderer" role="main">
      {rootComponents.map((component) => (
        <ComponentMapper
          key={component.id}
          component={component}
          componentsById={componentsById}
          dataModel={dataModel}
          onAction={handleAction}
          onDataChange={handleDataChange}
        />
      ))}
    </div>
  )
}
