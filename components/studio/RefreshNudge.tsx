"use client";

import { createContext, useCallback, useContext, useEffect, useReducer, useRef, type ReactNode } from "react";

/*
 * Makes sure the Studio's refresh shows up after a save.
 *
 * A save refreshes the Studio through the server action's own response. In production builds,
 * the React that ships with Next 16.2 can lose that refresh: when the response's last part lands
 * while React is in the middle of rendering, React ignores its own wake-up, and the refreshed page
 * waits until something else changes (the sidebar kept the old name and address). Any state update
 * makes React try again. So after a save, if the server's new data has not reached the shell, nudge
 * it with a tiny update, a few times at most. The React in Next 16.5 fixes this; remove it then.
 */
const RETRY_AFTER_MS = [300, 600, 1000, 1500, 2500, 4000];

const NudgeContext = createContext<() => void>(() => {});

/** Returns `afterSave`: call it once a Studio action that refreshes the page has succeeded. */
export function useRefreshNudge() {
  return useContext(NudgeContext);
}

/** `data` is the layout's server data: a new object each time a refresh arrives. */
export function RefreshNudge({ data, children }: { data: unknown; children: ReactNode }) {
  const shown = useRef(data);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [, nudge] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    shown.current = data;
  }, [data]);
  useEffect(() => {
    const pending = timer;
    return () => clearTimeout(pending.current);
  }, []);

  const afterSave = useCallback(() => {
    const before = shown.current;
    clearTimeout(timer.current);
    const wait = (step: number) => {
      if (step >= RETRY_AFTER_MS.length) return;
      timer.current = setTimeout(() => {
        if (shown.current !== before) return; // the refresh arrived
        nudge();
        wait(step + 1);
      }, RETRY_AFTER_MS[step]);
    };
    wait(0);
  }, []);

  return <NudgeContext.Provider value={afterSave}>{children}</NudgeContext.Provider>;
}
