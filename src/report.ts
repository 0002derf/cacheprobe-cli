import type { CachePolicy, Validators } from "./headers.ts";

export type ProbeRow = {
  url: string;
  status: number;
  policy: CachePolicy;
  validators: Validators;
  ageSeconds: number;
  freshness: number | null;
};

const COLUMNS = ["status", "freshness", "etag", "flags", "url"];

export function formatHeader(): string {
  return COLUMNS.join("\t");
}

export function formatRow(row: ProbeRow): string {
  const ttl = row.freshness === null ? "-" : `${row.freshness}s`;
  const etag = row.validators.etag === null ? "-" : row.validators.etag;
  const flags = [
    row.policy.noStore ? "no-store" : "",
    row.policy.noCache ? "no-cache" : "",
    row.policy.mustRevalidate ? "must-revalidate" : "",
  ].filter((flag) => flag.length > 0);
  return [row.status, ttl, etag, flags.join("|") || "-", row.url].join("\t");
}

export function summarize(rows: ProbeRow[]): string {
  const cacheable = rows.filter((row) => row.freshness !== null && row.freshness > 0).length;
  const withValidators = rows.filter(
    (row) => row.validators.etag !== null || row.validators.lastModified !== null,
  ).length;
  return `${rows.length} urls, ${cacheable} cacheable, ${withValidators} with validators`;
}
