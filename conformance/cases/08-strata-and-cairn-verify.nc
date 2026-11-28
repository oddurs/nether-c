// Multi-stratum trace inspected by strata and cairn --verify (§8.5, §8.6).

Str@2 mode = must(descend env { env("MODE") });
Bytes@3 data = must(descend disk { read("data.txt") });

U0 emit_mode() { mode; }
U0 emit_data() { data; }

demand emit_mode();
demand emit_data();
