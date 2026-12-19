import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";
import { authRequest, limitResponse, RateLimitError } from "@/lib/auth-rate-limit";

export const runtime = "nodejs";

const handlers = toNextJsHandler(auth);
function unavailable() {
  return Response.json(
    { code: "AUTH_UNAVAILABLE", message: "Authentication is temporarily unavailable." },
    { status: 500, headers: { "Cache-Control": "no-store" } },
  );
}

// Preserve Better Auth's cookies, origin/CSRF checks, and ordinary auth errors.
// Unexpected failures never expose adapter details, stack traces, or credentials.
async function handle(request: Request) {
  try {
    const response = await handlers[request.method === "GET" ? "GET" : "POST"](authRequest(request));
    if (response.status === 503) return limitResponse(new RateLimitError(2, 503));
    if (response.status === 429) {
      const seconds = Number(response.headers.get("X-Retry-After") ?? response.headers.get("Retry-After"));
      return limitResponse(new RateLimitError(Number.isSafeInteger(seconds) && seconds > 0 ? seconds : 10));
    }
    if (response.status >= 500) return unavailable();
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    if (error instanceof RateLimitError) return limitResponse(error);
    return unavailable();
  }
}

export const GET = handle;
export const POST = handle;
