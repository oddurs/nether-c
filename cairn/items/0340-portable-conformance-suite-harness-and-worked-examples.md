---
id: 340
uid: 7b9567c4-495f-4d7b-826a-310bdbd80c3d
title: Portable conformance suite harness and worked examples
type: feature
status: buried
created: 2026-11-28
updated: 2026-11-28
closed_at: 2026-11-28
priority: p1
effort: m
stratum: '0'
area: conformance/,examples/,scripts/task
part_of:
- 105
proof: python3 conformance/run passes 57 frozen §7.1/§7.3.1 encoding vectors, 9 portable CLI cases, and 4 worked examples under scripts/task test; full scripts/task check exits 0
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

Added portable conformance suite (conformance/README.md, conformance/vectors/encoding.json, 9 black-box cases in conformance/cases/, zero-dep conformance/run --bin), four worked examples (examples/{README.md,hello-deposit.nc,two-worlds-config.nc,graft-pipeline.nc,orpheus-boundary.nc}), and scripts/task conformance + editor grammar JSON / bash completion syntax checks inside scripts/task test. Left 0105 descending until an independently written second implementation passes the suite.
