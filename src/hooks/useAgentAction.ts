/**
 * useAgentAction
 * Returns a callback that sends a userAction message with the given
 * action name for the shared agent's active surface.
 */

import { useCallback } from 'react'
import { useA2UIAgentContext } from './A2UIAgentProvider'

/**
 * Binds `action` to the shared agent connection. Calling the returned
 * function sends a userAction with that name and the given context.
 * Must be used within an `<A2UIAgentProvider>`.
 */
export function useAgentAction(action: string): (context?: Record<string, unknown>) => void {
  const { sendAction } = useA2UIAgentContext()
  return useCallback((context?: Record<string, unknown>) => sendAction(action, context), [
    sendAction,
    action,
  ])
}
