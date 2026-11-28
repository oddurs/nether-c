// orpheus-boundary.nc — carry a shade up; descend again to look at it.
//
// A shade carries a deep value up to stratum 0 without leaking its
// contents. At depth 0 the program may seal the shade and record its
// cairn, but inspecting it requires descending back to stratum 2 (`env`).
// Moving `look(secret)` outside `descend env` fails static checking.

Shade<Str> secret = descend env { shade must(env("API_KEY")) };

// Legal at depth 0: sealing a shade names it without looking inside.
Cairn witness = seal secret;

U0 audit()
{
  concat(concat("witness=", hex(witness)), "\n");
  I64@2 n = descend env { len(raw(look(secret))) };
  if (n > 0) {
    "secret_present=true\n";
  } else {
    "secret_present=false\n";
  }
}

demand audit();
