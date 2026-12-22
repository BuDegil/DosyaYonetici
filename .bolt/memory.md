# Project memory

## Product intent & audience

- **OrtakDosya** — lightweight, offline-first, modular Windows file manager (Vite + React), Turkish-language UI.
- Core features: split panels, encrypted vault, local-first architecture (demo data engine), optional 3D spatial "File Galaxy" browser.
- Audience: Turkish-speaking Windows users wanting a fast local file manager without cloud dependence.

## Brand personality & voice

- Turkish interface; utility-focused, precise, no fluff. Dark theme is the default presentation.

## Visual design & UX direction

- Dark theme default; icons exclusively via lucide-react.
- Galaxy browsing uses `Orbit` icon; vault/security uses `Lock`.
- Transfer flow includes a confirmation dialog with an explicit overwrite checkbox guarding conflict resolution.

## Decisions, constraints & rationale

- **Icon safety**: only lucide-react exports that exist in the installed version; some intuitive names (`Block`, `Galaxy`, `FolderTree`/`TreeIcon`) are unavailable — verify imports before use.
- **Path helpers**: `joinPath` handles drive-letter roots (`C:` has no separator → joins with `\` to root); `parentPath` handles drive-letter roots; `formatBytes` omits trailing `.0` (no "1.0 KB").
- **Transfer conflict model**: conflict detection is case-insensitive and applies to all operations; overwriting always requires explicit user confirmation (checkbox in dialog) — tests must be coherent with this rule.
- **Type discipline**: async closures inside components don't inherit TS null-narrowing from early returns — re-check `state` narrowing in TransferDialog; keep type imports complete.
- Verification loop used: tests (13), typecheck, production build must all pass.

## Open questions & assumptions

- Hidden-file logic uses dot-prefix; `bootmgr`-style system entries at `C:\` are not treated as hidden — may need Windows attribute handling later.
- "Encrypted vault" and "native engine" are scaffolded but integration depth with real filesystem is unresolved; demo data engine currently backs the UI.
- 3D File Galaxy browser exists as optional module; interaction/UX details not yet settled.