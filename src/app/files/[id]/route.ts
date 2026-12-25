import { NextResponse, type NextRequest } from "next/server";
import { uuid } from "@/lib/forms";
import { memberDb } from "@/lib/supabase/server";

// Looks the file up as the caller, so the contribution's access rules apply, then hands
// over a link that works for one minute.
export async function GET(_: NextRequest, { params }: RouteContext<"/files/[id]">) {
  const { id } = await params;
  const missing = new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "private, no-store" } });
  if (!uuid.test(id)) return missing;
  const db = await memberDb();
  const { data: file } = await db.from("attachments").select("storage_path, filename").eq("id", id).maybeSingle();
  if (!file) return missing;
  const { data } = await db.storage.from("attachments").createSignedUrl(file.storage_path, 60, { download: file.filename });
  if (!data) return missing;
  const response = NextResponse.redirect(data.signedUrl);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
