# @ainative/ai-kit-a2ui

> Production-ready A2UI renderer for React 18.3+ and React 19 using shadcn/ui components.

[![npm version](https://img.shields.io/npm/v/@ainative/ai-kit-a2ui)](https://www.npmjs.com/package/@ainative/ai-kit-a2ui)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue.svg)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18.3%20%7C%2019-blue.svg)](https://react.dev/)

React renderer for [A2UI protocol (v0.9)](https://github.com/google/a2ui) that enables AI agents to dynamically generate rich, interactive user interfaces using declarative JSON. Built with shadcn/ui for beautiful, accessible components.

## 🚀 Features

- **✅ 22/22 Components Implemented** - Table, Chart, Text, Heading, Button, Card, Row, Column, Container, Divider, TextField, CheckBox, Slider, Tabs, List, ChoicePicker, Modal, DateTimeInput, Image, Video, AudioPlayer, Icon
- **🎨 shadcn/ui Integration** - Production-ready, accessible Radix UI components
- **⚛️ React Hooks** - `useA2UIAgent`, `A2UIAgentProvider`, `useComponentState`, `useAgentAction`, `useA2UIConnection`
- **🔒 TypeScript** - Full type safety with strict mode
- **📍 JSON Pointer Data Binding** - RFC 6901 compliant, two-way: bound components re-sync on agent-pushed updates and write local interaction back to the shared data model
- **🔌 WebSocket Support** - Real-time agent communication with auto-reconnect
- **♿ Accessible** - WCAG 2.1 AA compliant components
- **🎭 Customizable** - Tailwind CSS theming support
- **✅ 117+ Tests Passing** - Comprehensive test coverage with Vitest (94%+ statement coverage)

## Prerequisites

- **Node.js** >= 18.0.0
- **React** and **React DOM**, 18.3+ or 19 (peer dependencies, not bundled)
- **Tailwind CSS** 3.x configured in your project (for shadcn/ui's utility classes)
- A running **A2UI agent** to connect to over WebSocket — see [`examples/`](./examples) for three complete, runnable agents (Python)

## 📦 Installation

```bash
npm install @ainative/ai-kit-a2ui
```

```bash
yarn add @ainative/ai-kit-a2ui
```

```bash
pnpm add @ainative/ai-kit-a2ui
```

### Peer Dependencies

This package requires React and React DOM, 18.3+ or 19:

```bash
npm install react react-dom
```

### Tailwind CSS Setup

Add the package to your Tailwind config:

```js
// tailwind.config.js
module.exports = {
  content: [
    './src/**/*.{js,ts,jsx,tsx}',
    './node_modules/@ainative/ai-kit-a2ui/dist/**/*.{js,ts,jsx,tsx}'
  ],
  // ... rest of config
}
```

## 🎯 Quick Start

### Basic Usage

```tsx
import { A2UIRenderer } from '@ainative/ai-kit-a2ui'
import '@ainative/ai-kit-a2ui/styles.css' // Optional: Default styles

function App() {
  return (
    <A2UIRenderer
      agentUrl="wss://api.ainative.studio/agents/dashboard"
      onAction={(action, context) => {
        console.log('User action:', action, context)
      }}
      onError={(error) => {
        console.error('A2UI error:', error)
      }}
      theme="light" // or "dark"
    />
  )
}
```

### With Manual Component Rendering

```tsx
import { ComponentMapper } from '@ainative/ai-kit-a2ui/components'
import type { A2UIComponent } from '@ainative/ai-kit-a2ui-core/types'

const components: A2UIComponent[] = [
  { id: 'card-1', type: 'container', children: ['heading-1', 'text-1'] },
  { id: 'heading-1', type: 'heading', properties: { value: 'Welcome', level: 1 } },
  { id: 'text-1', type: 'text', properties: { value: 'This is a dynamic UI from an AI agent!' } }
]

// Children are referenced by id, so the mapper needs a lookup
const componentsById = Object.fromEntries(components.map((c) => [c.id, c]))

function ManualRender() {
  const dataModel = {}
  const handleAction = (action: string, context: Record<string, unknown>) => {
    console.log('Action:', action, context)
  }

  return (
    <ComponentMapper
      component={components[0]}
      componentsById={componentsById}
      dataModel={dataModel}
      onAction={handleAction}
    />
  )
}
```

## 🧩 Component Catalog

### ✅ Implemented Components (22/22)

Component names follow `ComponentType` in `@ainative/ai-kit-a2ui-core`. The older
lowercase names `textfield`, `checkbox` and `choicepicker` still work.

A path with no data yet, such as `/form/name`, leaves a field empty and a checkbox
unticked. In plain text the path itself is shown, since text may start with a slash.

An unsupported name renders as `[name]` with its children, and logs a warning once
outside production.

#### Content Components

| Component | Type | Description | Properties | Example |
|-----------|------|-------------|------------|---------|
| **Text** | `text` | Display static or dynamic text | `value` | `{ type: 'text', properties: { value: 'Hello World' } }` |
| **Heading** | `heading` | Heading with configurable level | `value`, `level` (1-6) | `{ type: 'heading', properties: { value: 'Title', level: 2 } }` |
| **Image** | `image` | Image, or a round avatar | `src`, `alt`, `circular` | `{ type: 'image', properties: { src: '/photo.png', alt: 'Team' } }` |
| **Video** | `video` | Video player | `src`, `poster`, `aspectRatio` | `{ type: 'video', properties: { src: 'https://example.com/demo.mp4' } }` |
| **AudioPlayer** | `audioPlayer` | Audio player | `src`, `title` | `{ type: 'audioPlayer', properties: { src: 'https://example.com/call.mp3', title: 'Call' } }` |
| **Icon** | `icon` | Icon, or an icon button when `action` is set | `name`, `action` | `{ type: 'icon', properties: { name: 'check' } }` |

#### Input Components

| Component | Type | Description | Properties | Example |
|-----------|------|-------------|------------|---------|
| **Button** | `button` | Clickable button with action | `label`, `action` | `{ type: 'button', properties: { label: 'Submit', action: 'form-submit' } }` |
| **TextField** | `textField` | Text input with label | `label`, `value`, `placeholder`, `inputType`, `disabled`, `required`, `action` | `{ type: 'textField', properties: { label: 'Email', placeholder: 'you@example.com' } }` |
| **CheckBox** | `checkBox` | Checkbox with label | `label`, `checked`, `disabled`, `required`, `action` | `{ type: 'checkBox', properties: { label: 'Accept terms', checked: false } }` |
| **Slider** | `slider` | Range slider input | `label`, `value`, `min`, `max`, `step`, `disabled`, `showValue`, `action` | `{ type: 'slider', properties: { label: 'Volume', min: 0, max: 100, value: 50 } }` |
| **ChoicePicker** | `choicePicker` | Select dropdown | `label`, `value`, `placeholder`, `options`, `disabled`, `required`, `action` | `{ type: 'choicePicker', properties: { label: 'Country', options: [...] } }` |
| **DateTimeInput** | `dateTimeInput` | Date picker | `label`, `value`, `placeholder`, `disabled`, `action` | `{ type: 'dateTimeInput', properties: { label: 'Start date' } }` |

#### Layout Components

| Component | Type | Description | Properties | Example |
|-----------|------|-------------|------------|---------|
| **Card** | `card` | Bordered box with an optional title | `title`, `subtitle`, `padding`, `backgroundColor`, `borderRadius`, `shadow` | `{ type: 'card', properties: { title: 'Pipeline' }, children: ['deals'] }` |
| **Row** | `row` | Children side by side | `gap`, `align`, `justify` | `{ type: 'row', properties: { gap: 12, align: 'center' }, children: ['a', 'b'] }` |
| **Column** | `column` | Children stacked | `gap`, `align` | `{ type: 'column', properties: { gap: 12 }, children: ['a', 'b'] }` |
| **Modal** | `modal` | Dialog. The first `text` child is its title | `open`, `action` | `{ type: 'modal', properties: { open: '/showHelp' }, children: ['title', 'body'] }` |
| **Container** | `container` | Generic container for children | N/A | `{ type: 'container', children: [...] }` |
| **Tabs** | `tabs` | Tabbed navigation | `defaultValue`, `tabs`, `action` | `{ type: 'tabs', properties: { tabs: [{ value: 'tab1', label: 'Tab 1' }] } }` |
| **List** | `list` | Ordered or unordered list | `items`, `ordered`, `clickable`, `dividers`, `action` | `{ type: 'list', properties: { items: [{ id: '1', label: 'Item 1' }] } }` |

#### Data Components

| Component | Type | Description | Properties | Example |
|-----------|------|-------------|------------|---------|
| **Table** | `table` | Rows and columns, with sorting and row actions | `columns`, `rows`, `caption`, `rowKey`, `emptyText`, `rowAction` | `{ type: 'table', properties: { columns: [{ key: 'name', label: 'Account', sortable: true }], rows: '/deals' } }` |
| **Chart** | `chart` | Line or bar chart with an optional goal line | `kind`, `data`, `x`, `series`, `title`, `goal`, `emptyText` | `{ type: 'chart', properties: { kind: 'line', title: 'First reply', data: '/replyTime', x: 'week', series: [{ key: 'hours', label: 'Hours' }], goal: 1 } }` |

`rows` is an array or a JSON Pointer, so a bound table updates when the agent sends
`updateDataModel`. Each column takes `key`, `label`, `align` and `sortable`. With
`rowAction` set, the first cell of each row is a button that sends
`{ componentId, rowId, row }`.

`data` works the same way. `kind` is `line` or `bar`, `x` names the field that labels
each point, and each series takes `key`, `label` and an optional `color`. Charts are
plain SVG with no extra dependency, and include a table of the values for screen readers.

#### Utility Components

| Component | Type | Description | Properties | Example |
|-----------|------|-------------|------------|---------|
| **Divider** | `divider` | Horizontal separator | N/A | `{ type: 'divider' }` |

## 📖 API Reference

### A2UIRenderer

Main component that connects to an agent via WebSocket and renders the UI.

```tsx
interface A2UIRendererProps {
  /** WebSocket URL to connect to agent */
  agentUrl: string

  /** Callback when user performs an action */
  onAction?: (action: string, context: Record<string, unknown>) => void

  /** Callback when an error occurs */
  onError?: (error: Error) => void

  /** Theme mode */
  theme?: 'light' | 'dark'

  /** Custom class name */
  className?: string

  /** Loading component to show during connection */
  loadingComponent?: React.ReactNode

  /** Error component to show on connection failure */
  errorComponent?: (error: Error) => React.ReactNode
}

function A2UIRenderer(props: A2UIRendererProps): JSX.Element
```

**Example:**

```tsx
<A2UIRenderer
  agentUrl="wss://api.ainative.studio/agents/chat"
  onAction={(action, context) => {
    if (action === 'send-message') {
      console.log('Message sent:', context.message)
    }
  }}
  onError={(error) => {
    console.error('Connection failed:', error)
  }}
  theme="dark"
  loadingComponent={<div>Connecting to agent...</div>}
  errorComponent={(error) => <div>Error: {error.message}</div>}
/>
```

### ComponentMapper

Renders a single A2UI component with data binding and action handling.

```tsx
interface ComponentMapperProps {
  /** The A2UI component to render */
  component: A2UIComponent

  /** Every component in the surface, keyed by id, to resolve children */
  componentsById: Record<string, A2UIComponent>

  /** The current data model for data binding */
  dataModel: Record<string, unknown>

  /** Callback when user performs an action */
  onAction: (action: string, context: Record<string, unknown>) => void
}

function ComponentMapper(props: ComponentMapperProps): JSX.Element
```

**Example:**

```tsx
const component = {
  id: 'field-1',
  type: 'textField',
  properties: {
    label: 'Username',
    value: '/user/username', // JSON Pointer
    action: 'update-username'
  }
}

const dataModel = {
  user: { username: 'alice' }
}

<ComponentMapper
  component={component}
  dataModel={dataModel}
  onAction={(action, context) => {
    console.log(action, context) // "update-username", { componentId: 'field-1', value: 'bob' }
  }}
/>
```

### React Hooks

```tsx
import { A2UIAgentProvider, useComponentState, useAgentAction, useA2UIConnection } from '@ainative/ai-kit-a2ui'

function App() {
  return (
    <A2UIAgentProvider agentUrl="wss://agent.example.com">
      <YourComponent />
    </A2UIAgentProvider>
  )
}

function YourComponent() {
  // useComponentState - reactive [value, path] for one JSON Pointer path
  const [userName] = useComponentState('/user/name')

  // useAgentAction - bound to one action name; call it to send a userAction
  const submit = useAgentAction('submit')
  // submit({ formData: {...} })

  // useA2UIConnection - connection status/error only
  const { status, error } = useA2UIConnection()

  return <div>{userName} is {status}</div>
}
```

`useA2UIAgent(agentUrl, options?)` is the lower-level hook `A2UIAgentProvider` is built on - use it directly if you don't need the shared-context pattern:

```tsx
const { status, error, surfaceId, components, dataModel, sendAction } = useA2UIAgent(agentUrl, {
  reconnectDelayMs: 1000, // default
})
```

## 🎨 Styling & Theming

### Using Tailwind CSS

Components are built with Tailwind utility classes and support custom theming:

```tsx
// tailwind.config.js
module.exports = {
  theme: {
    extend: {
      colors: {
        // Custom A2UI component colors
        'a2ui-primary': '#3b82f6',
        'a2ui-secondary': '#64748b',
      }
    }
  }
}
```

### Dark Mode

Components support dark mode via Tailwind's `dark:` variant:

```tsx
<A2UIRenderer
  agentUrl="wss://..."
  theme="dark" // Applies dark mode classes
/>
```

### Custom Styles

Override component styles using CSS modules or global styles:

```css
/* Custom styles for A2UI components */
.a2ui-textfield input {
  border-radius: 0.5rem;
  border-color: #3b82f6;
}

.a2ui-button {
  background: linear-gradient(to right, #3b82f6, #8b5cf6);
}
```

## 📍 Data Binding

Components support JSON Pointer (RFC 6901) for data binding:

```tsx
const component = {
  id: 'email-field',
  type: 'textField',
  properties: {
    label: 'Email',
    value: '/user/profile/email', // JSON Pointer reference
    placeholder: 'you@example.com'
  }
}

const dataModel = {
  user: {
    profile: {
      email: 'alice@example.com' // Automatically bound to TextField
    }
  }
}

<ComponentMapper component={component} dataModel={dataModel} onAction={...} />
// TextField will display: alice@example.com
```

**Supported Binding Properties:**
- `value` - Initial value or JSON Pointer
- `options` - Array of options or JSON Pointer (for ChoicePicker)
- `items` - Array of items or JSON Pointer (for List)
- Any string property starting with `/` is treated as a JSON Pointer

## 🧪 Testing

### Run Tests

```bash
# Run all tests
npm test

# Watch mode
npm run test:watch

# Coverage report
npm run test:coverage

# UI mode (Vitest UI)
npm run test:ui
```

### Test Status

```
Test Files  8 passed (8)
     Tests  70 passed | 1 skipped (71)
  Coverage  TBD (run npm run test:coverage)
```

**Components Tested:**
- ✅ A2UIRenderer (10 tests)
- ✅ ComponentMapper (11 tests)
- ✅ TextField (11 tests)
- ✅ CheckBox (8 tests)
- ✅ Slider (8 tests)
- ✅ Tabs (7 tests)
- ✅ List (9 tests)
- ✅ ChoicePicker (7 tests, 1 skipped)

## 📦 Bundle Size

- **ESM**: ~45 KB minified, ~15 KB gzipped (excluding React)
- **Dependencies**: @ainative/ai-kit-a2ui-core, @radix-ui/react-*, clsx, tailwind-merge
- **Peer Dependencies**: React and React DOM, 18.3+ or 19

## 🛠️ Development

### Local Setup

```bash
# Clone repository
git clone https://github.com/AINative-Studio/ai-kit-a2ui.git
cd ai-kit-a2ui

# Install dependencies
npm install

# Run tests in watch mode
npm run test:watch

# Build
npm run build

# Type check
npm run type-check
```

### Project Structure

```
@ainative/ai-kit-a2ui/
├── src/
│   ├── components/
│   │   ├── A2UIRenderer.tsx        # Main renderer component
│   │   ├── ComponentMapper.tsx     # Component router
│   │   ├── ComponentRenderer.tsx   # Individual component wrapper
│   │   └── ui/                     # shadcn/ui components
│   │       ├── input.tsx
│   │       ├── label.tsx
│   │       ├── checkbox.tsx
│   │       ├── slider.tsx
│   │       ├── tabs.tsx
│   │       └── select.tsx
│   ├── lib/
│   │   └── utils.ts                # Utility functions (cn)
│   └── index.ts                    # Public exports
├── tests/
│   ├── components/                 # Component tests
│   └── setup.ts                    # Test setup (jsdom mocks)
├── package.json
├── tsconfig.json
├── vitest.config.ts
└── README.md
```

## 🔧 Configuration

### TypeScript

```json
// tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "jsx": "react-jsx",
    "esModuleInterop": true,
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "paths": {
      "@/*": ["./src/*"]
    }
  }
}
```

### Vitest

```ts
// vitest.config.ts
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      exclude: ['**/node_modules/**', '**/dist/**', '**/tests/**']
    }
  }
})
```

## 💡 Examples

### Contact Form

```tsx
const contactFormComponents: A2UIComponent[] = [
  {
    id: 'form-container',
    type: 'container',
    children: ['heading', 'name-field', 'email-field', 'subscribe-checkbox', 'submit-button']
  },
  { id: 'heading', type: 'heading', properties: { value: 'Contact Us', level: 2 } },
  {
    id: 'name-field',
    type: 'textField',
    properties: { label: 'Name', value: '/form/name', required: true, action: 'field-change' }
  },
  {
    id: 'email-field',
    type: 'textField',
    properties: {
      label: 'Email',
      value: '/form/email',
      inputType: 'email',
      required: true,
      action: 'field-change'
    }
  },
  {
    id: 'subscribe-checkbox',
    type: 'checkBox',
    properties: { label: 'Subscribe to newsletter', checked: false, action: 'checkbox-change' }
  },
  {
    id: 'submit-button',
    type: 'button',
    properties: { label: 'Send Message', action: 'submit-form' }
  }
]

const dataModel = {
  form: { name: '', email: '' }
}

<ComponentMapper
  component={contactFormComponents[0]}
  componentsById={Object.fromEntries(contactFormComponents.map((c) => [c.id, c]))}
  dataModel={dataModel}
  onAction={(action, context) => {
    if (action === 'submit-form') {
      console.log('Form submitted:', dataModel.form)
    }
  }}
/>
```

### Dashboard with Tabs

```tsx
const dashboardComponents: A2UIComponent[] = [
  {
    id: 'dashboard',
    type: 'tabs',
    properties: {
      defaultValue: 'overview',
      tabs: [
        {
          value: 'overview',
          label: 'Overview',
          content: 'Dashboard overview content...'
        },
        {
          value: 'analytics',
          label: 'Analytics',
          content: 'Analytics charts and graphs...'
        },
        {
          value: 'settings',
          label: 'Settings',
          content: 'Settings panel...'
        }
      ],
      action: 'tab-change'
    }
  }
]
```

### Settings Panel

```tsx
const settingsComponents: A2UIComponent[] = [
  {
    id: 'settings',
    type: 'container',
    children: ['heading', 'theme-picker', 'volume-slider', 'notifications-checkbox']
  },
  { id: 'heading', type: 'heading', properties: { value: 'Settings', level: 1 } },
  {
    id: 'theme-picker',
    type: 'choicePicker',
    properties: {
      label: 'Theme',
      value: '/settings/theme',
      options: [
        { value: 'light', label: 'Light' },
        { value: 'dark', label: 'Dark' },
        { value: 'auto', label: 'Auto' }
      ],
      action: 'theme-change'
    }
  },
  {
    id: 'volume-slider',
    type: 'slider',
    properties: {
      label: 'Notification Volume',
      value: '/settings/volume',
      min: 0,
      max: 100,
      step: 10,
      showValue: true,
      action: 'volume-change'
    }
  },
  {
    id: 'notifications-checkbox',
    type: 'checkBox',
    properties: {
      label: 'Enable notifications',
      checked: '/settings/notificationsEnabled',
      action: 'notifications-toggle'
    }
  }
]

const dataModel = {
  settings: {
    theme: 'dark',
    volume: 75,
    notificationsEnabled: true
  }
}
```

## 🤝 Contributing

We welcome contributions! See [CONTRIBUTING.md](./CONTRIBUTING.md) for guidelines.

### Development Workflow

1. **Fork** the repository
2. **Clone** your fork: `git clone https://github.com/YOUR_USERNAME/ai-kit-a2ui.git`
3. **Create branch**: `git checkout -b feature/my-feature`
4. **Make changes** following TDD (RED → GREEN → REFACTOR)
5. **Run tests**: `npm test` (all tests must pass)
6. **Commit**: `git commit -m "Add my feature"`
7. **Push**: `git push origin feature/my-feature`
8. **Create Pull Request** on GitHub

### Code Style

- **TDD Required** - Write tests first (RED), then implementation (GREEN), then refactor
- **TypeScript** - Use strict mode, no `any` types
- **Naming** - PascalCase for components, camelCase for functions
- **Formatting** - Run `npm run format` before committing

## 📝 License

MIT © [AINative Studio](https://ainative.studio)

## 🔗 Links

- **Documentation**: https://docs.ainative.studio/a2ui
- **GitHub**: https://github.com/AINative-Studio/ai-kit-a2ui
- **NPM**: https://www.npmjs.com/package/@ainative/ai-kit-a2ui
- **Core Package**: https://github.com/AINative-Studio/ai-kit-a2ui-core
- **Issues**: https://github.com/AINative-Studio/ai-kit-a2ui/issues
- **A2UI Specification**: https://github.com/google/a2ui

## 🙋 Support

See [SUPPORT.md](./SUPPORT.md) for how to get help. This project follows a [Code of Conduct](./CODE_OF_CONDUCT.md).

- **Email**: hello@ainative.studio
- **Discord**: [AINative Community](https://discord.gg/ainative)
- **Documentation**: https://docs.ainative.studio
- **Stack Overflow**: Tag `a2ui` or `ainative`

## 🗺️ Roadmap

### 0.1.0-alpha.4 (Current)
- ✅ React 19 support, alongside React 18.3+
- ✅ Standard component names (`textField`, `checkBox`, `choicePicker`), with the older lowercase names kept as aliases
- ✅ New components: `card`, `row`, `column`, `table` and `chart`
- ✅ Children of unsupported components still render
- ✅ A failed or dropped connection keeps retrying, and keeps the current screen
- ✅ Bad agent data affects only the component it belongs to
- ✅ Property names from core work everywhere, such as `type` and `error` on `textField`

### 0.1.0-alpha.3
- ✅ 22 components
- ✅ Two-way JSON Pointer data binding (re-sync + write-back)
- ✅ WebSocket transport with auto-reconnect
- ✅ Complete React Hooks API (useA2UIAgent, A2UIAgentProvider, useComponentState, useAgentAction, useA2UIConnection)
- ✅ Three runnable examples (contact-form, dashboard, chat)
- ✅ 94%+ test coverage (117+ tests)

### v1.0.0 (Stable)
- 📋 Storybook documentation
- 📋 Chrome DevTools extension

---

**Built with ❤️ by [AINative Studio](https://ainative.studio)**

**Status**: 🟢 Alpha - 22 components implemented, two-way data binding, active development
