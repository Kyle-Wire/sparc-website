// "Nature on the lot" is built but not public. It is off unless the server
// environment says NATURE_PROFILE=1 (Vercel: Project settings, Environment
// variables). Off means every nature route answers 404 and no tab, link or
// sitemap entry points at it. To launch: set the variable and redeploy.

export function natureEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.NATURE_PROFILE === "1";
}
