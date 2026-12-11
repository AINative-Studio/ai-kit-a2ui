/**
 * A2UIAgentProvider
 * Shares one useA2UIAgent connection across a subtree, so useComponentState,
 * useAgentAction and useA2UIConnection can all read from the same agent
 * without each opening its own WebSocket.
 */

import { createContext, useContext, type ReactNode } from 'react'
import { useA2UIAgent, type UseA2UIAgentOptions, type UseA2UIAgentResult } from './useA2UIAgent'

const A2UIAgentContext = createContext<UseA2UIAgentResult | null>(null)

export interface A2UIAgentProviderProps extends UseA2UIAgentOptions {
  agentUrl: string
  children: ReactNode
}

export function A2UIAgentProvider({ agentUrl, children, ...options }: A2UIAgentProviderProps) {
  const agent = useA2UIAgent(agentUrl, options)
  return <A2UIAgentContext.Provider value={agent}>{children}</A2UIAgentContext.Provider>
}

/** Reads the nearest A2UIAgentProvider's connection. Throws outside one. */
export function useA2UIAgentContext(): UseA2UIAgentResult {
  const agent = useContext(A2UIAgentContext)
  if (!agent) {
    throw new Error('This hook must be used within an <A2UIAgentProvider>')
  }
  return agent
}
