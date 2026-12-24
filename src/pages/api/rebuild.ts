import type { APIRoute } from "astro";
import { getSecret } from "astro:env/server";
import { handleRebuild } from "../../server/rebuild.ts";

export const prerender = false;

// Called by the schedule in vercel.json, just after midnight in Jakarta.
export const GET: APIRoute = async ({ request }) => {
  const response = await handleRebuild(request, {
    secret: getSecret("CRON_SECRET"),
    hookUrl: getSecret("DEPLOY_HOOK_URL"),
  });
  if (response.status >= 500)
    console.error("daily_rebuild_failed", response.status);
  return response;
};
