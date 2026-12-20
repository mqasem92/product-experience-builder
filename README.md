# Product Experience Builder (PEB)

Type: reference

An AI-powered product experience and enablement platform. It turns recorded product journeys into editable,
offline-ready deliverables and keeps them accurate and personal:

- **Presales Demos**: a faithful Reference Demo of each recorded journey, and customer-specific Presales Demos derived
  from it.
- **Interactive Product Guides**: task guides that teach a workflow on the recorded screens, generic or personalized for a
  customer.
- **Customer-specific product experiences**, **product knowledge** and **intelligent content generation** behind both.
- **Demo-to-Guide experiences**: related guides inside a demo ("Explore How").
- **Reference Bundles**: ready-made demos and guides as one file, shared through the Product Experience Hub.
- Planned: Learning Paths and Knowledge Assessments (see [docs/project/ROADMAP.md](docs/project/ROADMAP.md); not built yet).

Presales Demos and Interactive Guides are equally important capabilities. The platform is product-agnostic by design:
**Informatica is the first supported ecosystem**, not its boundary. Other enterprise ecosystems are intended future
additions and are not implemented or validated yet.

Everything runs locally and offline. Each demo is one `demo.html`, each guide one `guide.html`; the **Factory Engine**
(`node factory/factory.js …`) builds and checks them, and you drive it by talking to an AI assistant (Claude Code skills
in `.claude/skills/`). Your content lives in a **workspace** (by default the `workspace/` folder of this installation; configurable) that is
separate from the **installation** (the engine, updated with git).

## Start here

**New here? Follow [docs/user/INSTALL.md](docs/user/INSTALL.md), sections 1 to 5:** install, get content from the Hub, sync, and make your first demo or guide.

| Document | For |
|---|---|
| **[docs/user/INSTALL.md](docs/user/INSTALL.md)** | From nothing to the first demo or guide; updates and problems; special cases at the end |
| **[CHANGES.md](CHANGES.md)** | What's new in each update, and whether you need to do anything |
| **[QUICK-START.md](QUICK-START.md)** | Where things are and the main journeys as requests to the assistant |
| **[docs/user/BUNDLE-GUIDE.md](docs/user/BUNDLE-GUIDE.md)** | Use, make, update, publish and retire Reference Bundles |
| **[docs/user/USER-GUIDE.md](docs/user/USER-GUIDE.md)** | The User Guide and Prompt Playbook: every journey with prompts, commands, results and approvals |
| **[docs/architecture/SOLUTION-GUIDE.md](docs/architecture/SOLUTION-GUIDE.md)** | Solution architecture, capabilities, validation, limitations and deferred ideas |
| **[docs/README.md](docs/README.md)** | Map of all documentation by audience |

Project rules for the AI assistant: `CLAUDE.md`. Engine development checkpoint: `docs/project/CURRENT-STATE.md`. How documents
are organized and kept current: `docs/project/DOCS.md`.

## Folders
- `workspace/`: all your content, in three lifecycle stages: `inbox/` (incoming recordings, knowledge packages and reference bundles), `library/`
  (reusable recordings, references and worlds, one folder per product) and `experiences/<context>/` (generated demos and guides, one folder per
  customer, use case or learning objective), plus `bundles/` (the Reference Bundles you made) and `archive/`.
- `factory/`: the Factory Engine (code, standards, tests). `knowledge/`: the ecosystem registry, product concepts, the retrieval runtime
  and the installed Knowledge Bases. `docs/`: documentation. `.claude/`: the assistant's skills.

## Local handling
Recordings, captures and demos contain captured demonstration content and can contain personal data. Keep the workspace
private and inspect recordings for confidential data before loading them anywhere. Do not upload recordings to external
services. Do not execute untrusted scripts from capture files. Only recordings you are authorized to use belong in the
workspace.
