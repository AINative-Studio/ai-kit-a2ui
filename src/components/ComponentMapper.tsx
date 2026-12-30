/**
 * ComponentMapper
 * Maps A2UI component types to React components
 */

import { memo, useEffect, useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import type { A2UIComponent } from '@ainative/ai-kit-a2ui-core/types'
import { JSONPointer } from '@ainative/ai-kit-a2ui-core/json-pointer'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Checkbox } from './ui/checkbox'
import { Slider } from './ui/slider'
import { Tabs, TabsList, TabsTrigger, TabsContent } from './ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog'
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover'
import { Calendar } from './ui/calendar'
import { Button, buttonVariants } from './ui/button'
import { format, isValid, parseISO } from 'date-fns'
import { Avatar, AvatarImage, AvatarFallback } from './ui/avatar'
import { AspectRatio } from './ui/aspect-ratio'
import { A2UIChart } from './A2UIChart'
import { A2UITable } from './A2UITable'
import { resolveIcon } from '../lib/icon-map'
import { childIdsOf, normalizeComponentType, warnUnsupportedType } from '../lib/component-type'
import { formatValue, toEntries, toRows } from '../lib/data'
import { toNumber } from '../lib/chart-scale'
import { ComponentErrorBoundary } from './ComponentErrorBoundary'

/** Flex values for the `align` and `justify` properties of row and column */
const FLEX_VALUES: Record<string, string> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  stretch: 'stretch',
  between: 'space-between',
  around: 'space-around',
}

const HEADING_TAGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const

const BUTTON_VARIANTS = {
  primary: 'default',
  secondary: 'secondary',
  outline: 'outline',
  ghost: 'ghost',
} as const

const BUTTON_SIZES = { sm: 'sm', md: 'default', lg: 'lg' } as const

/** Looks up an own key, so a value such as "constructor" finds nothing */
function lookup<T extends object>(options: T, key: unknown): T[keyof T] | undefined {
  return typeof key === 'string' && Object.prototype.hasOwnProperty.call(options, key)
    ? options[key as keyof T]
    : undefined
}

/** Treats the text "false" as false, since agents often send booleans as text */
const toBoolean = (value: unknown): boolean => value !== 'false' && Boolean(value)

/** A valid date, or undefined */
function toDate(value: unknown): Date | undefined {
  const date = typeof value === 'string' && value ? parseISO(value) : undefined
  return date && isValid(date) ? date : undefined
}

/** The usual media player settings. `controls` is on unless turned off. */
const mediaProps = (properties: Record<string, unknown> | undefined) => ({
  controls: properties?.['controls'] !== false,
  autoPlay: toBoolean(properties?.['autoplay']),
  loop: toBoolean(properties?.['loop']),
})

export interface ComponentMapperProps {
  /** The A2UI component to render */
  component: A2UIComponent
  /**
   * All components in the current surface, keyed by id. A2UI's protocol
   * represents the component tree as a flat list with id-based references
   * (`component.children: string[]`), not nested objects — this lookup is
   * how a component resolves its children's real definitions.
   */
  componentsById: Record<string, A2UIComponent>
  /** The current data model for data binding */
  dataModel: Record<string, unknown>
  /** Callback when user performs an action */
  onAction: (action: string, context: Record<string, unknown>) => void
  /**
   * Called when an interactive component's bound value changes locally
   * (e.g. typing into a textfield), with the JSON Pointer path it's bound
   * to and the new value. Lets a parent keep its data model in sync with
   * user input even for fields that don't declare an `action` of their
   * own - optional since not every caller needs two-way binding.
   */
  onDataChange?: (path: string, value: unknown) => void
  /** Ids of the components this one is nested in. Set by the mapper, to stop loops. */
  ancestorIds?: readonly string[]
}

const NO_ANCESTORS: readonly string[] = []

/**
 * Maps A2UI components to their React implementations
 *
 * Supports data binding via JSON Pointers and recursive rendering of children.
 *
 * @example
 * ```tsx
 * const components = {
 *   'root-1': { id: 'root-1', type: 'text', properties: { value: '/user/name' } },
 * }
 * <ComponentMapper
 *   component={components['root-1']}
 *   componentsById={components}
 *   dataModel={{ user: { name: 'John' } }}
 *   onAction={(action, ctx) => console.log(action)}
 * />
 * ```
 */
export const ComponentMapper = memo(function ComponentMapper(props: ComponentMapperProps) {
  const { component, componentsById, dataModel } = props
  const type = normalizeComponentType(component.type)

  return (
    <ComponentErrorBoundary resetKeys={[component, componentsById, dataModel]}>
      {/* Each type has its own hooks, so a changed type needs a fresh instance */}
      <MappedComponent key={type} {...props} />
    </ComponentErrorBoundary>
  )
})

function MappedComponent({
  component,
  componentsById,
  dataModel,
  onAction,
  onDataChange,
  ancestorIds = NO_ANCESTORS,
}: ComponentMapperProps) {
  const type = normalizeComponentType(component.type)

  /**
   * Resolves a value from the data model using JSON Pointer
   * Falls back to literal value if pointer doesn't exist
   */
  const resolveValue = (value: unknown): unknown => {
    if (typeof value !== 'string') return value

    // Check if it's a JSON Pointer (starts with /). A lone slash is just text.
    if (value.startsWith('/') && value !== '/') {
      const resolved = JSONPointer.resolve(dataModel, value)
      // If resolution fails, return the literal value
      return resolved !== undefined ? resolved : value
    }

    return value
  }

  /**
   * Resolves a value that drives state, such as a field's contents. Unlike
   * resolveValue, a path with no data yet gives undefined and not the path
   * itself, which would otherwise fill in a field or tick a checkbox.
   */
  const resolveBound = (value: unknown): unknown =>
    typeof value === 'string' && value.startsWith('/')
      ? JSONPointer.resolve(dataModel, value)
      : value

  /** Resolves text for display. Keeps zero and false. */
  const text = (value: unknown): string => formatValue(resolveValue(value))

  /** Resolves an optional text property, leaving it undefined when unset */
  const optionalText = (value: unknown): string | undefined => {
    const resolved = resolveValue(value)
    return resolved === undefined || resolved === null ? undefined : String(resolved)
  }

  /**
   * Reports a local value change back to onDataChange, but only when the
   * raw property is actually a JSON Pointer path (not a literal default) -
   * writing a literal's "path" back would corrupt the data model.
   */
  const reportDataChange = (rawProperty: unknown, newValue: unknown): void => {
    if (onDataChange && typeof rawProperty === 'string' && rawProperty.startsWith('/')) {
      onDataChange(rawProperty, newValue)
    }
  }

  /**
   * Resolves this component's children ids to their real component
   * definitions. Unknown ids (not present in componentsById) are skipped
   * rather than crashing the render.
   */
  const resolveChildren = (): A2UIComponent[] => {
    return childIdsOf(component)
      .filter((childId) => childId !== component.id && !ancestorIds.includes(childId))
      .map((childId) => componentsById[childId])
      .filter((child): child is A2UIComponent => child !== undefined)
  }

  const childAncestorIds = useMemo(
    () => [...ancestorIds, component.id],
    [ancestorIds, component.id]
  )

  const renderComponent = (child: A2UIComponent) => (
    <ComponentMapper
      key={child.id}
      component={child}
      componentsById={componentsById}
      dataModel={dataModel}
      onAction={onAction}
      {...(onDataChange && { onDataChange })}
      ancestorIds={childAncestorIds}
    />
  )

  /**
   * Renders children recursively
   */
  const renderChildren = () => resolveChildren().map(renderComponent)

  // Text component
  if (type === 'text') {
    const { fontSize, fontWeight, color, align } = component.properties ?? {}
    const weight = fontWeight === 'light' ? 300 : fontWeight
    const style = { fontSize, fontWeight: weight, color, textAlign: align } as CSSProperties

    return <div style={style}>{text(component.properties?.['value'])}</div>
  }

  // Heading component
  if (type === 'heading') {
    const level = Math.round(Number(component.properties?.['level'])) || 1
    const Tag = HEADING_TAGS[Math.min(Math.max(level, 1), 6) - 1] ?? 'h1'

    return <Tag>{text(component.properties?.['value'])}</Tag>
  }

  // Button component
  if (type === 'button') {
    const { action, variant, size } = component.properties ?? {}
    const loading = toBoolean(resolveBound(component.properties?.['loading']))
    const disabled = loading || toBoolean(resolveBound(component.properties?.['disabled']))

    return (
      <button
        type="button"
        disabled={disabled}
        aria-busy={loading || undefined}
        className={
          variant || size
            ? buttonVariants({
                variant: lookup(BUTTON_VARIANTS, variant),
                size: lookup(BUTTON_SIZES, size),
              })
            : undefined
        }
        onClick={() => onAction(String(action || 'click'), { componentId: component.id })}
      >
        {text(component.properties?.['label']) || 'Button'}
      </button>
    )
  }

  // Container component
  if (type === 'container') {
    return <div className="a2ui-container">{renderChildren()}</div>
  }

  // Card component
  if (type === 'card') {
    const title = resolveValue(component.properties?.['title'])
    const subtitle = resolveValue(component.properties?.['subtitle'])
    const shadow = component.properties?.['shadow'] !== false
    const style = {
      padding: component.properties?.['padding'] ?? 16,
      backgroundColor: component.properties?.['backgroundColor'],
      borderRadius: component.properties?.['borderRadius'],
    } as CSSProperties

    return (
      <div
        className={`a2ui-card rounded-lg border bg-card text-card-foreground${shadow ? ' shadow-sm' : ''}`}
        style={style}
      >
        {title ? <div className="font-semibold">{String(title)}</div> : null}
        {subtitle ? <div className="text-sm text-muted-foreground">{String(subtitle)}</div> : null}
        {renderChildren()}
      </div>
    )
  }

  // Row and Column components
  if (type === 'row' || type === 'column') {
    // Inline styles, so layout holds even where Tailwind does not scan this package
    const style = {
      display: 'flex',
      flexDirection: type,
      gap: component.properties?.['gap'] ?? 8,
      alignItems: FLEX_VALUES[String(component.properties?.['align'])],
      justifyContent: FLEX_VALUES[String(component.properties?.['justify'])],
    } as CSSProperties

    return (
      <div className={`a2ui-${type}`} style={style}>
        {renderChildren()}
      </div>
    )
  }

  // Divider component
  if (type === 'divider') {
    const { orientation, thickness, color } = component.properties ?? {}
    const vertical = orientation === 'vertical'
    const line = { borderColor: color } as CSSProperties
    const style: CSSProperties = vertical
      ? { ...line, alignSelf: 'stretch', height: 'auto', margin: 0, borderWidth: 0 }
      : line
    if (vertical || thickness !== undefined) {
      const width = (thickness ?? 1) as string | number
      if (vertical) Object.assign(style, { borderLeftWidth: width, borderLeftStyle: 'solid' })
      else Object.assign(style, { borderWidth: 0, borderTopWidth: width, borderTopStyle: 'solid' })
    }

    return (
      <hr role="separator" aria-orientation={vertical ? 'vertical' : undefined} style={style} />
    )
  }

  // CheckBox component
  if (type === 'checkBox') {
    const label = String(resolveValue(component.properties?.['label']) || '')
    const binding = component.properties?.['dataBinding'] ?? component.properties?.['checked']
    const initialChecked = toBoolean(resolveBound(binding))
    const disabled = Boolean(component.properties?.['disabled'])
    const required = Boolean(component.properties?.['required'])
    const action = component.properties?.['action']

    const [checked, setChecked] = useState(initialChecked)

    // Re-sync when the bound value changes from outside (e.g. an
    // updateDataModel message), not just from local interaction.
    useEffect(() => {
      setChecked(initialChecked)
    }, [initialChecked])

    const handleCheckedChange = (newChecked: boolean) => {
      setChecked(newChecked)
      reportDataChange(binding, newChecked)

      if (action) {
        onAction(String(action), {
          componentId: component.id,
          checked: newChecked,
        })
      }
    }

    return (
      <div className="a2ui-checkbox flex items-center space-x-2">
        <Checkbox
          id={component.id}
          checked={checked}
          onCheckedChange={handleCheckedChange}
          disabled={disabled}
          required={required}
        />
        <Label htmlFor={component.id}>{label}</Label>
      </div>
    )
  }

  // ChoicePicker component (Select dropdown)
  if (type === 'choicePicker') {
    const label = String(resolveValue(component.properties?.['label']) || '')
    const placeholder = String(component.properties?.['placeholder'] || 'Select...')
    const binding = component.properties?.['dataBinding'] ?? component.properties?.['value']
    const initialValue = formatValue(resolveBound(binding))
    const disabled = Boolean(component.properties?.['disabled'])
    const required = Boolean(component.properties?.['required'])
    const action = component.properties?.['action']

    const options = toEntries(resolveBound(component.properties?.['options']))
      .map((option) => ({
        value: formatValue(option['value']),
        label: formatValue(option['label'] ?? option['value']),
      }))
      // An empty value means "nothing chosen" to the select, so it cannot be an option
      .filter((option) => option.value !== '')

    const [value, setValue] = useState(initialValue)

    useEffect(() => {
      setValue(initialValue)
    }, [initialValue])

    const handleValueChange = (newValue: string) => {
      setValue(newValue)
      reportDataChange(binding, newValue)

      if (action) {
        onAction(String(action), {
          componentId: component.id,
          value: newValue,
        })
      }
    }

    return (
      <div className="a2ui-choicepicker space-y-2">
        <Label htmlFor={component.id}>{label}</Label>
        <Select
          value={value}
          onValueChange={handleValueChange}
          disabled={disabled}
          required={required}
        >
          <SelectTrigger id={component.id}>
            <SelectValue placeholder={placeholder} />
          </SelectTrigger>
          <SelectContent>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    )
  }

  // List component
  if (type === 'list') {
    const items = toEntries(resolveBound(component.properties?.['items'])).map((item, index) => ({
      id: item['id'] ?? index,
      label: formatValue(item['label'] ?? item['value']),
      description: formatValue(item['description']),
    }))

    const clickable = component.properties?.['clickable'] !== false
    const ordered = Boolean(component.properties?.['ordered'])
    const dividers = Boolean(component.properties?.['dividers'])
    const action = component.properties?.['action']

    const handleItemClick = (itemId: unknown) => {
      if (action && clickable) {
        onAction(String(action), {
          componentId: component.id,
          itemId,
        })
      }
    }

    if (items.length === 0) {
      return <div className="a2ui-list">{text(component.properties?.['emptyMessage'])}</div>
    }

    const ListTag = ordered ? 'ol' : 'ul'

    return (
      <ListTag className="a2ui-list space-y-1">
        {items.map((item, index) => (
          <li key={index}>
            {clickable ? (
              <button
                className="w-full text-left p-2 hover:bg-accent rounded-md"
                onClick={() => handleItemClick(item.id)}
              >
                <div className="font-medium">{item.label}</div>
                {item.description && (
                  <div className="text-sm text-muted-foreground">{item.description}</div>
                )}
              </button>
            ) : (
              <div className="p-2">
                <div className="font-medium">{item.label}</div>
                {item.description && (
                  <div className="text-sm text-muted-foreground">{item.description}</div>
                )}
              </div>
            )}
            {dividers && index < items.length - 1 && <hr role="separator" className="my-1" />}
          </li>
        ))}
      </ListTag>
    )
  }

  // Table component
  if (type === 'table') {
    const { caption, columns, rowKey, emptyText, rowAction } = component.properties ?? {}

    return (
      <A2UITable
        id={component.id}
        columns={resolveBound(columns)}
        rows={resolveBound(component.properties?.['rows'])}
        caption={optionalText(caption)}
        rowKey={optionalText(rowKey)}
        emptyText={optionalText(emptyText)}
        onRowAction={rowAction ? (context) => onAction(String(rowAction), context) : undefined}
      />
    )
  }

  // Chart component
  if (type === 'chart') {
    const { kind, series, title, goal, emptyText } = component.properties ?? {}

    return (
      <A2UIChart
        kind={optionalText(kind)}
        data={resolveBound(component.properties?.['data'])}
        series={resolveBound(series)}
        x={optionalText(component.properties?.['x'])}
        title={optionalText(title)}
        goal={resolveBound(goal)}
        emptyText={optionalText(emptyText)}
      />
    )
  }

  // Tabs component
  if (type === 'tabs') {
    const defaultValue = formatValue(
      resolveBound(component.properties?.['defaultValue'] ?? component.properties?.['activeTab'])
    )
    const action = component.properties?.['action']
    // Core names a tab by `id`. This renderer has always accepted `value`.
    const tabs = toRows(resolveBound(component.properties?.['tabs'])).map((tab, index) => ({
      value: formatValue(tab['value'] ?? tab['id'] ?? index),
      label: formatValue(tab['label']),
      content: formatValue(tab['content']),
    }))

    const handleValueChange = (newValue: string) => {
      if (action) {
        onAction(String(action), {
          componentId: component.id,
          value: newValue,
        })
      }
    }

    // Simple mode: tabs defined in properties
    if (tabs.length > 0) {
      return (
        <Tabs
          defaultValue={defaultValue || tabs[0]?.value || ''}
          onValueChange={handleValueChange}
          className="a2ui-tabs"
        >
          <TabsList>
            {tabs.map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value}>
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
          {tabs.map((tab) => (
            <TabsContent key={tab.value} value={tab.value}>
              {tab.content}
            </TabsContent>
          ))}
        </Tabs>
      )
    }

    // Children mode: tabs defined as child components
    if (childIdsOf(component).length > 0) {
      const tabChildren = resolveChildren()
      const triggers = tabChildren.filter((c) => c.type === 'tab-trigger')
      const contents = tabChildren.filter((c) => c.type === 'tab-content')

      return (
        <Tabs defaultValue={defaultValue} onValueChange={handleValueChange} className="a2ui-tabs">
          <TabsList>
            {triggers.map((trigger) => (
              <TabsTrigger key={trigger.id} value={String(trigger.properties?.['value'] || '')}>
                {String(trigger.properties?.['label'] || '')}
              </TabsTrigger>
            ))}
          </TabsList>
          {contents.map((content) => {
            const contentChildren = childIdsOf(content)
              .filter((id) => !childAncestorIds.includes(id))
              .map((id) => componentsById[id])
              .filter((c): c is A2UIComponent => c !== undefined)

            return (
              <TabsContent key={content.id} value={String(content.properties?.['value'] || '')}>
                {contentChildren.map(renderComponent)}
              </TabsContent>
            )
          })}
        </Tabs>
      )
    }

    return <div className="a2ui-tabs">[Empty tabs]</div>
  }

  // Slider component
  if (type === 'slider') {
    const label = String(resolveValue(component.properties?.['label']) || '')
    const binding = component.properties?.['dataBinding'] ?? component.properties?.['value']
    const min = toNumber(resolveBound(component.properties?.['min'])) ?? 0
    const max = toNumber(resolveBound(component.properties?.['max'])) ?? 100
    const step = toNumber(component.properties?.['step']) || 1
    const initialValue = toNumber(resolveBound(binding)) ?? min
    const disabled = Boolean(component.properties?.['disabled'])
    const showValue = Boolean(component.properties?.['showValue'])
    const action = component.properties?.['action']

    const [value, setValue] = useState([initialValue])

    useEffect(() => {
      setValue([initialValue])
    }, [initialValue])

    const handleValueChange = (newValue: number[]) => {
      setValue(newValue)
      reportDataChange(binding, newValue[0])

      if (action) {
        onAction(String(action), {
          componentId: component.id,
          value: newValue[0],
        })
      }
    }

    return (
      <div className="a2ui-slider space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium leading-none">{label}</span>
          {showValue && <span className="text-sm text-muted-foreground">{value[0]}</span>}
        </div>
        <Slider
          id={component.id}
          aria-label={label}
          value={value}
          onValueChange={handleValueChange}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
        />
      </div>
    )
  }

  // TextField component (Input + Label)
  if (type === 'textField') {
    const label = String(resolveValue(component.properties?.['label']) || '')
    const binding = component.properties?.['dataBinding'] ?? component.properties?.['value']
    const initialValue = formatValue(resolveBound(binding))
    const placeholder = String(component.properties?.['placeholder'] || '')
    const inputType = String(
      component.properties?.['inputType'] || component.properties?.['type'] || 'text'
    )
    const error = formatValue(resolveBound(component.properties?.['error']))
    const errorId = `${component.id}-error`
    const disabled = Boolean(component.properties?.['disabled'])
    const required = Boolean(component.properties?.['required'])
    const action = component.properties?.['action']

    const [value, setValue] = useState(initialValue)

    useEffect(() => {
      setValue(initialValue)
    }, [initialValue])

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const newValue = e.target.value
      setValue(newValue)
      reportDataChange(binding, newValue)

      if (action) {
        onAction(String(action), {
          componentId: component.id,
          value: newValue,
        })
      }
    }

    const handleBlur = () => {
      if (action) {
        onAction(String(action), {
          componentId: component.id,
          value,
        })
      }
    }

    return (
      <div className="a2ui-textfield">
        <Label htmlFor={component.id}>{label}</Label>
        <Input
          id={component.id}
          type={inputType}
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          onChange={handleChange}
          onBlur={handleBlur}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
        />
        {error && (
          <p id={errorId} className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    )
  }

  // Modal component (Dialog)
  if (type === 'modal') {
    const initialOpen = toBoolean(resolveBound(component.properties?.['open']))
    const action = component.properties?.['action']

    const [open, setOpen] = useState(initialOpen)

    useEffect(() => {
      setOpen(initialOpen)
    }, [initialOpen])

    const handleOpenChange = (newOpen: boolean) => {
      setOpen(newOpen)
      reportDataChange(component.properties?.['open'], newOpen)

      const onClose = component.properties?.['onClose']
      if (onClose && !newOpen) {
        onAction(String(onClose), { componentId: component.id })
      }

      if (action) {
        onAction(String(action), {
          componentId: component.id,
          open: newOpen,
        })
      }
    }

    const children = resolveChildren()
    // Without a title of its own, the first text child is used as one
    const ownTitle = optionalText(component.properties?.['title'])
    const titleChild =
      ownTitle === undefined ? children.find((child) => child.type === 'text') : undefined
    const title = ownTitle ?? (titleChild && text(titleChild.properties?.['value']))
    const bodyChildren = children.filter((child) => child !== titleChild)

    return (
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent>
          <DialogHeader>
            {title ? (
              <DialogTitle>{title}</DialogTitle>
            ) : (
              <DialogTitle className="sr-only">Dialog</DialogTitle>
            )}
          </DialogHeader>
          {bodyChildren.map(renderComponent)}
        </DialogContent>
      </Dialog>
    )
  }

  // DateTimeInput component (Popover + Calendar)
  if (type === 'dateTimeInput') {
    const label = String(resolveValue(component.properties?.['label']) || '')
    const placeholder = String(component.properties?.['placeholder'] || 'Pick a date')
    const binding = component.properties?.['dataBinding'] ?? component.properties?.['value']
    const initialValueRaw = resolveBound(binding)
    const initialValue = toDate(initialValueRaw)
    const min = toDate(resolveBound(component.properties?.['min']))
    const max = toDate(resolveBound(component.properties?.['max']))
    const disabled = Boolean(component.properties?.['disabled'])
    const action = component.properties?.['action']

    const [date, setDate] = useState<Date | undefined>(initialValue)
    const [popoverOpen, setPopoverOpen] = useState(false)

    // Keyed on the raw string (not initialValue, a new Date instance every
    // render) so this only re-syncs when the bound value actually changes.
    useEffect(() => {
      setDate(initialValue)
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [initialValueRaw])

    const handleSelect = (newDate: Date | undefined) => {
      setDate(newDate)
      setPopoverOpen(false)

      if (newDate) {
        reportDataChange(binding, newDate.toISOString())
      }

      if (action && newDate) {
        onAction(String(action), {
          componentId: component.id,
          value: newDate.toISOString(),
        })
      }
    }

    return (
      <div className="a2ui-datetimeinput">
        {label && <Label htmlFor={component.id}>{label}</Label>}
        <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
          <PopoverTrigger asChild>
            <Button id={component.id} variant="outline" disabled={disabled} aria-label={label}>
              {date ? format(date, 'MMMM do, yyyy') : placeholder}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0">
            <Calendar
              mode="single"
              selected={date}
              defaultMonth={date}
              onSelect={handleSelect}
              disabled={[...(min ? [{ before: min }] : []), ...(max ? [{ after: max }] : [])]}
              initialFocus
            />
          </PopoverContent>
        </Popover>
      </div>
    )
  }

  // Image component
  if (type === 'image') {
    const src = String(resolveValue(component.properties?.['src']) || '')
    const alt = String(resolveValue(component.properties?.['alt']) || '')
    const circular = Boolean(component.properties?.['circular'])

    if (circular) {
      return (
        <Avatar>
          <AvatarImage src={src} alt={alt} />
          <AvatarFallback>{alt.slice(0, 2).toUpperCase()}</AvatarFallback>
        </Avatar>
      )
    }

    const { width, height, objectFit } = component.properties ?? {}
    const style = { width, height, objectFit } as CSSProperties
    return <img src={src || undefined} alt={alt} className="a2ui-image" style={style} />
  }

  // Video component
  if (type === 'video') {
    const src = String(resolveValue(component.properties?.['src']) || '')
    const poster = component.properties?.['poster']
      ? String(resolveValue(component.properties['poster']))
      : undefined
    const ratio = toNumber(component.properties?.['aspectRatio']) || 16 / 9

    return (
      <AspectRatio ratio={ratio} className="a2ui-video">
        <video
          src={src || undefined}
          poster={poster}
          {...mediaProps(component.properties)}
          muted={toBoolean(component.properties?.['muted'])}
          className="h-full w-full rounded-md"
        />
      </AspectRatio>
    )
  }

  // AudioPlayer component
  if (type === 'audioPlayer') {
    const src = String(resolveValue(component.properties?.['src']) || '')
    const title = component.properties?.['title']
      ? String(resolveValue(component.properties['title']))
      : undefined

    return (
      <div className="a2ui-audioplayer space-y-1">
        {title && <p className="text-sm font-medium">{title}</p>}
        <audio src={src || undefined} {...mediaProps(component.properties)} className="w-full" />
      </div>
    )
  }

  // Icon component
  if (type === 'icon') {
    const name = String(component.properties?.['name'] || '')
    const action = component.properties?.['action']
    const IconComp = resolveIcon(name)
    const { size, color } = component.properties ?? {}
    const style = { width: size, height: size, color } as CSSProperties

    if (action) {
      return (
        <button
          type="button"
          className="a2ui-icon inline-flex items-center justify-center"
          onClick={() => onAction(String(action), { componentId: component.id })}
          aria-label={name}
        >
          <IconComp style={style} />
        </button>
      )
    }

    return (
      <span className="a2ui-icon inline-flex items-center justify-center" aria-hidden="true">
        <IconComp style={style} />
      </span>
    )
  }

  // Fallback for unsupported components
  warnUnsupportedType(component.type)
  return (
    <div data-component-type={component.type}>
      <span>[{component.type}]</span>
      {renderChildren()}
    </div>
  )
}
