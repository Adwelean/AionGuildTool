import { NextRequest } from "next/server";
import { handlers } from "@/lib/auth";

function getFirstHeaderValue(value: string | null): string | null {
  if (!value) return null;
  const first = value.split(",")[0]?.trim();
  return first ? first : null;
}

function resolveTrustedOrigin(request: NextRequest): string | null {
  // NextAuth v5 route handlers ignore x-forwarded-host when AUTH_URL is unset,
  // falling back to Next.js standalone's bind origin (e.g. 0.0.0.0:3000).
  if (process.env.AUTH_URL || process.env.NEXTAUTH_URL) {
    return null;
  }

  if (process.env.AUTH_TRUST_HOST !== "true") {
    return null;
  }

  const forwardedHost =
    getFirstHeaderValue(request.headers.get("x-forwarded-host")) ??
    getFirstHeaderValue(request.headers.get("host"));

  if (!forwardedHost || /[\s/\\@?#]/.test(forwardedHost)) {
    return null;
  }

  const rawProto = getFirstHeaderValue(request.headers.get("x-forwarded-proto"));
  const protocol =
    rawProto === "http" || rawProto === "https"
      ? rawProto
      : request.nextUrl.protocol === "http:"
        ? "http"
        : "https";

  try {
    const parsed = new URL(`${protocol}://${forwardedHost}`);
    if (parsed.host.toLowerCase() !== forwardedHost.toLowerCase()) {
      return null;
    }
    if (parsed.hostname === "0.0.0.0") {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

function withForwardedOrigin(request: NextRequest): NextRequest {
  const trustedOrigin = resolveTrustedOrigin(request);
  if (!trustedOrigin || request.nextUrl.origin === trustedOrigin) {
    return request;
  }

  const targetUrl = new URL(
    `${request.nextUrl.pathname}${request.nextUrl.search}`,
    trustedOrigin,
  );
  return new NextRequest(targetUrl, request);
}

export async function GET(request: NextRequest) {
  return handlers.GET(withForwardedOrigin(request));
}

export async function POST(request: NextRequest) {
  return handlers.POST(withForwardedOrigin(request));
}
