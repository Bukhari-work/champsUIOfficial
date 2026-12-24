import { createHash, timingSafeEqual } from "node:crypto";

export interface RebuildSettings {
  secret?: string;
  hookUrl?: string;
}

const digest = (value: string) => createHash("sha256").update(value).digest();

// Vercel's scheduler sends CRON_SECRET as a bearer token. Without a match nobody
// can start a build, and the private deploy hook never appears in a response.
export async function handleRebuild(
  request: Request,
  { secret, hookUrl }: RebuildSettings,
  send: typeof fetch = fetch,
): Promise<Response> {
  const reply = (status: number, result: string) =>
    Response.json(
      { result },
      { status, headers: { "cache-control": "no-store" } },
    );
  const token = request.headers.get("authorization") ?? "";
  if (!secret || !timingSafeEqual(digest(token), digest(`Bearer ${secret}`)))
    return reply(401, "UNAUTHORIZED");
  if (!hookUrl) return reply(503, "NOT_CONFIGURED");
  try {
    const response = await send(hookUrl, {
      method: "POST",
      signal: AbortSignal.timeout(20_000),
    });
    return response.ok ? reply(200, "STARTED") : reply(502, "HOOK_FAILED");
  } catch {
    return reply(502, "HOOK_FAILED");
  }
}
