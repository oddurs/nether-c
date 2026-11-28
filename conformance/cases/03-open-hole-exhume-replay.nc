// Open disk hole answered by exhume --grant and replayed offline (§6.6, §6.7, §8.3).

Bytes@3 raw_input = must(descend disk { read("input.txt") });

U0 emit()
{
  concat(b"read:", raw_input);
}

demand emit();
