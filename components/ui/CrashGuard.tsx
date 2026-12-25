"use client";

import { Component, type ReactNode } from "react";

/** When what is inside breaks, the page around it stays: `onCrash` says so, and `fallback` stands in. */
export default class CrashGuard extends Component<
  { fallback?: ReactNode; onCrash?: () => void; children: ReactNode },
  { broken: boolean }
> {
  state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  componentDidCatch(error: unknown) {
    console.error("[3d]", error);
    this.props.onCrash?.();
  }

  render() {
    return this.state.broken ? (this.props.fallback ?? null) : this.props.children;
  }
}
