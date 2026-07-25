import { readFileSync } from "node:fs";
import { request as httpsRequest } from "node:https";
import { request as httpRequest } from "node:http";
import { pathToFileURL, URL } from "node:url";
import { freshnessSeconds, parseCacheControl, readValidators } from "./headers.ts";
import { formatHeader, formatRow, summarize, type ProbeRow } from "./report.ts";

export type CliOptions = {
  file: string;
  method: "HEAD" | "GET";
  timeoutMs: number;
  concurrency: number;
  json: boolean;
};

export function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    file: "",
    method: "HEAD",
    timeoutMs: 5000,
    concurrency: 4,
    json: false,
  };
  const positional: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--json") {
      options.json = true;
    } else if (arg === "--method") {
      const value = argv[index + 1];
      if (value !== "HEAD" && value !== "GET") throw new Error("--method expects HEAD or GET");
      options.method = value;
      index += 1;
    } else if (arg === "--timeout") {
      const value = Number.parseInt(argv[index + 1] ?? "", 10);
      if (!Number.isInteger(value) || value <= 0) throw new Error("--timeout expects a positive integer");
      options.timeoutMs = value;
      index += 1;
    } else if (arg === "--concurrency") {
      const value = Number.parseInt(argv[index + 1] ?? "", 10);
      if (!Number.isInteger(value) || value < 1 || value > 32) throw new Error("--concurrency expects 1..32");
      options.concurrency = value;
      index += 1;
    } else if (arg.startsWith("--")) {
      throw new Error(`unknown flag: ${arg}`);
    } else {
      positional.push(arg);
    }
  }
  if (positional.length !== 1) throw new Error("usage: cacheprobe <urls.txt> [--method HEAD]");
  options.file = positional[0];
  return options;
}

export function loadUrls(file: string): string[] {
  return readFileSync(file, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"));
}

export function probe(url: string, method: "HEAD" | "GET", timeoutMs: number): Promise<ProbeRow> {
  return new Promise((resolve, reject) => {
    const target = new URL(url);
    const send = target.protocol === "http:" ? httpRequest : httpsRequest;
    const req = send(target, { method, headers: { "user-agent": "cacheprobe/0.1" } }, (res) => {
      const headers = res.headers;
      const policy = parseCacheControl(headers["cache-control"]);
      const age = Number.parseInt(String(headers["age"] ?? "0"), 10);
      const ageSeconds = Number.isFinite(age) && age > 0 ? age : 0;
      res.resume();
      resolve({
        url,
        status: res.statusCode ?? 0,
        policy,
        validators: readValidators(headers),
        ageSeconds,
        freshness: freshnessSeconds(policy, ageSeconds),
      });
    });
    req.setTimeout(timeoutMs, () => req.destroy(new Error(`timeout after ${timeoutMs}ms`)));
    req.on("error", reject);
    req.end();
  });
}

export async function run(argv: string[]): Promise<number> {
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    console.error((error as Error).message);
    return 2;
  }
  const urls = loadUrls(options.file);
  const rows: ProbeRow[] = [];
  for (let start = 0; start < urls.length; start += options.concurrency) {
    const batch = urls.slice(start, start + options.concurrency);
    const settled = await Promise.allSettled(
      batch.map((url) => probe(url, options.method, options.timeoutMs)),
    );
    for (const outcome of settled) {
      if (outcome.status === "fulfilled") rows.push(outcome.value);
      else console.error(`probe failed: ${(outcome.reason as Error).message}`);
    }
  }
  if (options.json) {
    console.log(JSON.stringify(rows, null, 2));
  } else {
    console.log(formatHeader());
    for (const row of rows) console.log(formatRow(row));
    console.error(summarize(rows));
  }
  return rows.length > 0 ? 0 : 1;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
