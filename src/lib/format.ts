const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kathmandu" });
const minute = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kathmandu",
});
const graphemes = new Intl.Segmenter("ne", { granularity: "grapheme" });

export const formatDay = (iso: string) => day.format(new Date(iso));
export const formatTime = (iso: string) => minute.format(new Date(iso));
/** Marks text that is mostly Nepali, so it gets the right spacing and is read aloud correctly. */
export const langOf = (text: string) => ((text.match(/[\u0900-\u097f]/g)?.length ?? 0) * 2 > text.replace(/\s/g, "").length ? "ne" : undefined);
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** First letter as a reader sees it, so Devanagari vowel signs stay attached. */
export const initial = (name: string) => [...graphemes.segment(name.trim())][0]?.segment.toUpperCase() ?? "";
export const fileSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
export const devanagariNumber = (n: number) => String(n).replace(/\d/g, (d) => String.fromCharCode(0x966 + Number(d)));
export const href = (c: { id: string; type: string }) => (c.type === "project" ? `/projects/${c.id}` : `/c/${c.id}`);
