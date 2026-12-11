/**
 * useComponentState
 * Reactive access to one JSON Pointer path in the shared agent's data
 * model - re-renders when an updateDataModel message changes that path.
 */

import { useMemo } from 'react'
import { JSONPointer } from '@ainative/ai-kit-a2ui-core/json-pointer'
import { useA2UIAgentContext } from './A2UIAgentProvider'

/**
 * Returns `[value, path]` for the given JSON Pointer path into the current
 * data model. `value` is `undefined` if the path doesn't resolve.
 * Must be used within an `<A2UIAgentProvider>`.
 */
export function useComponentState(path: string): [unknown, string] {
  const { dataModel } = useA2UIAgentContext()
  const value = useMemo(() => JSONPointer.resolve(dataModel, path), [dataModel, path])
  return [value, path]
}
