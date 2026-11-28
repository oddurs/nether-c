// Content addressing across independent stores (§7.2, §7.5, §8.2).

I64 square(I64 n) { n * n }

U0 record()
{
  square(7);
}

demand record();
