# Knowledge updates

Drop packages of the Informatica Knowledge Engine here (built by the separate KB project), then tell Claude Code
"I put a knowledge update in knowledge-updates/" or run `node factory/factory.js knowledge`.

- **Runtime bundle** (`informatica-kb.tar.gz`, first install or engine/model change) → installed into `tools/informatica-kb/`.
- **Index update** (`index-update-g<N>-<ts>[.tar.gz]`, every knowledge refresh) → applied with the engine's verified,
  atomic `rag apply-update` (the previous index is kept for `rag rollback`).

A package moves to `archive/<date>/knowledge-updates/` only after it is installed and verified. A rejected package
stays here and the installed knowledge is unchanged. This folder is separate from `inbox/` (recordings and Studio exports).
