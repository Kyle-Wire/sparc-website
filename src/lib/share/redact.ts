/** /s/<token>[/...] -> /s/[link][/...], in a full URL or a path. Pure, tested in share.test.ts. */
export function redactShareUrl(url: string): string {
  return url.replace(/\/s\/[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{24}/g, "/s/[link]");
}
