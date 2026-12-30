/**
 * ComponentMapper Tests
 * TDD: RED phase - Write failing tests first
 */

import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ComponentMapper } from '../../src/components/ComponentMapper'
import type { A2UIComponent } from '@ainative/ai-kit-a2ui-core/types'

describe('ComponentMapper', () => {
  describe('Basic Component Rendering', () => {
    it('renders text component', () => {
      const component: A2UIComponent = {
        id: 'text-1',
        type: 'text',
        properties: { value: 'Hello World' },
      }

      render(<ComponentMapper component={component} componentsById={{}} dataModel={{}} onAction={vi.fn()} />)
      expect(screen.getByText('Hello World')).toBeInTheDocument()
    })

    it('renders button component', () => {
      const component: A2UIComponent = {
        id: 'btn-1',
        type: 'button',
        properties: { label: 'Click Me' },
      }

      render(<ComponentMapper component={component} componentsById={{}} dataModel={{}} onAction={vi.fn()} />)
      expect(screen.getByRole('button', { name: /click me/i })).toBeInTheDocument()
    })

    it('renders heading component', () => {
      const component: A2UIComponent = {
        id: 'heading-1',
        type: 'heading',
        properties: { value: 'My Title', level: 1 },
      }

      render(<ComponentMapper component={component} componentsById={{}} dataModel={{}} onAction={vi.fn()} />)
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('My Title')
    })
  })

  describe('Layout Components', () => {
    it('renders container with children', () => {
      const textChild: A2UIComponent = {
        id: 'text-1',
        type: 'text',
        properties: { value: 'Child Text' },
      }
      const component: A2UIComponent = {
        id: 'container-1',
        type: 'container',
        properties: {},
        children: ['text-1'],
      }
      const componentsById = { 'container-1': component, 'text-1': textChild }

      render(
        <ComponentMapper
          component={component}
          componentsById={componentsById}
          dataModel={{}}
          onAction={vi.fn()}
        />
      )
      expect(screen.getByText('Child Text')).toBeInTheDocument()
    })

    it('renders divider component', () => {
      const component: A2UIComponent = {
        id: 'div-1',
        type: 'divider',
        properties: {},
      }

      render(<ComponentMapper component={component} componentsById={{}} dataModel={{}} onAction={vi.fn()} />)
      expect(screen.getByRole('separator')).toBeInTheDocument()
    })
  })

  describe('Data Binding', () => {
    it('binds data model values using JSON Pointers', () => {
      const component: A2UIComponent = {
        id: 'text-1',
        type: 'text',
        properties: { value: '/user/name' },
      }

      const dataModel = {
        user: { name: 'John Doe' },
      }

      render(<ComponentMapper component={component} componentsById={{}} dataModel={dataModel} onAction={vi.fn()} />)
      expect(screen.getByText('John Doe')).toBeInTheDocument()
    })

    it('falls back to literal value when pointer not found', () => {
      const component: A2UIComponent = {
        id: 'text-1',
        type: 'text',
        properties: { value: '/nonexistent/path' },
      }

      render(<ComponentMapper component={component} componentsById={{}} dataModel={{}} onAction={vi.fn()} />)
      expect(screen.getByText('/nonexistent/path')).toBeInTheDocument()
    })
  })

  describe('Data Binding - writes local input back to the shared model (#11)', () => {
    it('calls onDataChange with the bound path when a textfield is typed into', () => {
      const component: A2UIComponent = {
        id: 'field-1',
        type: 'textfield',
        properties: { label: 'Name', value: '/form/name' },
      }
      const onDataChange = vi.fn()

      render(
        <ComponentMapper
          component={component}
          componentsById={{}}
          dataModel={{ form: { name: '' } }}
          onAction={vi.fn()}
          onDataChange={onDataChange}
        />
      )

      const input = screen.getByLabelText('Name')
      fireEvent.change(input, { target: { value: 'Ada' } })

      expect(onDataChange).toHaveBeenCalledWith('/form/name', 'Ada')
    })

    it('does not call onDataChange when the property is a literal, not a bound path', () => {
      const component: A2UIComponent = {
        id: 'field-1',
        type: 'textfield',
        properties: { label: 'Name', value: 'unbound default' },
      }
      const onDataChange = vi.fn()

      render(
        <ComponentMapper
          component={component}
          componentsById={{}}
          dataModel={{}}
          onAction={vi.fn()}
          onDataChange={onDataChange}
        />
      )

      const input = screen.getByLabelText('Name')
      fireEvent.change(input, { target: { value: 'typed' } })

      expect(onDataChange).not.toHaveBeenCalled()
    })

    it('calls onDataChange when a checkbox is toggled', () => {
      const component: A2UIComponent = {
        id: 'check-1',
        type: 'checkbox',
        properties: { label: 'Agree', checked: '/form/agreed' },
      }
      const onDataChange = vi.fn()

      render(
        <ComponentMapper
          component={component}
          componentsById={{}}
          dataModel={{ form: { agreed: false } }}
          onAction={vi.fn()}
          onDataChange={onDataChange}
        />
      )

      screen.getByRole('checkbox').click()

      expect(onDataChange).toHaveBeenCalledWith('/form/agreed', true)
    })
  })

  describe('Data Binding - re-sync on data model change (#11)', () => {
    it('textfield re-syncs its value when the bound path changes externally', () => {
      const component: A2UIComponent = {
        id: 'field-1',
        type: 'textfield',
        properties: { label: 'Name', value: '/user/name' },
      }

      const { rerender } = render(
        <ComponentMapper
          component={component}
          componentsById={{}}
          dataModel={{ user: { name: 'Ada' } }}
          onAction={vi.fn()}
        />
      )
      expect(screen.getByDisplayValue('Ada')).toBeInTheDocument()

      rerender(
        <ComponentMapper
          component={component}
          componentsById={{}}
          dataModel={{ user: { name: 'Grace' } }}
          onAction={vi.fn()}
        />
      )
      expect(screen.getByDisplayValue('Grace')).toBeInTheDocument()
    })

    it('checkbox re-syncs its checked state when the bound path changes externally', () => {
      const component: A2UIComponent = {
        id: 'check-1',
        type: 'checkbox',
        properties: { label: 'Agree', checked: '/form/agreed' },
      }

      const { rerender } = render(
        <ComponentMapper
          component={component}
          componentsById={{}}
          dataModel={{ form: { agreed: false } }}
          onAction={vi.fn()}
        />
      )
      expect(screen.getByRole('checkbox')).not.toBeChecked()

      rerender(
        <ComponentMapper
          component={component}
          componentsById={{}}
          dataModel={{ form: { agreed: true } }}
          onAction={vi.fn()}
        />
      )
      expect(screen.getByRole('checkbox')).toBeChecked()
    })

    it('slider re-syncs its value when the bound path changes externally', () => {
      const component: A2UIComponent = {
        id: 'slider-1',
        type: 'slider',
        properties: { label: 'Volume', value: '/settings/volume', showValue: true },
      }

      const { rerender } = render(
        <ComponentMapper
          component={component}
          componentsById={{}}
          dataModel={{ settings: { volume: 10 } }}
          onAction={vi.fn()}
        />
      )
      expect(screen.getByText('10')).toBeInTheDocument()

      rerender(
        <ComponentMapper
          component={component}
          componentsById={{}}
          dataModel={{ settings: { volume: 75 } }}
          onAction={vi.fn()}
        />
      )
      expect(screen.getByText('75')).toBeInTheDocument()
    })
  })

  describe('Action Handling', () => {
    it('calls onAction when button clicked', () => {
      const onAction = vi.fn()
      const component: A2UIComponent = {
        id: 'btn-1',
        type: 'button',
        properties: { label: 'Submit', action: 'submit-form' },
      }

      render(<ComponentMapper component={component} componentsById={{}} dataModel={{}} onAction={onAction} />)

      const button = screen.getByRole('button')
      button.click()

      expect(onAction).toHaveBeenCalledWith('submit-form', {
        componentId: 'btn-1',
      })
    })
  })

  describe('Unknown Component Types', () => {
    it('renders fallback for unknown component', () => {
      const component: A2UIComponent = {
        id: 'unknown-1',
        type: 'unknown-component-type',
        properties: {},
      }

      render(<ComponentMapper component={component} componentsById={{}} dataModel={{}} onAction={vi.fn()} />)
      expect(screen.getByText('[unknown-component-type]')).toBeInTheDocument()
    })
  })

  describe('Component Registry Integration', () => {
    it('uses component registry to determine supported types', () => {
      // This test will be expanded when we integrate with ComponentRegistry
      const component: A2UIComponent = {
        id: 'text-1',
        type: 'text',
        properties: { value: 'Test' },
      }

      render(<ComponentMapper component={component} componentsById={{}} dataModel={{}} onAction={vi.fn()} />)
      expect(screen.getByText('Test')).toBeInTheDocument()
    })
  })

  describe('Properties Validation', () => {
    it('handles missing properties gracefully', () => {
      const component: A2UIComponent = {
        id: 'text-1',
        type: 'text',
        properties: {},
      }

      const { container } = render(
        <ComponentMapper component={component} componentsById={{}} dataModel={{}} onAction={vi.fn()} />
      )
      // Should render without crashing and have a div element
      expect(container.querySelector('div')).toBeInTheDocument()
    })
  })
})

describe('Heading levels', () => {
  it.each([
    [1, 'H1'],
    [6, 'H6'],
    [9, 'H6'],
    [-2, 'H1'],
    [2.6, 'H3'],
    ['wide', 'H1'],
  ])('renders level %s as %s', (level, tag) => {
    render(
      <ComponentMapper
        component={{ id: 'h', type: 'heading', properties: { value: 'Title', level } }}
        componentsById={{}}
        dataModel={{}}
        onAction={vi.fn()}
      />
    )
    expect(screen.getByText('Title').tagName).toBe(tag)
  })
})
