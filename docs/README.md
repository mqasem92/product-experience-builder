# Documentation map

Type: reference

The documentation of the **Product Experience Builder**, by audience. Every subject has one authoritative document;
the others link to it. How documents are typed, kept current and linted: [project/DOCS.md](project/DOCS.md). Start of
a working session: [project/CURRENT-STATE.md](project/CURRENT-STATE.md).

## Management and product

| Document | What it answers |
|---|---|
| [product/PRODUCT-VISION.md](product/PRODUCT-VISION.md) | What the product is for, who it serves, scope and non-goals |
| [product/CAPABILITY-CATALOG.md](product/CAPABILITY-CATALOG.md) | Every capability in one table, with its maturity (accepted, built awaiting acceptance, planned) |
| [project/ROADMAP.md](project/ROADMAP.md) | The phases, their status and the backlog |
| [architecture/SOLUTION-GUIDE.md](architecture/SOLUTION-GUIDE.md) | Sections 1 and 2: vision, business value and capabilities (implemented versus planned) |

## Users (presales, solution consultants, enablement)

| Document | What it answers |
|---|---|
| [../QUICK-START.md](../QUICK-START.md) | The shortest path from installation to a first demo or guide |
| [user/USER-GUIDE.md](user/USER-GUIDE.md) | How to use the product in plain words, with a prompt playbook |
| [user/INSTALL.md](user/INSTALL.md) | Installation, a workspace on another machine, updates, the Knowledge Engine setup |

## Architects and technical readers

| Document | What it answers |
|---|---|
| [architecture/SOLUTION-GUIDE.md](architecture/SOLUTION-GUIDE.md) | Architecture, workspace, identity, approvals, extensibility to other products, quality, limitations, deferred work |
| [architecture/AI-INTELLIGENCE.md](architecture/AI-INTELLIGENCE.md) | How AI and deterministic code share the work: reference, customer and guide intelligence |
| [architecture/CAPTURE-SPECIFICATION.md](architecture/CAPTURE-SPECIFICATION.md) | How a Navattic recording is read, rebuilt offline and checked; the Capture Assistant |
| [architecture/DEMO-STUDIO.md](architecture/DEMO-STUDIO.md) | The Demo Studio: what it does today and what is deferred |
| [contracts/recording.md](contracts/recording.md) | The normalized recording every capture provider writes |
| [contracts/pxcap.md](contracts/pxcap.md) | The `.pxcap` package of Product Experience Capture, as the builder reads it |
| [contracts/workspace.md](contracts/workspace.md) | Installation and workspace, layouts, logical ids, manifests, migration |
| [contracts/identity.md](contracts/identity.md) | Business identity, organization scopes, tenant isolation, customer worlds |
| [contracts/addressing.md](contracts/addressing.md) | Stable step identifiers and deep links |
| [contracts/demo-experience.md](contracts/demo-experience.md) | How a Presales Demo behaves: steps and stops, clicks, narration, inputs |
| [contracts/ecosystems.md](contracts/ecosystems.md) | The ecosystem registry, product knowledge and the Knowledge Engine boundary |

## Contributors and AI context

| Document | What it answers |
|---|---|
| [../CLAUDE.md](../CLAUDE.md) | Permanent rules and the routing table (task to the standards to read) |
| [../factory/standards/](../factory/standards/) | The normative standards (shared, guides, demos), with numbered rules |
| [product/PRINCIPLES.md](product/PRINCIPLES.md) | The approved product and engineering principles |
| [product/REQUIREMENTS.md](product/REQUIREMENTS.md) | Requirements and the acceptance matrix |
| [project/DOCS.md](project/DOCS.md) | Document types, lifecycles, the doc lint |

## Records (read only when asked)

| Document | What it holds |
|---|---|
| [project/DECISIONS.md](project/DECISIONS.md) | Agreed decisions and why |
| [project/LESSONS-LEARNED.md](project/LESSONS-LEARNED.md) | User feedback classified by cause, and where each lesson was absorbed |
| `history/` | Accepted plans, reports, validation records and earlier states of documents |
