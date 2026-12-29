/**
 * The public website prerenders its hub pages and one static page per article, news item,
 * course and study.
 * When that content changes, ask the host to rebuild the site by calling a
 * deploy hook (e.g. a Vercel Deploy Hook URL in SITE_REBUILD_HOOK_URL).
 * Failures are logged and never block the CMS request.
 */
const SITE_CONTENT_MODELS = new Set(["article", "news", "articleCategory", "hub", "hubProgram"]);

export function affectsSite(model: string): boolean {
  return SITE_CONTENT_MODELS.has(model);
}

export async function requestSiteRebuild(reason: string): Promise<void> {
  const hook = process.env.SITE_REBUILD_HOOK_URL;
  if (!hook) return;
  try {
    const res = await fetch(hook, { method: "POST", signal: AbortSignal.timeout(4000) });
    if (!res.ok) console.warn(`Site rebuild hook returned ${res.status} (${reason})`);
  } catch (error) {
    console.warn(`Site rebuild hook failed (${reason}):`, error instanceof Error ? error.message : error);
  }
}
