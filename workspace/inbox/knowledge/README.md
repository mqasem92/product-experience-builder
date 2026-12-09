# Knowledge inbox

Drop knowledge packages of the Knowledge Engine here (today the Informatica one, built by the separate Knowledge Engine project), then tell Claude Code
"I put a knowledge update in the inbox/knowledge/ folder" or run `node factory/factory.js knowledge`.

- **Runtime bundle** (`informatica-kb.tar.gz`, first install or engine/model change) → installed into `knowledge/bases/informatica-kb/` (in the installation folder).
- **Index update** (`index-update-g<N>-<ts>[.tar.gz]`, every knowledge refresh) → applied with the engine's verified,
  atomic `rag apply-update` (the previous index is kept for `rag rollback`).

A package moves to `archive/<date>/knowledge/` of the workspace only after it is installed and verified. A rejected package
stays here and the installed knowledge is unchanged. This folder is separate from `inbox/demos/` and `inbox/guides/` (recordings and Studio exports).
