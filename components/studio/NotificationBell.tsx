"use client";

import { useEffect, useId, useRef, useState } from "react";
import { openNotifications } from "@/app/me/actions";
import type { Notice } from "@/lib/notices";
import { FormNotice } from "@/components/auth/fields";
import NoticeList from "@/components/member/NoticeList";
import { CloseButton } from "@/components/ui/Dialog";
import Icon from "@/components/ui/Icon";

const GAP = 8;
const MARGIN = 12;
const WIDTH = 352;

/**
 * The bell: how many notifications are unread, and a panel with the latest ones.
 * Opening it marks them read (the ones that were new keep their dot while it's open).
 * The panel is a popover, so it sits above the sidebar's scroll and closes on Esc
 * or a click elsewhere.
 */
export default function NotificationBell({ unread, onSeen }: { unread: number; onSeen: () => void }) {
  const panelId = `notifications-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`;
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [notices, setNotices] = useState<Notice[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loading = useRef(false);

  // the handlers read the latest callback without re-subscribing
  const seen = useRef(onSeen);
  useEffect(() => {
    seen.current = onSeen;
  }, [onSeen]);

  useEffect(() => {
    const el = panel.current;
    if (!el) return;

    // place it under the bell, kept on screen
    const place = () => {
      const rect = button.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(WIDTH, window.innerWidth - MARGIN * 2);
      const left = Math.max(MARGIN, Math.min(rect.left, window.innerWidth - width - MARGIN));
      const top = rect.bottom + GAP;
      el.style.width = `${width}px`;
      el.style.left = `${left}px`;
      el.style.top = `${top}px`;
      el.style.maxHeight = `${Math.max(200, Math.min(560, window.innerHeight - top - MARGIN))}px`;
    };

    const load = async () => {
      if (loading.current) return;
      loading.current = true;
      setError(null);
      const result = await openNotifications().catch(() => null);
      loading.current = false;
      if (!result?.ok) {
        setError(result?.error ?? "Couldn't load your notifications. Check your connection and try again.");
        return;
      }
      setNotices(result.notices);
      seen.current();
    };

    // closing from inside the panel (Esc, ✕, a link) hands focus back to the bell; Safari
    // doesn't, because a click there never focused the bell in the first place
    let focusInside = false;
    const onBeforeToggle = (e: Event) => {
      if ((e as ToggleEvent).newState === "open") place();
      else focusInside = el.contains(document.activeElement);
    };
    const onToggle = (e: Event) => {
      const isOpen = (e as ToggleEvent).newState === "open";
      setOpen(isOpen);
      // into the panel, so keyboard and screen reader users land in what just opened
      // (closing hands focus back to the bell by itself)
      if (isOpen) {
        el.focus();
        void load();
      } else if (focusInside && (el.contains(document.activeElement) || document.activeElement === document.body)) {
        button.current?.focus();
      }
      // seen now: opening it again shows them without the dot while the list refreshes
      else setNotices((all) => (all?.some((n) => n.unread) ? all.map((n) => ({ ...n, unread: false })) : all));
    };
    el.addEventListener("beforetoggle", onBeforeToggle);
    el.addEventListener("toggle", onToggle);
    window.addEventListener("resize", place);
    return () => {
      el.removeEventListener("beforetoggle", onBeforeToggle);
      el.removeEventListener("toggle", onToggle);
      window.removeEventListener("resize", place);
    };
  }, []);

  const close = () => panel.current?.hidePopover();

  return (
    <>
      <button
        ref={button}
        type="button"
        popoverTarget={panelId}
        aria-controls={panelId}
        aria-expanded={open}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gilt ${
          open ? "bg-bone/9 text-bone" : "text-ash hover:bg-bone/6 hover:text-bone"
        }`}
      >
        <Icon name="bell" />
        {unread ? (
          <span
            aria-hidden
            className="absolute right-0.5 top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-gilt px-1 text-[0.6875rem] font-semibold leading-none text-ink lining-nums"
          >
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>

      <div
        ref={panel}
        id={panelId}
        popover="auto"
        role="dialog"
        aria-label="Notifications"
        tabIndex={-1}
        className="fixed inset-auto m-0 outline-none flex-col overflow-hidden rounded-sm border border-bone/12 bg-plaque p-0 text-bone shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)] open:flex"
      >
        <div className="flex items-center justify-between gap-4 border-b border-bone/10 py-2.5 pl-5 pr-3">
          <p className="font-display text-xl leading-none text-bone">Notifications</p>
          <CloseButton onClick={close} label="Close notifications" />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5">
          {error ? (
            <div className="py-4">
              <FormNotice>{error}</FormNotice>
            </div>
          ) : null}
          {notices === null ? (
            error ? null : (
              <div aria-busy="true" className="flex flex-col gap-5 py-5 motion-safe:animate-pulse">
                <span className="sr-only">Loading notifications</span>
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex items-start gap-3">
                    <span className="h-8 w-8 shrink-0 rounded-full border border-gilt/20" />
                    <span className="flex flex-1 flex-col gap-2 pt-1">
                      <span className="h-2.5 w-4/5 rounded-full bg-bone/10" />
                      <span className="h-2 w-1/4 rounded-full bg-bone/6" />
                    </span>
                  </div>
                ))}
              </div>
            )
          ) : notices.length ? (
            <NoticeList notices={notices} onNavigate={close} />
          ) : (
            <div className="flex flex-col items-center gap-3 px-2 py-10 text-center">
              <p className="font-display text-xl text-bone">Nothing yet.</p>
              <p className="max-w-[16rem] text-note leading-relaxed text-stone">
                New followers, guestbook signatures and admires of your work arrive here.
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
