---
id: 339
uid: f92abbfb-e4a9-4d9c-9592-f36a9e65afe5
title: Editor grammars, shell completions, man page, and release packaging
type: feature
status: buried
created: 2026-11-28
updated: 2026-11-28
closed_at: 2026-11-28
priority: p1
effort: m
stratum: '0'
area: tools,.github/workflows,CITATION.cff,.decay-ceiling
proof: JSON/regex validation of tools/editors/nether.tmLanguage.json, bash -n tools/completions/nether.bash, fish -n tools/completions/nether.fish, groff -man -Tutf8 -z -w all tools/man/nether.1 (0 warnings), Vim syntax group verification, deterministic release archive layout test, and full scripts/task check exit 0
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

Added Vim ftdetect/syntax (tools/vim/ftdetect/nether.vim, tools/vim/syntax/nether.vim) and updated tools/vim/README.md; added TextMate grammar and docs (tools/editors/nether.tmLanguage.json, tools/editors/README.md); added bash/zsh/fish completions and docs matching crates/nether-cli rites, flags, and §9.1 capabilities (tools/completions/); added troff man page (tools/man/nether.1); bundled man/nether.1 and completions/* in .github/workflows/release.yml Archive it step; added CITATION.cff (CFF 1.2.0, 0.3.0, Unlicense); lowered .decay-ceiling from 17335 to 17328. Verified: JSON + regex compile on nether.tmLanguage.json, bash -n and runtime completion checks on nether.bash, fish -n on nether.fish, groff -man -Tutf8 -z -w all tools/man/nether.1 (0 warnings), Vim headless syntax group check across all §03 lexical classes, deterministic release tar layout check, and full scripts/task check.
