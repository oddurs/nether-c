# Worked examples

Four small Nether C programs showing burial, exhumation, grafting, and the
Orpheus rule. Nothing here runs; every program is buried into a ledger and read
back with `nether lamp`.

Every example is checked on every `scripts/task test` via
[`conformance/run`](../conformance/run).

## 1. Pure burial and deposits (`hello-deposit.nc`)

Depth 0, zero holes. Bare expression statements deposit values into the trace;
nothing prints until you carry a lamp down.

```sh
nether bury examples/hello-deposit.nc
nether lamp <cairn>
nether strata <cairn>
```

## 2. Two worlds from one burial (`two-worlds-config.nc`)

Bury once to leave a single stratum-2 hole (`env("ENV")`), then exhume that
same base trace against two declared environments. Both sealed traces keep
their own cairns and replay offline with zero capabilities.

```sh
nether bury examples/two-worlds-config.nc

nether exhume <base> --grant env --declare ENV=staging --clock 0 --target x86_64-unknown-linux-gnu
nether exhume <base> --grant env --declare ENV=prod    --clock 0 --target x86_64-unknown-linux-gnu
nether exhume <base> --grant env --declare ENV=        --clock 0 --target x86_64-unknown-linux-gnu

nether lamp <staging-cairn>
nether lamp <prod-cairn>
nether exhume <prod-cairn> --replay
```

Passing `--declare ENV=` declares `ENV` as unset: `env("ENV")` returns
`refused(absent)` and the program falls back to `dev` instead of collapsing.

## 3. Incremental re-burial (`graft-pipeline.nc`)

The header is pure and deposits during the first burial. The payload waits on
`read("payload.txt")` at stratum 3. Substituting another ledger value for that
hole with `nether graft` reuses every unchanged node and reaches the exact same
cairn as exhuming against a disk holding that value.

```sh
printf 'release-v1' > payload.txt
nether bury examples/graft-pipeline.nc --json     # note trace <base> and hole <hole>
nether exhume <base> --grant disk --root . --json

printf 'release-v2' > payload.txt
nether exhume <base> --grant disk --root . --json # note answer <ans-v2> and sealed <v2>

nether graft <base> --replace <hole> --with <ans-v2>
nether lamp <v2>
```

## 4. The Orpheus rule (`orpheus-boundary.nc`)

Fetches `API_KEY` inside `descend env { shade must(env("API_KEY")) }` and
carries the `Shade<Str>` up to depth 0. At depth 0 the program seals the shade
into a pure `Cairn` witness without inspecting it, then descends back to
stratum 2 to measure its length with `look(secret)`. Moving `look(secret)`
outside `descend env` fails static checking with exit code 65.

```sh
nether bury examples/orpheus-boundary.nc
nether exhume <base> --grant env --declare API_KEY=topsecret --clock 0 --target x86_64-unknown-linux-gnu
nether lamp <sealed>
```
