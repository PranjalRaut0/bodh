import type { NextRequest } from "next/server";
import { getViewer } from "@/modules/auth/viewer";
import { memberDb } from "@/lib/supabase/server";

// Suggestions for the "invite someone" box.
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.slice(0, 60).trim() ?? "";
  const headers = { "Cache-Control": "private, no-store" };
  const viewer = await getViewer();
  if (!viewer || q.length < 2) return Response.json([], { status: viewer ? 200 : 401, headers });
  const { data } = await (await memberDb()).rpc("search_members", { p_q: q, p_limit: 6 });
  return Response.json(
    (data ?? []).filter((m) => m.handle !== viewer.handle).map(({ handle, name }) => ({ handle, name })), { headers });
}
