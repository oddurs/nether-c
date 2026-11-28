# Fish completion for nether — the Nether C rites (`spec/08-rites.md`).

set -l nether_rites bury exhume lamp cairn strata graft
set -l nether_caps store env disk 'disk!' net 'net!' entropy unrecorded

complete -c nether -f

# Top-level options and rites
complete -c nether -n "not __fish_seen_subcommand_from $nether_rites" -s h -l help -d 'Show help, or usage for one rite'
complete -c nether -n "not __fish_seen_subcommand_from $nether_rites" -s V -l version -d 'Print version'
complete -c nether -n "not __fish_seen_subcommand_from $nether_rites" -a bury -d 'Evaluate as far as the world allows; emit a trace'
complete -c nether -n "not __fish_seen_subcommand_from $nether_rites" -a exhume -d 'Grant a stratum, answer holes, emit a deeper trace'
complete -c nether -n "not __fish_seen_subcommand_from $nether_rites" -a lamp -d 'Carry light down: render a value, or its provenance'
complete -c nether -n "not __fish_seen_subcommand_from $nether_rites" -a cairn -d 'Name a thing by its content; verify a name still holds'
complete -c nether -n "not __fish_seen_subcommand_from $nether_rites" -a strata -d 'Which stratum this reached, and the line that took it there'
complete -c nether -n "not __fish_seen_subcommand_from $nether_rites" -a graft -d 'Substitute an answer and re-bury only what changed'

# bury
complete -c nether -n '__fish_seen_subcommand_from bury' -l fuel -r -d 'Evaluation step budget'
complete -c nether -n '__fish_seen_subcommand_from bury' -l json -d 'Write a single JSON object to stdout'
complete -c nether -n '__fish_seen_subcommand_from bury' -s h -l help -d 'Show usage for bury'
complete -c nether -n '__fish_seen_subcommand_from bury' -a '(__fish_complete_suffix .nc)'

# exhume
complete -c nether -n '__fish_seen_subcommand_from exhume' -l grant -r -a "$nether_caps" -d 'Grant a capability'
complete -c nether -n '__fish_seen_subcommand_from exhume' -l declare -r -d 'Declare environment variable (<name>=<value>)'
complete -c nether -n '__fish_seen_subcommand_from exhume' -l clock -r -d 'Pin build time (whole seconds since epoch)'
complete -c nether -n '__fish_seen_subcommand_from exhume' -l target -r -d 'Pin target triple'
complete -c nether -n '__fish_seen_subcommand_from exhume' -l root -r -a '(__fish_complete_directories)' -d 'Root directory for disk and disk!'
complete -c nether -n '__fish_seen_subcommand_from exhume' -l reach -r -d 'Allow network host (<host[:port]>)'
complete -c nether -n '__fish_seen_subcommand_from exhume' -l load -r -F -d 'Shared object path for unrecorded calls'
complete -c nether -n '__fish_seen_subcommand_from exhume' -l fuel -r -d 'Evaluation step budget'
complete -c nether -n '__fish_seen_subcommand_from exhume' -l replay -d 'Serve only from the ledger'
complete -c nether -n '__fish_seen_subcommand_from exhume' -l json -d 'Write a single JSON object to stdout'
complete -c nether -n '__fish_seen_subcommand_from exhume' -s h -l help -d 'Show usage for exhume'

# lamp
complete -c nether -n '__fish_seen_subcommand_from lamp' -l provenance -d 'Walk backwards from a value to what produced it'
complete -c nether -n '__fish_seen_subcommand_from lamp' -l at -r -d 'Inspect trace source at 0-based UTF-8 byte offset'
complete -c nether -n '__fish_seen_subcommand_from lamp' -l source -r -F -d 'Verify editor buffer against trace source'
complete -c nether -n '__fish_seen_subcommand_from lamp' -l depth -r -d 'Maximum provenance walk depth'
complete -c nether -n '__fish_seen_subcommand_from lamp' -l json -d 'Write a single JSON object to stdout'
complete -c nether -n '__fish_seen_subcommand_from lamp' -s h -l help -d 'Show usage for lamp'

# cairn
complete -c nether -n '__fish_seen_subcommand_from cairn' -l verify -r -d 'Verify a stored cairn still holds'
complete -c nether -n '__fish_seen_subcommand_from cairn' -l json -d 'Write a single JSON object to stdout'
complete -c nether -n '__fish_seen_subcommand_from cairn' -s h -l help -d 'Show usage for cairn'
complete -c nether -n '__fish_seen_subcommand_from cairn' -F

# strata
complete -c nether -n '__fish_seen_subcommand_from strata' -l json -d 'Write a single JSON object to stdout'
complete -c nether -n '__fish_seen_subcommand_from strata' -s h -l help -d 'Show usage for strata'

# graft
complete -c nether -n '__fish_seen_subcommand_from graft' -l replace -r -d 'Open hole cairn to replace'
complete -c nether -n '__fish_seen_subcommand_from graft' -l with -r -d 'Stored value cairn to substitute'
complete -c nether -n '__fish_seen_subcommand_from graft' -l fuel -r -d 'Evaluation step budget'
complete -c nether -n '__fish_seen_subcommand_from graft' -l json -d 'Write a single JSON object to stdout'
complete -c nether -n '__fish_seen_subcommand_from graft' -s h -l help -d 'Show usage for graft'
