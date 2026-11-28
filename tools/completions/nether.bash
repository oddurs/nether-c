# Bash completion for nether — the Nether C rites (`spec/08-rites.md`).
# Source this file or install it into your bash-completion completions directory.

_nether() {
    local cur prev words cword
    cur="${COMP_WORDS[COMP_CWORD]}"
    prev="${COMP_WORDS[COMP_CWORD-1]}"

    local rites='bury exhume lamp cairn strata graft'
    local caps='store env disk disk! net net! entropy unrecorded'

    if [[ $COMP_CWORD -eq 1 ]]; then
        if [[ $cur == -* ]]; then
            COMPREPLY=( $(compgen -W '-h --help -V --version' -- "$cur") )
        else
            COMPREPLY=( $(compgen -W "$rites" -- "$cur") )
        fi
        return 0
    fi

    local rite="${COMP_WORDS[1]}"

    case "$rite" in
        -h|--help)
            if [[ $COMP_CWORD -eq 2 ]]; then
                COMPREPLY=( $(compgen -W "$rites" -- "$cur") )
            fi
            return 0
            ;;
        -V|--version)
            return 0
            ;;
    esac

    # Handle --flag=value completions.
    case "$cur" in
        --grant=*)
            local val="${cur#--grant=}"
            COMPREPLY=( $(compgen -P '--grant=' -W "$caps" -- "$val") )
            return 0
            ;;
        --root=*)
            local val="${cur#--root=}"
            COMPREPLY=( $(compgen -P '--root=' -d -- "$val") )
            return 0
            ;;
        --load=*)
            local val="${cur#--load=}"
            COMPREPLY=( $(compgen -P '--load=' -f -- "$val") )
            return 0
            ;;
        --source=*)
            local val="${cur#--source=}"
            COMPREPLY=( $(compgen -P '--source=' -f -- "$val") )
            return 0
            ;;
    esac

    # Handle value arguments following a flag.
    case "$prev" in
        --grant)
            COMPREPLY=( $(compgen -W "$caps" -- "$cur") )
            return 0
            ;;
        --root)
            COMPREPLY=( $(compgen -d -- "$cur") )
            return 0
            ;;
        --load|--source)
            COMPREPLY=( $(compgen -f -- "$cur") )
            return 0
            ;;
        --fuel|--declare|--clock|--target|--reach|--at|--depth|--verify|--replace|--with)
            return 0
            ;;
    esac

    case "$rite" in
        bury)
            if [[ $cur == -* ]]; then
                COMPREPLY=( $(compgen -W '--fuel --json -h --help' -- "$cur") )
            else
                COMPREPLY=( $(compgen -f -X '!*.nc' -- "$cur") )
                if [[ ${#COMPREPLY[@]} -eq 0 ]]; then
                    COMPREPLY=( $(compgen -f -- "$cur") )
                fi
            fi
            ;;
        exhume)
            if [[ $cur == -* ]]; then
                COMPREPLY=( $(compgen -W '--grant --declare --clock --target --root --reach --load --fuel --replay --json -h --help' -- "$cur") )
            fi
            ;;
        lamp)
            if [[ $cur == -* ]]; then
                COMPREPLY=( $(compgen -W '--provenance --at --source --depth --json -h --help' -- "$cur") )
            fi
            ;;
        cairn)
            if [[ $cur == -* ]]; then
                COMPREPLY=( $(compgen -W '--verify --json -h --help' -- "$cur") )
            else
                COMPREPLY=( $(compgen -f -- "$cur") )
            fi
            ;;
        strata)
            if [[ $cur == -* ]]; then
                COMPREPLY=( $(compgen -W '--json -h --help' -- "$cur") )
            fi
            ;;
        graft)
            if [[ $cur == -* ]]; then
                COMPREPLY=( $(compgen -W '--replace --with --fuel --json -h --help' -- "$cur") )
            fi
            ;;
    esac
}

complete -F _nether nether
