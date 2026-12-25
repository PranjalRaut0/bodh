export type ActionState = { ok?: true; error?: string; message?: string } | null;

export const text = (data: FormData, name: string) => {
  const value = data.get(name);
  return typeof value === "string" ? value.replace(/\r\n/g, "\n").trim() : "";
};
export const lines = (data: FormData, name: string) => text(data, name).split("\n").map((v) => v.trim()).filter(Boolean);
export const commas = (data: FormData, name: string) =>
  [...new Set(text(data, name).split(/[,،]/).map((v) => v.trim()).filter(Boolean))];
export const all = (data: FormData, name: string) => data.getAll(name).filter((v): v is string => typeof v === "string");

/** Accepts "example.org" as well as a full address. Anything that is not http(s) is dropped. */
export const link = (value: string) => {
  if (!value) return "";
  const url = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
  return /^https?:\/\/\S+$/i.test(url) ? url : "";
};

export const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Messages raised by our own database functions are written for people; the rest are not. */
export const friendly = (error: { message: string; code?: string }) =>
  /violates|permission denied|invalid input|syntax|JWT|fetch failed/i.test(error.message)
    ? error.code === "23514" || error.code === "22P02"
      ? "One of the fields is too long or not valid."
      : "That could not be saved. Check the form and try again."
    : `${error.message}.`.replace(/\.\.$/, ".");

export const safeNext = (value: string) => (/^\/(?![/\\])/.test(value) ? value : "/home");
