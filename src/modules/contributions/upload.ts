import { upload } from "@/config/site";
import { finishUpload, startUpload } from "./actions";

const byExtension: Record<string, string> = { csv: "text/csv", txt: "text/plain", zip: "application/zip", pdf: "application/pdf" };

/** Returns a message if a file cannot be sent, before anything is saved. */
export function checkFiles(files: File[]) {
  for (const file of files) {
    if (file.size > upload.maxBytes) return `${file.name} is larger than 10 MB.`;
    if (!upload.types.includes(typeOf(file))) return `${file.name} is not a PDF, image, CSV, text or zip file.`;
  }
}
// Some systems report CSV as a spreadsheet type, or no type at all.
const typeOf = (file: File) => byExtension[file.name.split(".").pop()?.toLowerCase() ?? ""] ?? file.type;

export async function uploadFiles(id: string, files: File[]) {
  for (const file of files) {
    const type = typeOf(file);
    const start = await startUpload(id, file.name, file.size, type);
    if (start.error !== undefined) return start.error;
    const response = await fetch(start.url, { method: "PUT", body: file, headers: { "Content-Type": type } }).catch(() => null);
    if (!response?.ok) return `${file.name} could not be uploaded. Check your connection and try again.`;
    const end = await finishUpload(id, start.path, file.name);
    if (end?.error) return end.error;
  }
}
