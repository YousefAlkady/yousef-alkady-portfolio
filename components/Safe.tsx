"use client";
import { Component, Suspense, type ReactNode } from "react";

/** Shows `fallback` while a model loads, and keeps it if the model never arrives, so one bad file can't blank the scene. */
export default class Safe extends Component<{ children: ReactNode; fallback?: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  render() {
    const f = this.props.fallback ?? null;
    return this.state.bad ? f : <Suspense fallback={f}>{this.props.children}</Suspense>;
  }
}
