/**
 * useA2UIConnection
 * Exposes the shared agent connection's status and last error, for
 * components that only need to show a connection indicator.
 */

import type { TransportStatus } from '@ainative/ai-kit-a2ui-core/transport'
import { useA2UIAgentContext } from './A2UIAgentProvider'

export interface UseA2UIConnectionResult {
  status: TransportStatus
  error: Error | null
}

/** Reads the shared agent's connection status. Must be used within an `<A2UIAgentProvider>`. */
export function useA2UIConnection(): UseA2UIConnectionResult {
  const { status, error } = useA2UIAgentContext()
  return { status, error }
}
