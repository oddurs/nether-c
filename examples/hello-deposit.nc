// hello-deposit.nc — pure burial: zero holes, three deposits, no `run`.
//
// Nothing in Nether C prints. A bare expression statement deposits its
// value into the trace, and `nether lamp <cairn>` carries light down to
// read what the burial left behind.

Str banner(Str title)
{
  concat(concat("=== ", title), " ===\n")
}

U0 release_card()
{
  banner("nether-c");
  "stratum: 0 (pure)\n";
  "holes:   0\n";
}

demand release_card();
