const glyphs: Record<string, string> = {
  chat: "M21 11a8.5 8.5 0 0 1-9 8.5 10 10 0 0 1-4-.8l-5 1.6 1.5-4.4A8 8 0 0 1 3 11a9 8.5 0 0 1 18 0Z",
  folder: "M3 7V5a1 1 0 0 1 1-1h5l2.5 3H20a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z",
  library: "M3.5 4.5h3v15h-3z M10 4.5h3v15h-3z M15.5 6l3-1 3.5 14-3 1z",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 15l6 6",
  x: "m6 6 12 12 M18 6 6 18", plus: "M12 5v14 M5 12h14",
  "arrow-right": "M4 12h15m-6-6 6 6-6 6", "arrow-up": "M12 20V4m-7 7 7-7 7 7",
  "chevron-right": "m9 5 7 7-7 7",
  "chevron-down": "m5 9 7 7 7-7", menu: "M3 6h18 M3 12h18 M3 18h18",
  more: "M4 12h.1m7.9 0h.1m7.9 0h.1", file: "M6 3h8l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM14 3v6h5 M8.5 13h7 M8.5 16h5",
  upload: "M12 15V3m-5 5 5-5 5 5 M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4",
  history: "M3 10a9 9 0 1 1 2 8 M3 4v6h6 M12 7v5l3 2",
  archive: "M3 4h18v4H3z M5 8v12h14V8 M9 12h6",
  copy: "M8 8h12v13H8z M16 5V3H3v13h2", check: "m4 12 5 5L20 6",
  pencil: "m4 16-1 5 5-1L20 8l-4-4Z M13 7l4 4",
  trash: "M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7",
  layers: "m3 8 9-5 9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z M12 7v5l3 2",
  help: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3h.01",
};
export function Icon({ name, size = 18, className }: { name: string; size?: number; className?: string }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === "more" ? 3.5 : 1.65} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}><path d={glyphs[name]} /></svg>;
}

export function BrandMark() {
  return <svg aria-hidden="true" width="33" height="32" viewBox="0 0 36 34" fill="currentColor"><path d="m2 27 13-22h6L8 27zm11 0 10-17 4 7-6 10zm12 0 4-7 4 7z"/></svg>;
}
