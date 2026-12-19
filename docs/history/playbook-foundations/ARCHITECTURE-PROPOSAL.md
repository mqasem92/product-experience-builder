# Implementation Playbook: architecture fit, directions and open decisions (DRAFT 0.2)

Type: reference (draft for review: proposed, nothing implemented)

This proposal reuses what exists, adds one library and one domain, and adds no second copy of anything. It was reviewed against:
- the layers and domains (SOLUTION-GUIDE 3.2);
- the workspace lifecycle, inbox → library → experiences (workspace contract);
- the knowledge integration (PRODUCT-DOCS, Knowledge Bases);
- the recorded approvals and the output lifecycle.

## 1. Reused unchanged
| Existing capability | Use in playbooks |
|---|---|
| Shared intake (INTENT.md), `approve --statement` | understanding, one question round, one recorded plan approval |
| Context model (`experiences/<context>/profile/`) | general, industry and customer playbooks; research reused |
| Supporting document extraction (`evidence/docs.js`, the `context/` pattern) | text of the optional project documents |
| Knowledge Bases, `knowledge search --for <item>`, PRODUCT-DOCS, `concepts.json` | product detail, citations and terminology, scoped to the playbook's products |
| Library search (`library`, `guide compose list`) | product touchpoints matched to Guide References |
| Guide References and guide composition with business context | Practice Mode, embedded as built; contextual practice later, through the existing composition |
| Business content and writing standards and lints | the scenario's names, people and systems; the text quality |
| Ecosystem registry (brand, logo, accent) | branding, with no vendor in engine code |
| Output lifecycle, manifests, logical ids, browser check, telemetry | playbook outputs: a new kind on the same pattern |

## 2. New
| New | Where (proposed) |
|---|---|
| Methodology Library | `knowledge/methodologies/<ecosystem>/<id>.md` and `<id>.research.md`: in the installation only, versioned in git; drafts and approved methodologies together, with their status in the front matter; no workspace methodology library (owner, 2026-12-18) |
| Methodology standard and playbook authoring standard | `factory/standards/playbooks/METHODOLOGY.md`, `PLAYBOOK.md` |
| Methodology reader and check | `factory/knowledge/methodology.js`, `factory.js methodology list\|check <id>` (prototype: `tools/check-methodology.js`) |
| Playbook domain | `factory/playbooks/` (plan, skeleton, pack, build, outputs). It uses `library/`, `runtime/`, `content/` and `knowledge/`, never the guide or demo domains (layers test) |
| Template | `factory/runtime/themes/playbook/`, from Concept C3 |
| Output | `experiences/<context>/<product>/playbooks/<playbook>/` |
| Logical ids | `playbook-output:<context>/<playbook>`, `methodology:<id>@<version>` |
| Incoming project documents | `inbox/playbooks/<context>/`, then moved to the context's `profile/` |
| Skill and contract | `.claude/skills/implementation-playbook/`, `docs/contracts/playbook.md` |

Nothing in the Presales Demo or Interactive Guide domains changes.

```
 methodology.md (pinned) ──┐
 context profile (+docs) ──┼─► plan (AI, approved once) ─► skeleton (code) ─► shared names (main session)
 Guide library coverage ───┘        ─► task authoring (parallel; Knowledge Base for detail) ─► build (checks, C3 template, guides) ─► output
```

## 3. Decided directions (the owner, 2026-12-17)
1. **Markdown is the single source of truth** for methodologies, read by a deterministic parser and verified by the check. There is no parallel JSON.
2. **Governance:** versioned. Statuses are draft, in-review and approved, and only SMEs approve (METHODOLOGY-3, METHODOLOGY-4).
3. **Lean methodologies.** Product detail comes from the Knowledge Base at generation time. Supporting research sits beside the methodology in a research file.
4. **Customer playbooks are private project experiences.**
   - They may use authorized project information and supplied system metadata.
   - They are never published through the Hub, distributed in bundles, or used as general reference content.
   - This is a deliberate exception to D-P30 (customer-inspired demos and guides), and it needs its own decision record when implemented.
5. **Four content sources** are kept apart: customer-supplied facts, researched facts, synthetic examples and assumptions. Practice and confirmation are a separate dimension (Framework section 8).
6. **Honest confidentiality.**
   - Documents stay in the local workspace, but Claude Code sends what it reads to its AI service.
   - Authorization and sensitive-data minimization are part of the workflow (Creation Workflow step 4).
7. **Guides reused as they are.** Without a matching guide, the learner gets reliable written guidance and no missing-guide notice. Personalization of practice reuses the guide composition, with no new engine.
8. **Case File in browser-local storage** for the first release, after practical offline testing across browsers.
9. **One methodology per journey,** including the related services it relies on. No multi-methodology orchestration.

## 4. Open decisions
- **O1. Packaging: one HTML file or a self-contained folder.**
  - The C3 prototype is 7.2 MB with one embedded guide, and each further guide adds about 7 MB.
  - Decide after measuring a real playbook on four counts:
    - size;
    - load and Practice Mode performance;
    - portability, meaning e-mail, file shares and `file://` storage behaviour;
    - user experience.
- **O2. Scenario alignment with the Guide library.**
  - The installed CDGC Guide References use the business world "Northgate Bank", the prototype's scenario.
  - Should a general playbook reuse the world of its product's guide library by rule, so that practice and playbook tell one story?
- **O3. Product registry gaps.**
  - Customer 360 relies on Reference 360, Data Integration, Data Ingestion and Replication, and Application Integration, which are not in `knowledge/ecosystems.json`.
  - Registering them is data-only, but knowledge scoping and practice coverage depend on it.
- **O4. Knowledge Base gaps (for the independent Knowledge Base project).**
  - The Metadata Command Center guides and the Business 360 Console help are missing.
  - The drafts cite online help pages for those topics instead.
- **O5. Methodology roles and product roles.**
  - Methodologies name no roles (METHODOLOGY-6). Playbooks add roles for their context.
  - Should product roles, for example a predefined owner role, map to them from product concepts?
- **O6. Feature Freeze.**
  - The playbook engine is a new phase: it needs a roadmap entry, a phase plan and the owner's go-ahead.
  - SME review of the methodologies can proceed during the freeze.

## 5. Suggested sequence (not started; each step needs approval)
| Step | Scope |
|---|---|
| M0 (now) | foundations: framework, workflow, methodology standard, two methodologies, this proposal |
| M1 | SME review of both methodologies; the accepted standard and methodologies move into the repository; `methodology check` in the CLI |
| M2 | playbook domain and C3 template; one general CDGC playbook end to end; measure packaging (O1) and offline Case File behaviour |
| M3 | the creation workflow skill: contexts, optional documents, the brief, plan approval; industry playbooks |
| M4 | customer (project) playbooks; refinement and output lifecycle |
| M5 | a Customer 360 playbook, to validate product-agnosticism |

## 6. Risks
- **SME review is the critical path.** Methodology quality decides playbook quality.
- **Authoring cost** of outcome stages per step. Parallel authors working within shared names bound it.
- **Customer 360 has no Guide References yet.** Its first playbook would be mostly written guidance, which is acceptable.
- **Browser storage of locally opened files varies by browser** (O1, decided direction 8).
