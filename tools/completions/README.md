# `tools/completions/`

Shell completion scripts for the six `nether` rites (`bury`, `exhume`, `lamp`,
`cairn`, `strata`, `graft`), their flags, and the eight capabilities of
[`spec/09-prelude.md`](../../spec/09-prelude.md#91-capabilities). There is no
completion for `run`, because there is no `run` ([§8.0](../../spec/08-rites.md#80-there-is-no-run)).

Release tarballs bundle these scripts under `completions/`.

## Installation

### Bash

Source `nether.bash` from `~/.bashrc`, or install it for `bash-completion`:

```sh
mkdir -p ~/.local/share/bash-completion/completions
cp tools/completions/nether.bash ~/.local/share/bash-completion/completions/nether
```

### Zsh

Copy `_nether` into a directory on `$fpath` before `compinit`:

```sh
mkdir -p ~/.zsh/completions
cp tools/completions/_nether ~/.zsh/completions/_nether
```

Add `fpath=(~/.zsh/completions $fpath)` to `~/.zshrc` before `autoload -Uz compinit && compinit`.

### Fish

Copy `nether.fish` into Fish's completions directory:

```sh
mkdir -p ~/.config/fish/completions
cp tools/completions/nether.fish ~/.config/fish/completions/nether.fish
```
