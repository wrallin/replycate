const glyphs: Record<string, string> = {
  settings: "M3 7h9m4 0h5M3 17h3m4 0h11 M16 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM10 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z",
  connect: "m10 13 4-4 M8 15l-1 1a3.5 3.5 0 0 1-5-5l4-4a3.5 3.5 0 0 1 5 0 M13 17a3.5 3.5 0 0 0 5 0l4-4a3.5 3.5 0 0 0-5-5l-1 1",
  chat: "M21 11a8.5 8.5 0 0 1-9 8.5 10 10 0 0 1-4-.8l-5 1.6 1.5-4.4A8 8 0 0 1 3 11a9 8.5 0 0 1 18 0Z",
  bug: "m8 3 2 2m6-2-2 2 M9 7a3 3 0 0 1 6 0v1H9z M6 13a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2a6 6 0 0 1-12 0z M12 12v9 M3 8l3 3m12 0 3-3 M3 14h3m12 0h3 M3 20l4-3m10 0 4 3",
  folder: "M3 7V5a1 1 0 0 1 1-1h5l2.5 3H20a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 15l6 6",
  x: "m6 6 12 12 M18 6 6 18", plus: "M12 5v14 M5 12h14",
  "arrow-up": "M12 20V4m-7 7 7-7 7 7",
  "arrow-up-right": "M6 18 18 6 M8 6h10v10",
  grid: "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z",
  logout: "M10 4H5v16h5 M9 12h11m-4-4 4 4-4 4",
  "chevron-right": "m9 5 7 7-7 7",
  "chevron-down": "m5 9 7 7 7-7", menu: "M3 6h18 M3 12h18 M3 18h18",
  more: "M4 12h.1m7.9 0h.1m7.9 0h.1", file: "M6 3h8l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM14 3v6h5 M8.5 13h7 M8.5 16h5",
  upload: "M12 15V3m-5 5 5-5 5 5 M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4",
  history: "M3 10a9 9 0 1 1 2 8 M3 4v6h6 M12 7v5l3 2",
  archive: "M3 4h18v4H3z M5 8v12h14V8 M9 12h6",
  copy: "M8 8h12v13H8z M16 5V3H3v13h2", check: "m4 12 5 5L20 6",
  trash: "M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7",
  layers: "m3 8 9-5 9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z M12 7v5l3 2",
  help: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3h.01",
};
export function Icon({ name, size = 18, className }: { name: string; size?: number; className?: string }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === "more" ? 3.5 : 1.65} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}><path d={glyphs[name]} /></svg>;
}

