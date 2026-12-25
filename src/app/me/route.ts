import { NextResponse, type NextRequest } from "next/server";
import { getViewer } from "@/modules/auth/viewer";

export async function GET(request: NextRequest) {
  const viewer = await getViewer();
  const response = NextResponse.redirect(new URL(viewer ? `/members/${viewer.handle}` : "/sign-in", request.url));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
