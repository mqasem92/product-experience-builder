# INFA Demo Factory — New Generation

A local, offline, capture-based demo factory: recorded product journeys become editable Reference Demos and
personalized customer demos, each delivered as one offline `demo.html`, and interactive product guides
(Guide References, one offline `guide.html` each). Folders follow the lifecycle `inbox/ → recordings/ → references/ →
outputs/`, each split into `demos/` and `guides/` (QUICK-START.md).

## Start here
| Guide | For |
|---|---|
| **[User Guide & Prompt Playbook](docs/USER-GUIDE.md)** | Every workflow step by step, with ready-to-use prompts, outputs, review points and troubleshooting |
| **[Solution Architecture & Capabilities Guide](docs/SOLUTION-GUIDE.md)** | What the Factory is, how its parts work together, capabilities, validation, limitations and deferred ideas |
| [QUICK-START.md](QUICK-START.md) | The two-minute version |
| [docs/CURRENT-STATE.md](docs/CURRENT-STATE.md) | Checkpoint, commands and open decisions on one page |

Project rules: `CLAUDE.md`. Milestone history: `docs/ROADMAP.md`.
The original development handover (README, START-HERE prompt, file manifest, fixtures notes and technical
reference prototypes) is kept in `archive/2026-12-05/handover/`.

Design and history documents:

| Document (`docs/`) | Purpose |
|---|---|
| PRODUCT-VISION | Product goal, scope and success |
| PRINCIPLES | Product, engineering and design rules |
| REQUIREMENTS | Functional capabilities and acceptance criteria |
| ARCHITECTURE | Architecture and canonical data model |
| CAPTURE-SPECIFICATION | Verified HAR structures and reconstruction lessons |
| DEMO-STUDIO | Player, editing and design requirements |
| AI-INTELLIGENCE | Reference/customer generation and personalization |
| WORKFLOWS | Folder layout, workflows and commands |
| DECISIONS | Agreed technical decisions |
| LESSONS-LEARNED | Regressions, decisions and risks |
| ROADMAP | Milestones, acceptance gates and current checkpoint |

## Status language
**Approved direction** = user agreed; **POC observed** = user or earlier browser test observed on a particular fixture; **proposed** = implementation choice open to Claude's assessment; **pending** = not yet proven. Do not conflate those levels. This does not certify all POC features, all products or legal permission to export Navattic captures.

## Local handling
Recordings, captures and demos contain captured demonstration content and can contain personal data. Keep the workspace private and inspect recordings for confidential data before loading them anywhere. Do not upload raw HARs to external services. Do not execute untrusted scripts from capture files.
