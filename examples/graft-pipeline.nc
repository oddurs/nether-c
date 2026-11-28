// graft-pipeline.nc — incremental re-burial with `nether graft`.
//
// The header is pure and deposits during the initial burial. The body
// waits on a single stratum-3 hole (`read("payload.txt")`). Replacing
// that hole with `nether graft --replace <hole> --with <value>` reuses
// every unchanged node and reaches the exact same cairn as exhuming
// against a disk holding those bytes.

Bytes frame(Bytes body)
{
  concat(concat(b"[payload]\n", body), b"\n[/payload]\n")
}

U0 header()
{
  "pipeline: v1\n";
}

Bytes@3 payload = must(descend disk { read("payload.txt") });

U0 emit_artifact()
{
  frame(payload);
}

demand header();
demand emit_artifact();
