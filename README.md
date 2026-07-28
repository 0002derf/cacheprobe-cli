# cacheprobe-cli

Probe HTTP cache headers for a list of URLs. Reads one URL per line, skips blanks and `#` comments, and reports freshness plus validators.

Requires Node 22 with type stripping enabled.

## Quick start

```sh
node --experimental-strip-types src/cacheprobe.ts urls.txt --method HEAD
```

`urls.txt`:

```
https://httpbin.org/cache/60
https://www.iana.org/domains/reserved
```

Output:

```
status  freshness  etag      flags       url
200     60s        "cb-60"   -           https://httpbin.org/cache/60
200     -          -         no-store    https://www.iana.org/domains/reserved
2 urls, 1 cacheable, 1 with validators
```

## Flags

| flag | default | meaning |
| --- | --- | --- |
| `--method` | `HEAD` | request method, `HEAD` or `GET` |
| `--timeout` | `5000` | per-request timeout in milliseconds |
| `--concurrency` | `4` | parallel requests, range 1..32 |
| `--json` | off | print probe rows as JSON instead of a table |

Exit codes: `0` when at least one probe succeeded, `1` when every probe failed, `2` on bad usage.

## Reading the report

- `freshness` uses `s-maxage` when present, otherwise `max-age`, minus the `Age` header.
- `-` means the header was missing or the response carries no freshness lifetime.
- `no-store` and `no-cache` both collapse freshness to `0s`.
- Validators are printed as received, weak `W/` tags included.

## Tests

```sh
node --experimental-strip-types --test tests/
```

Source: https://github.com/0002derf/cacheprobe-cli
