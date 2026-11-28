// two-worlds-config.nc — bury once, exhume against staging and prod.
//
// Stratum 2 (`env`) reads only what the operator declares on `nether exhume`.
// Burying this file once leaves one hole (`env("ENV")`). Exhuming that single
// trace with `--declare ENV=staging` and again with `--declare ENV=prod` seals
// two distinct cairns; both replay offline with `--replay`.

Answer<Str>@2 raw_env = descend env { env("ENV") };

U0 emit_config()
{
  Str@2 env_name = "dev";
  if (given(raw_env)) {
    env_name = must(raw_env);
  }
  concat(concat("env=", env_name), "\n");
  if (env_name == "prod") {
    "log_level=warn\n";
    "retries=5\n";
  } else {
    "log_level=debug\n";
    "retries=1\n";
  }
}

demand emit_config();
