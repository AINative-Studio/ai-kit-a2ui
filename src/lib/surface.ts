/** Applying agent messages to a surface. Agent data is checked, never trusted to be well formed. */

import type {
  A2UIComponent,
  UpdateComponentsMessage,
  UpdateDataModelMessage,
} from '@ainative/ai-kit-a2ui-core/types'
import { JSONPointer } from '@ainative/ai-kit-a2ui-core/json-pointer'

export type DataModel = Record<string, unknown>

const isComponent = (value: unknown): value is A2UIComponent =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as A2UIComponent).id === 'string' &&
  typeof (value as A2UIComponent).type === 'string'

/** Keeps the entries that have an id and a type */
export function toComponents(value: unknown): A2UIComponent[] {
  return Array.isArray(value) ? value.filter(isComponent) : []
}

export function toDataModel(value: unknown): DataModel {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as DataModel)
    : {}
}

export function applyComponentUpdates(
  components: A2UIComponent[],
  updates: UpdateComponentsMessage['updates']
): A2UIComponent[] {
  const next = [...components]
  for (const update of Array.isArray(updates) ? updates : []) {
    const index = next.findIndex((component) => component.id === update.id)

    if (update.operation === 'remove') {
      if (index >= 0) next.splice(index, 1)
    } else if (isComponent(update.component)) {
      if (index >= 0) next[index] = update.component
      else if (update.operation === 'add') next.push(update.component)
    }
  }
  return next
}

/**
 * Applies updates to a copy of the data model. An update with an invalid
 * path is skipped with a warning, so it cannot stop the ones after it.
 */
export function applyDataUpdates(
  dataModel: DataModel,
  updates: UpdateDataModelMessage['updates']
): DataModel {
  const next = structuredClone(dataModel)
  for (const update of Array.isArray(updates) ? updates : []) {
    try {
      if (update.operation === 'remove') JSONPointer.remove(next, update.path)
      else JSONPointer.set(next, update.path, update.value)
    } catch (error) {
      console.warn(`[a2ui] Skipped a data update at "${update?.path}":`, error)
    }
  }
  return next
}
