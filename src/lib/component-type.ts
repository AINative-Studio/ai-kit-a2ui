/**
 * Component type names
 *
 * `@ainative/ai-kit-a2ui-core` defines the standard names in camelCase.
 * Earlier releases of this renderer only recognised these lowercase
 * spellings, so they are kept as aliases for existing agents.
 */
const TYPE_ALIASES: ReadonlyMap<string, string> = new Map([
  ['textfield', 'textField'],
  ['checkbox', 'checkBox'],
  ['choicepicker', 'choicePicker'],
])

/** Returns the standard name for a component type. */
export function normalizeComponentType(type: string): string {
  return TYPE_ALIASES.get(type) ?? type
}

const warnedTypes = new Set<string>()

/** Logs an unsupported type once, outside production. */
export function warnUnsupportedType(type: string): void {
  if (typeof process !== 'undefined' && process.env['NODE_ENV'] === 'production') return
  if (warnedTypes.has(type)) return

  warnedTypes.add(type)
  console.warn(`[a2ui] Unsupported component type "${type}". Its children are still rendered.`)
}

/** The ids of a component's children. Anything malformed counts as none. */
export function childIdsOf(component: { children?: unknown }): string[] {
  const { children } = component
  return Array.isArray(children) ? children.filter((id) => typeof id === 'string') : []
}
