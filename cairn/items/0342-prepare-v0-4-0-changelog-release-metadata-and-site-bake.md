---
id: 342
uid: ee014ce8-e877-49f9-83c7-143c4660cd82
title: Prepare v0.4.0 changelog, release metadata, and site bake
type: chore
status: buried
created: 2026-11-29
updated: 2026-11-29
closed_at: 2026-11-29
priority: p2
area: docs
proof: scripts/notes v0.4.0 succeeds and scripts/task check passes
---

## Starting point and scope

Promote the eleven merged PRs since `v0.3.0` (`#311` through `#321`) into the
`[0.4.0] - 2026-11-29` release section in `CHANGELOG.md`, update `SECURITY.md`,
`CITATION.cff`, `tools/man/nether.1`, and `tests/notes/run`, and re-bake the
site so `site/releases.html`, `site/feed.xml`, `site/search-index.json`, and
all page headers match `v0.4.0`.

## Steps and prerequisites

1. Add `## [0.4.0] - 2026-11-29` to `CHANGELOG.md`.
2. Update `SECURITY.md`, `CITATION.cff`, `tools/man/nether.1`, and `tests/notes/run`.
3. Run `scripts/task site` and `scripts/task check`.

## Acceptance and evidence

- [x] `scripts/notes v0.4.0` prints the `0.4.0` release notes and exits 0.
- [x] `scripts/task check` exits 0 across all Rust, site, font, contrast, links, conformance, wasm, browser, decay, and cairn gates.
