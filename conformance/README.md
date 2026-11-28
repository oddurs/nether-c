# Conformance suite

A portable, language-agnostic conformance suite for Nether C implementations
(`cairn/items/0105-a-conformance-suite-for-a-second-implementation.md`).

Any implementation that provides the six rites of
[`spec/08-rites.md`](../spec/08-rites.md) — and refuses `run` per §8.0 — can be
checked with Python 3 and no external packages:

```sh
python3 conformance/run --bin /path/to/nether
```

When `--bin` is omitted, the runner looks for `target/debug/nether` and then
`target/release/nether`. Every test executes inside a fresh temporary directory
cleaned up on exit and isolates ledger state via `NETHER_STORE`.

Optional flags:

- `--only encoding|cases|examples` — run a single section.
- `--verbose` (`-v`) — print each passing vector, case, and example.

## What the suite checks

### 1. Frozen encoding vectors (`conformance/vectors/encoding.json`)

Canonical encodings frozen by [`spec/07-ledger.md`](../spec/07-ledger.md):

- **Domain separator (§7.2):** `netherc/cairn/v4\x00` (`6e6574686572632f636169726e2f763400`).
- **`values` (§7.1):** every value tag (`U0`, `Bool`, `I64` including `i64::MIN`
  and `i64::MAX`, `Bytes` with fixed big-endian `u64` length, `Str` including
  multibyte UTF-8 and unnormalized NFD, `Cairn`, `Shade`, all six `Refusal`
  codes `0x00`..`0x05`, `Answer` given/refused, `Array`, and nominal `Struct` in
  declaration order), each with exact canonical hex bytes and 32-byte BLAKE3
  cairn.
- **`nodes` (§7.3.1):** every node kind (`Literal`, `Apply`, `Hole`, `Deposit`,
  `Witness`, `Trace`), with exact canonical hex bytes and cairn.
- **`invalid` (§7.1.1, §7.3.1):** twenty non-canonical and malformed byte
  sequences that every decoder MUST reject (empty input, unassigned tags and
  node kinds, non-boolean payloads, invalid UTF-8, stratum/depth > 8, invalid
  `Answer` discriminant, refusal > 5, empty struct or call name, backwards
  span, invalid stratum-8 mark, truncated payloads, trailing bytes).

A second implementation in any language can load `vectors/encoding.json`
directly inside its own codec unit tests to assert `encode(v) == bytes`,
`cairn(bytes) == cairn`, `decode(bytes) == v`, and `decode(invalid) == Err`,
and also run `conformance/run --bin <binary>` to verify store object
verification (`nether cairn --verify`), `nether cairn <file>`, and tampered-byte
rejection (§7.5.1, §8.5).

### 2. Portable black-box CLI cases (`conformance/cases/`)

Each case pairs a `<name>.nc` source file with a declarative `<name>.case.json`
transcript specifying files, rite invocations, isolated stores, exit codes,
stdout/stderr assertions, JSON field checks, and variable captures:

| Case | Normative coverage |
| --- | --- |
| `01-pure-burial-deposit` | Pure burial, ordered and repeated deposits (§7.3.1, §8.2, §8.4) |
| `02-content-addressing-two-stores` | Byte-identical cairns across independent stores; `bury --grant` exit 64 (§7.2, §7.5, §8.2) |
| `03-open-hole-exhume-replay` | Open disk hole, `exhume --grant disk --root`, offline `--replay` after file deletion (§6.6, §6.7, §8.3) |
| `04-two-worlds-declare` | Unpinned `env` exit 64; two `--declare` worlds from one base trace, both replayable (§8.3.1, §9.4) |
| `05-orpheus-rule` | Static exit-65 refusal of shallow `look`; legal carry, `seal`, and matching `descend` (§1.6) |
| `06-refusal-must-and-fuel` | Handled refusal vs `must` collapse vs undeclared `env`; `--fuel` exit 75 (§6.4, §8.8, §9.2, §9.9) |
| `07-graft-replace` | `graft --replace --with` matches `exhume` cairn, reports reuse, refuses already-answered traces (§6.5, §8.7) |
| `08-strata-and-cairn-verify` | `strata` depth/pending/answered reporting; `cairn --verify` holds vs exit 66 absent (§8.5, §8.6, §8.8) |
| `09-no-run-frozen` | Frozen §8.0: `nether run` and `nether --help run` exit 64 and name the rites |

### 3. Worked examples (`examples/*.nc`)

`conformance/run` also buries, exhumes, grafts, replays, and inspects every
program under [`examples/`](../examples/README.md) so the worked examples cannot
drift from the implementation.

## Case format (`.case.json`)

Each `.case.json` object has:

- `id`: unique case identifier.
- `spec`: list of specification anchors exercised.
- `description`: one-sentence summary of the requirement.
- `files`: map of relative workspace paths to contents (`"@source"` copies the
  paired `<name>.nc` file).
- `steps`: ordered list of operations:
  - Rite invocation (default): `args` (with `$var` substitution), optional
    `store` name (default `"default"`), `expect` (`exit`, `exit_nonzero`,
    `stdout_empty`, `stderr_empty`, `stdout_exact`, `stdout_contains`,
    `stderr_contains`, `json` dotted-path assertions with `_len`, `_gt`, `_gte`,
    and `_is_cairn` suffixes), and optional `capture` map of variable name to
    dotted JSON path.
  - `{"op": "write_file", "path": "...", "content": "..."}`: overwrite a
    workspace file between rites.
  - `{"op": "delete_file", "path": "..."}`: delete a workspace file before
    offline `--replay`.
  - `{"op": "assert", "equals": [a, b]}` or `not_equals`: compare captured
    values.
