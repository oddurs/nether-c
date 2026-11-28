// Pure burial with ordered and repeated deposits (§7.3.1, §8.2, §8.4).

U0 emit()
{
  "alpha\n";
  for (I64 i = 0; i < 2; i += 1) {
    "tick\n";
  }
  "omega\n";
}

demand emit();
