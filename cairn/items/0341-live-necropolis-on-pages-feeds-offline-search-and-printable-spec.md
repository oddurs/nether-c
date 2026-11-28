---
id: 341
uid: 38e1e3b2-588d-4fef-884c-2d2bbd7b3731
title: Live Necropolis on Pages, feeds, offline search, and printable spec
type: feature
status: buried
created: 2026-11-28
updated: 2026-11-28
closed_at: 2026-11-28
priority: p1
effort: m
stratum: '0'
area: site/,web/necropolis/,.github/workflows/pages.yml,tests/
proof: 'scripts/task site:check, tests/links/run (Atom 1.0 feed.xml, sitemap.xml, robots.txt, search-index.json, unique spec/all.html IDs, Pages staging), tests/css/run, tests/contrast/run, tests/font/run (140 glyphs, 0 spare), scripts/task wasm, scripts/task browser:check (search JS on/off, spec/all.html, Necropolis guided examples and #src= hash), and full scripts/task check exit 0'
---

## Problem

## Proposal

## Starting point and non-goals

Name existing implementation/tests; distinguish missing work from work already delivered.

## Delivery steps and dependencies

1. Resolve specification changes first, in their own PR.
2. Implement the smallest slice; name the paths and prerequisite items.
3. Verify success, failure and boundary behavior.

## Which stratum does this reach?

## Acceptance criteria

- [ ]

## Evidence to close

Set `proof` to the observable gate. Record the tested commit, exact checks and
remaining limits here. Human or elapsed-time evidence cannot be replaced by CI.

## 2026-11-28

Added deterministic site/feed.xml (Atom 1.0 from CHANGELOG.md), site/sitemap.xml, site/robots.txt, single-page printable site/spec/all.html with unique prefixed IDs and print page breaks, and zero-dependency offline site/search.html + site/search-index.json (252 indexed headings, JS-off static fallback and JS-on instant search). Staged web/necropolis with compiled nether.wasm into _site/necropolis/ in .github/workflows/pages.yml, added four one-click guided examples and base64url #src= shareable links in web/necropolis/, updated site/src/index.html, site/template.html, 404.html, and CLAUDE.md, and extended tests/links/run and tests/necropolis/browser.mjs.
