export function isRenderableMediaUrl(value: string | null | undefined): value is string {
  if (!value) return false;
  const url = value.trim();
  if (!url) return false;
  return (
    url.startsWith("data:") ||
    url.startsWith("blob:") ||
    url.startsWith("/") ||
    /^https?:\/\//i.test(url)
  );
}

export function pickRenderableMediaUrl(...values: Array<string | null | undefined>): string | null {
  for (const value of values) {
    if (isRenderableMediaUrl(value)) return value;
  }
  return null;
}
