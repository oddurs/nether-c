// Refusal handling via given/refusal (§9.2, §9.4, §9.9).

Answer<Str>@2 ans = descend env { env("OPTIONAL") };

U0 report()
{
  if (given(ans)) {
    must(ans);
  } else if (refusal(ans) == absent) {
    "fallback\n";
  }
}

demand report();
