// Orpheus rule: carrying a shade up and looking inside a matching descent (§1.6).

Shade<Str> carried = descend env { shade must(env("TOKEN")) };
Cairn witness = seal carried;

U0 check_shade()
{
  I64@2 size = descend env { len(raw(look(carried))) };
  size;
}

demand witness;
demand check_shade();
