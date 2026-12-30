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

import { useCallback, useEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import type { A2UIComponent } from '@ainative/ai-kit-a2ui-core/types'
import { useA2UIAgent } from '../hooks/useA2UIAgent'
import { childIdsOf } from '../lib/component-type'
import { ComponentMapper } from './ComponentMapper'

export interface A2UIRendererProps {
  /** WebSocket URL for agent connection */
  agentUrl: string
  /** Callback for user actions */
  onAction?: (action: string, context: Record<string, unknown>) => void
  /** Callback when the connection fails */
  onError?: (error: Error) => void
  /** Components to show until the agent sends a surface, such as server-rendered ones */
  initialComponents?: A2UIComponent[]
  /** Data model to use until the agent sends a surface */
  initialDataModel?: Record<string, unknown>
  /** Adds the matching `light` or `dark` class */
  theme?: 'light' | 'dark'
  /** Extra class name for the outer element */
  className?: string
  /** Shown while connecting for the first time */
  loadingComponent?: ReactNode
  /** Shown when the connection fails before there is anything to display */
  errorComponent?: (error: Error) => ReactNode
}

export function A2UIRenderer({
  agentUrl,
  onAction,
  onError,
  initialComponents,
  initialDataModel,
  theme,
  className,
  loadingComponent,
  errorComponent,
}: A2UIRendererProps) {
  const { status, error, surfaceId, components, dataModel, sendAction, setDataValue } =
    useA2UIAgent(agentUrl, {
      ...(initialComponents && { initialComponents }),
      ...(initialDataModel && { initialDataModel }),
    })

  const onErrorRef = useRef(onError)
  useEffect(() => {
    onErrorRef.current = onError
  })
  useEffect(() => {
    if (error) onErrorRef.current?.(error)
  }, [error])

  const handleAction = useCallback(
    (action: string, context: Record<string, unknown>) => {
      onAction?.(action, context)
      sendAction(action, context)
    },
    [onAction, sendAction]
  )

  // Flat id -> component lookup, as the A2UI protocol represents a surface
  // (component.children holds ids, not nested objects).
  const componentsById = useMemo(
    () => Object.fromEntries(components.map((c) => [c.id, c])),
    [components]
  )

  // Only render components that aren't referenced as someone else's child,
  // so a child isn't rendered once at the root and again inside its parent.
  const rootComponents = useMemo(() => {
    const childIds = new Set(components.flatMap(childIdsOf))
    return Object.values(componentsById).filter((c) => !childIds.has(c.id))
  }, [components, componentsById])

  const classes = ['a2ui-renderer', theme, className].filter(Boolean).join(' ')
  const connecting = status === 'connecting'
  // Once connected there is a surface or there is not. Before that, keep
  // whatever is already on screen and say what is happening above it.
  const hasContent = surfaceId !== null || components.length > 0

  if (!hasContent && status !== 'connected') {
    // `error` outlives the failed attempt, so retrying does not flicker
    if (error) {
      return (
        <div className={classes} role="alert">
          {errorComponent ? errorComponent(error) : `Error: ${error.message}. Trying again.`}
        </div>
      )
    }
    return (
      <div className={classes} role="status">
        {connecting && loadingComponent
          ? loadingComponent
          : connecting
            ? 'Connecting to agent...'
            : 'Disconnected from agent. Reconnecting...'}
      </div>
    )
  }

  const lost = status === 'disconnected' || status === 'error' || (connecting && error !== null)

  return (
    <div className={classes} role="main">
      {lost && (
        <div className="a2ui-connection text-sm" role="status">
          Disconnected from agent. Reconnecting...
        </div>
      )}
      {rootComponents.map((component) => (
        <ComponentMapper
          key={component.id}
          component={component}
          componentsById={componentsById}
          dataModel={dataModel}
          onAction={handleAction}
          onDataChange={setDataValue}
        />
      ))}
    </div>
  )
}
