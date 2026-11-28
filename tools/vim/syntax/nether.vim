" tools/vim/syntax/nether.vim — Vim/Neovim syntax for Nether C (`spec/03-lexical.md`).

if exists('b:current_syntax')
  finish
endif

let s:cpo_save = &cpo
set cpo&vim

" Reserved words (§3.4)
syntax keyword netherConditional if else
syntax keyword netherRepeat      while for
syntax keyword netherStatement   return break continue
syntax keyword netherStructure   struct typedef
syntax keyword netherRite        demand seal shade look opaque
syntax keyword netherDescend     descend nextgroup=netherCapability skipwhite
syntax keyword netherBoolean     true false
syntax keyword netherReserved    sizeof

" Capabilities accepted by `descend` (§9.1)
syntax match netherCapability contained '\%(disk!\|net!\|\%(store\|env\|disk\|net\|entropy\|unrecorded\)\>\)'

" Prelude types (§3.4, §5.1)
syntax keyword netherType U0 I64 Bool Str Bytes Cairn Shade Answer Refusal

" Prelude refusal constants (§9.2)
syntax keyword netherConstant absent denied malformed unreachable exhausted conflict

" Operators and punctuation (§3.7)
syntax match netherOperator '<<=\|>>=\|->\|<<\|>>\|==\|!=\|<=\|>=\|&&\|||\|+=\|-=\|\*=\|/=\|%=\|&=\||=\|\^=\|[+\-*/%!~&|^=<>]'

" Integer literals: decimal, hex, binary (§3.6; no floats)
syntax match netherNumber '\<[0-9][0-9_]*\>'
syntax match netherNumber '\<0x[0-9a-fA-F][0-9a-fA-F_]*\>'
syntax match netherNumber '\<0b[01][01_]*\>'

" Depth and latent-set annotations (§3.5)
syntax match netherStratum '@\s*[0-8]\>'
syntax match netherStratum '@\s*{[1-8]\%(\s*,\s*[1-8]\)\+}'

" Cairn literals (§3.6: `#` followed by lowercase hex)
syntax match netherCairn '#[0-9a-f]\+\>'

" String and byte-string literals (§3.6)
syntax match netherEscape     contained '\\["\\ntr0]'
syntax match netherEscape     contained '\\u{[0-9a-fA-F]\+}'
syntax match netherByteEscape contained '\\x[0-9a-fA-F]\{2\}'

syntax region netherString start=+"+   skip=+\\\\\|\\"+ end=+"+ contains=netherEscape
syntax region netherBytes  start=+\<b"+ skip=+\\\\\|\\"+ end=+"+ contains=netherEscape,netherByteEscape

" Comments (§3.2; block comments do not nest)
syntax match  netherLineComment  '//.*$'
syntax region netherBlockComment start='/\*' end='\*/'

highlight default link netherConditional  Conditional
highlight default link netherRepeat       Repeat
highlight default link netherStatement    Statement
highlight default link netherStructure    Structure
highlight default link netherRite         Keyword
highlight default link netherDescend      Keyword
highlight default link netherReserved     Keyword
highlight default link netherBoolean      Boolean
highlight default link netherCapability   Special
highlight default link netherType         Type
highlight default link netherConstant     Constant
highlight default link netherOperator     Operator
highlight default link netherNumber       Number
highlight default link netherStratum      PreProc
highlight default link netherCairn        Constant
highlight default link netherString       String
highlight default link netherBytes        String
highlight default link netherEscape       SpecialChar
highlight default link netherByteEscape   SpecialChar
highlight default link netherLineComment  Comment
highlight default link netherBlockComment Comment

let b:current_syntax = 'nether'

let &cpo = s:cpo_save
unlet s:cpo_save
