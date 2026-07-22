export type CachePolicy = {
  maxAge: number | null;
  sMaxAge: number | null;
  noStore: boolean;
  noCache: boolean;
  mustRevalidate: boolean;
  staleWhileRevalidate: number | null;
};

export type Validators = {
  etag: string | null;
  lastModified: string | null;
};

const NUMERIC = new Set(["max-age", "s-maxage", "stale-while-revalidate"]);

export function splitDirectives(header: string | string[] | undefined): string[] {
  if (header === undefined) return [];
  const raw = Array.isArray(header) ? header.join(",") : header;
  return raw
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

export function parseCacheControl(header: string | string[] | undefined): CachePolicy {
  const policy: CachePolicy = {
    maxAge: null,
    sMaxAge: null,
    noStore: false,
    noCache: false,
    mustRevalidate: false,
    staleWhileRevalidate: null,
  };
  for (const directive of splitDirectives(header)) {
    const eq = directive.indexOf("=");
    const name = (eq === -1 ? directive : directive.slice(0, eq)).trim().toLowerCase();
    const value = eq === -1 ? "" : directive.slice(eq + 1).trim().replace(/^"|"$/g, "");
    if (NUMERIC.has(name)) {
      const parsed = Number.parseInt(value, 10);
      if (!Number.isFinite(parsed) || parsed < 0) continue;
      if (name === "max-age") policy.maxAge = parsed;
      if (name === "s-maxage") policy.sMaxAge = parsed;
      if (name === "stale-while-revalidate") policy.staleWhileRevalidate = parsed;
      continue;
    }
    if (name === "no-store") policy.noStore = true;
    if (name === "no-cache") policy.noCache = true;
    if (name === "must-revalidate") policy.mustRevalidate = true;
  }
  return policy;
}

export function readValidators(headers: Record<string, string | string[] | undefined>): Validators {
  const etag = headers["etag"];
  const lastModified = headers["last-modified"];
  return {
    etag: typeof etag === "string" ? etag : null,
    lastModified: typeof lastModified === "string" ? lastModified : null,
  };
}

export function freshnessSeconds(policy: CachePolicy, ageSeconds: number): number | null {
  if (policy.noStore || policy.noCache) return 0;
  const ttl = policy.sMaxAge ?? policy.maxAge;
  if (ttl === null) return null;
  return Math.max(0, ttl - Math.max(0, ageSeconds));
}
