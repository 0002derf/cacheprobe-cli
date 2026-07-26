import test from "node:test";
import assert from "node:assert/strict";
import { freshnessSeconds, parseCacheControl, readValidators } from "../src/headers.ts";
import { parseArgs } from "../src/cacheprobe.ts";
import { formatRow, summarize, type ProbeRow } from "../src/report.ts";

test("parses max-age and boolean flags", () => {
  const policy = parseCacheControl("public, max-age=600, must-revalidate");
  assert.equal(policy.maxAge, 600);
  assert.equal(policy.mustRevalidate, true);
  assert.equal(policy.noStore, false);
});

test("handles repeated headers and quoted values", () => {
  const policy = parseCacheControl(['s-maxage="120"', "no-store"]);
  assert.equal(policy.sMaxAge, 120);
  assert.equal(policy.noStore, true);
});

test("ignores malformed numeric directives", () => {
  const policy = parseCacheControl("max-age=abc, stale-while-revalidate=30");
  assert.equal(policy.maxAge, null);
  assert.equal(policy.staleWhileRevalidate, 30);
});

test("freshness subtracts age from ttl", () => {
  const policy = parseCacheControl("max-age=100");
  assert.equal(freshnessSeconds(policy, 40), 60);
  assert.equal(freshnessSeconds(policy, 400), 0);
});

test("no-cache forces zero freshness", () => {
  const policy = parseCacheControl("max-age=100, no-cache");
  assert.equal(freshnessSeconds(policy, 0), 0);
});

test("missing cache-control yields null ttl", () => {
  assert.equal(freshnessSeconds(parseCacheControl(undefined), 0), null);
});

test("reads validators from response headers", () => {
  const validators = readValidators({
    etag: 'W/"7a1"',
    "last-modified": "Wed, 21 Oct 2015 07:28:00 GMT",
  });
  assert.equal(validators.etag, 'W/"7a1"');
  assert.match(validators.lastModified ?? "", /2015/);
});

test("cli defaults to HEAD with concurrency four", () => {
  const options = parseArgs(["urls.txt"]);
  assert.equal(options.method, "HEAD");
  assert.equal(options.concurrency, 4);
  assert.equal(options.json, false);
});

test("cli rejects unknown flags", () => {
  assert.throws(() => parseArgs(["urls.txt", "--follow"]), /unknown flag/);
});

test("cli requires exactly one url file", () => {
  assert.throws(() => parseArgs([]), /usage/);
});

test("row formatting keeps tab separated columns", () => {
  const row: ProbeRow = {
    url: "https://probe.test/a",
    status: 200,
    policy: parseCacheControl("max-age=60"),
    validators: { etag: '"abc"', lastModified: null },
    ageSeconds: 0,
    freshness: 60,
  };
  assert.equal(formatRow(row), '200\t60s\t"abc"\t-\thttps://probe.test/a');
  assert.match(summarize([row]), /1 urls, 1 cacheable, 1 with validators/);
});
