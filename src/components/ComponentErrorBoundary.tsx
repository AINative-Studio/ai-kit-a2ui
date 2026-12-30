/**
 * ComponentErrorBoundary
 * Contains a failure to the one component that caused it
 */

import { Component } from 'react'
import type { ReactNode } from 'react'

interface Props {
  /** Trying again makes sense once any of these change */
  resetKeys: readonly unknown[]
  children: ReactNode
}

export class ComponentErrorBoundary extends Component<Props, { failed: boolean }> {
  override state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override componentDidUpdate(previous: Props) {
    const changed = this.props.resetKeys.some((key, i) => key !== previous.resetKeys[i])
    if (this.state.failed && changed) this.setState({ failed: false })
  }

  override render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="a2ui-component-error text-sm" role="alert">
        This part could not be shown.
      </div>
    )
  }
}
