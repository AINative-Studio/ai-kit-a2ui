/**
 * Component name tests
 * Every standard name must reach a real component, never the fallback.
 */

import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ComponentMapper } from '../../src/components/ComponentMapper'
import type { A2UIComponent } from '@ainative/ai-kit-a2ui-core/types'

const renderComponent = (component: A2UIComponent, others: A2UIComponent[] = []) =>
  render(
    <ComponentMapper
      component={component}
      componentsById={Object.fromEntries([component, ...others].map((c) => [c.id, c]))}
      dataModel={{}}
      onAction={vi.fn()}
    />
  )

const child: A2UIComponent = { id: 'child', type: 'text', properties: { value: 'Child text' } }

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Standard component names', () => {
  // The names core declares and the README documents.
  const standard: Array<[string, Record<string, unknown>]> = [
    ['card', { title: 'Card' }],
    ['row', {}],
    ['column', {}],
    ['container', {}],
    ['text', { value: 'Text' }],
    ['heading', { value: 'Heading' }],
    ['button', { label: 'Button' }],
    ['divider', {}],
    ['textField', { label: 'Field' }],
    ['checkBox', { label: 'Check' }],
    ['choicePicker', { label: 'Pick', options: [] }],
    ['dateTimeInput', { label: 'Date' }],
    ['slider', { label: 'Slide' }],
    ['list', { items: [] }],
    ['tabs', { tabs: [{ value: 'a', label: 'A' }] }],
    ['modal', { open: true }],
    ['image', { src: 'a.png' }],
    ['video', { src: 'a.mp4' }],
    ['audioPlayer', { src: 'a.mp3' }],
    ['icon', { name: 'check' }],
    ['table', { columns: [], rows: [] }],
    ['chart', { data: [], series: [] }],
  ]

  it.each(standard)('renders %s without the fallback', (type, properties) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { baseElement } = renderComponent({ id: 'c', type, properties })

    expect(baseElement.querySelector('[data-component-type]')).toBeNull()
    expect(baseElement.textContent).not.toContain(`[${type}]`)
    expect(warn).not.toHaveBeenCalledWith(expect.stringContaining('Unsupported component type'))
  })

  it.each([
    ['textField', 'textfield', 'textbox'],
    ['checkBox', 'checkbox', 'checkbox'],
    ['choicePicker', 'choicepicker', 'combobox'],
  ])('renders %s and its older name %s the same way', (name, alias, role) => {
    for (const type of [name, alias]) {
      const { unmount } = renderComponent({
        id: 'c',
        type,
        properties: { label: 'Label', options: [] },
      })
      expect(screen.getByRole(role, { name: 'Label' })).toBeInTheDocument()
      unmount()
    }
  })
})

describe('README', () => {
  it('only documents component names that render', () => {
    const readme = readFileSync('README.md', 'utf8')
    const catalog = readme.slice(readme.indexOf('## 🧩 Component Catalog'))
    const types = new Set([...catalog.matchAll(/\btype: '(\w+)'/g)].map((match) => match[1]!))
    expect(types.size).toBeGreaterThanOrEqual(20)

    for (const type of types) {
      const { baseElement, unmount } = renderComponent({ id: 'c', type, properties: {} })
      expect(baseElement.querySelector('[data-component-type]'), type).toBeNull()
      unmount()
    }
  })
})

describe('Layout components', () => {
  it('renders a card with its title, subtitle and children', () => {
    renderComponent(
      {
        id: 'c',
        type: 'card',
        properties: { title: 'Pipeline', subtitle: 'This week' },
        children: ['child'],
      },
      [child]
    )
    expect(screen.getByText('Pipeline')).toBeInTheDocument()
    expect(screen.getByText('This week')).toBeInTheDocument()
    expect(screen.getByText('Child text')).toBeInTheDocument()
  })

  it('resolves a card title from the data model', () => {
    render(
      <ComponentMapper
        component={{ id: 'c', type: 'card', properties: { title: '/title' } }}
        componentsById={{}}
        dataModel={{ title: 'From data' }}
        onAction={vi.fn()}
      />
    )
    expect(screen.getByText('From data')).toBeInTheDocument()
  })

  it('applies padding, colour, radius and no shadow to a card', () => {
    const { container } = renderComponent({
      id: 'c',
      type: 'card',
      properties: { padding: 8, backgroundColor: 'red', borderRadius: '4px', shadow: false },
    })
    const card = container.querySelector('.a2ui-card')
    expect(card).toHaveStyle({
      padding: '8px',
      backgroundColor: 'rgb(255, 0, 0)',
      borderRadius: '4px',
    })
    expect(card).not.toHaveClass('shadow-sm')
  })

  it('lays a row out horizontally', () => {
    const { container } = renderComponent(
      {
        id: 'c',
        type: 'row',
        properties: { gap: 12, align: 'center', justify: 'between' },
        children: ['child'],
      },
      [child]
    )
    expect(container.querySelector('.a2ui-row')).toHaveStyle({
      display: 'flex',
      flexDirection: 'row',
      gap: '12px',
      alignItems: 'center',
      justifyContent: 'space-between',
    })
    expect(screen.getByText('Child text')).toBeInTheDocument()
  })

  it('lays a column out vertically', () => {
    const { container } = renderComponent(
      { id: 'c', type: 'column', properties: { align: 'end' }, children: ['child'] },
      [child]
    )
    expect(container.querySelector('.a2ui-column')).toHaveStyle({
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-end',
    })
    expect(screen.getByText('Child text')).toBeInTheDocument()
  })
})

describe('Unsupported components', () => {
  it('still renders the children', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    renderComponent({ id: 'c', type: 'mystery-a', children: ['child'] }, [child])
    expect(screen.getByText('[mystery-a]')).toBeInTheDocument()
    expect(screen.getByText('Child text')).toBeInTheDocument()
  })

  it('warns once per type', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    renderComponent({ id: 'c1', type: 'mystery-b' })
    renderComponent({ id: 'c2', type: 'mystery-b' })
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('mystery-b'))
  })

  it('stays quiet in production', () => {
    vi.stubEnv('NODE_ENV', 'production')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    renderComponent({ id: 'c', type: 'mystery-c' })
    expect(warn).not.toHaveBeenCalled()
    vi.unstubAllEnvs()
  })
})
