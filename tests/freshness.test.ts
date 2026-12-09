import test from "node:test";
import assert from "node:assert/strict";
import { freshnessSeconds, parseCacheControl } from "../src/headers.ts";

test("age header reduces remaining freshness", () => {
  const policy = parseCacheControl("max-age=300, s-maxage=120");
  assert.equal(freshnessSeconds(policy, 20), 100);
});

test("stale responses clamp to zero", () => {
  const policy = parseCacheControl("max-age=30");
  assert.equal(freshnessSeconds(policy, 30), 0);
  assert.equal(freshnessSeconds(policy, 90), 0);
});

test("no-store wins over max-age", () => {
  const policy = parseCacheControl("max-age=600, no-store");
  assert.equal(freshnessSeconds(policy, 0), 0);
});
