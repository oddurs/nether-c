// Incremental re-burial via graft --replace --with (§6.5, §8.7).

Bytes wrap(Bytes body) { concat(b"v:", body) }

U0 header() { "head\n"; }

Bytes@3 data = must(descend disk { read("msg.txt") });

U0 emit() { wrap(data); }

demand header();
demand emit();
