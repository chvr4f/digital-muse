"use client";

import { Component, type ReactNode } from "react";

/** Waits before each new try; after the last one the stand-in stays. */
const RETRY_MS = [2500, 8000, 20000];

type Props = {
  /** Shown while (or if) the real thing can't be. */
  fallback: ReactNode;
  /** Forget the failed download, so that trying again really asks again. */
  onRetry?: () => void;
  /** The first try failed: nothing should wait for this any longer. */
  onFail?: () => void;
  children: ReactNode;
};

/**
 * Keeps one thing that fails to load (a picture, a statue) from taking the whole 3D scene
 * down with it: a stand-in takes its place and it is tried again a few times.
 */
export default class Failsafe extends Component<Props, { failed: boolean }> {
  state = { failed: false };
  private tries = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    const wait = RETRY_MS[this.tries++];
    if (this.tries === 1) this.props.onFail?.();
    if (wait === undefined) return;
    this.timer = setTimeout(() => {
      this.props.onRetry?.();
      this.setState({ failed: false });
    }, wait);
  }

  componentWillUnmount() {
    clearTimeout(this.timer);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
