/** Line icons on a 24-unit grid, drawn for Muse: one weight, round ends, always beside a word or a label. */
const PATHS = {
  home: "M4 10.5 12 4l8 6.5M6 9v11h12V9M10 20v-5.5h4V20",
  picture: "M4 5h16v14H4zM4 16l4.5-4.5 3.5 3.5 3-3 5 4.5M15.5 9.2v.1",
  rooms: "M3 20h18M6 20V6.5C6 5 8.5 3.5 12 3.5S18 5 18 6.5V20M9.5 20v-7.5a2.5 2.5 0 0 1 5 0V20",
  spark: "M12 3.5l1.9 5.6 5.6 1.9-5.6 1.9L12 18.5l-1.9-5.6L4.5 11l5.6-1.9zM18.5 16.5v4M16.5 18.5h4",
  visitors: "M9 11.5a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5ZM3 19.5c.3-3.2 2.8-5 6-5s5.7 1.8 6 5M15.5 5.3a3.25 3.25 0 0 1 0 5.9M17.5 14.8c2 .7 3.3 2.3 3.5 4.7",
  mail: "M3.5 6h17v12.5h-17zM4 6.5l8 6.5 8-6.5",
  book: "M12 6.5C10 5 7 4.5 3.5 4.8v13.4c3.5-.3 6.5.2 8.5 1.7 2-1.5 5-2 8.5-1.7V4.8C17 4.5 14 5 12 6.5ZM12 6.5v13.4",
  share: "M12 15V4M8 7.5 12 3.5l4 4M6.5 11H5v9.5h14V11h-1.5",
  heart: "M12 20S4 15.3 4 9.7A4.2 4.2 0 0 1 12 7.9a4.2 4.2 0 0 1 8 1.8C20 15.3 12 20 12 20Z",
  settings: "M4 7h9M17 7h3M4 17h3M11 17h9M15 9.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4ZM9 19.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4Z",
  menu: "M4 7h16M4 12h16M4 17h16",
  bell: "M12 4a5.5 5.5 0 0 0-5.5 5.5v3.7L5 16.5h14l-1.5-3.3V9.5A5.5 5.5 0 0 0 12 4ZM10 19.5a2.1 2.1 0 0 0 4 0",
  lock: "M7 10.5h10v9H7zM9 10.5V8a3 3 0 0 1 6 0v2.5",
  out: "M8 16 16.5 7.5M9.5 7h7.5v7.5",
  exit: "M14 4.5H5.5v15H14M10 12h10.5M17 8.5l3.5 3.5-3.5 3.5",
  search: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.3 15.3 20.5 20.5",
  plus: "M12 5v14M5 12h14",
  upload: "M12 16V5M7.5 9.5 12 5l4.5 4.5M4.5 16v3.5h15V16",
  left: "M19.5 12h-15M10.5 6l-6 6 6 6",
  right: "M4.5 12h15M13.5 6l6 6-6 6",
  up: "M12 19.5v-15M6 10.5l6-6 6 6",
  down: "M12 4.5v15M6 13.5l6 6 6-6",
  chevron: "M6 9.5l6 6 6-6",
  close: "M6 6l12 12M18 6 6 18",
  check: "M4.5 12.5l5 5L19.5 7",
  undo: "M8 5 4 9l4 4M4.5 9H14a5.5 5.5 0 0 1 0 11h-4",
  eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM12 14.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6Z",
  sound: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11",
  print: "M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z",
  walk: "M4.5 20.5 9.5 4h5l5 16.5M12 4v3M12 11v3M12 18v2.5",
  pencil: "M4.5 19.5l1-4.5L16 4.5l3.5 3.5L9 18.5zM13.5 7l3.5 3.5",
  trash: "M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 12.5h9l1-12.5M10.5 11v5M13.5 11v5",
  calendar: "M4 6h16v14H4zM4 10.5h16M8.5 3.5v4M15.5 3.5v4",
  clock: "M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17ZM12 7.5V12l3 2",
} as const;

export type IconName = keyof typeof PATHS;

export default function Icon({ name, className = "h-5 w-5" }: { name: IconName; className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
