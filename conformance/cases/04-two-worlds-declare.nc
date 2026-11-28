// Two-world exhumation from one buried trace (§8.3.1, §9.4).

Str@2 env_name = must(descend env { env("ENV") });

U0 emit()
{
  concat(concat("world=", env_name), "\n");
}

demand emit();
