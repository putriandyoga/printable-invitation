import { NextResponse, type NextRequest } from "next/server";
import { guardApi } from "@/server/apiGuard";

// "Proxy" is the Next.js 16 name for middleware. It guards every /api request.
export function proxy(req: NextRequest) {
  return guardApi(req) ?? NextResponse.next();
}

export const config = { matcher: ["/api/:path*"] };
