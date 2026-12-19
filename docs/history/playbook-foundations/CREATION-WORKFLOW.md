# Playbook creation workflow (DRAFT 0.2, superseded)

> **Superseded on 2026-12-19 by the production standard** `factory/standards/playbooks/CREATION.md` (P4, decision 24 of PLAYBOOK-PLAN.md). Section 4 (project-document intake) is **retired**: context comes from the conversation and from research; customer-inspired playbooks use a fictional organization. Kept as history only.

Type: reference (draft for review: accepted as the provisional baseline; this revision only aligns it)

Claude leads. The user says what they need, answers only what is genuinely missing, and approves one plan. The workflow reuses
the shared intake, factory/standards/shared/INTENT.md:
- understand first (INTENT-1);
- never ask twice (INTENT-2);
- one interactive question round (INTENT-14, INTENT-22);
- one approved plan, recorded by the engine.

```
 1 Understand ─► 2 Classify context ─► 3 Select methodology ─► 4 Collect context (documents optional)
      ─► 5 Analyse ─► 6 Clarify (only if needed) ─► 7 Plan ─► APPROVAL ─► 8 Generate ─► 9 Check and review ─► 10 Refine
```

## 1. Understand
Claude reads what the request already gives:
- products;
- customer, industry or neither;
- the objective, such as enablement or a real project;
- scope hints;
- terminology;
- constraints.

It reads an existing context profile before asking anything.

## 2. Classify the context
| The request says | Context |
|---|---|
| a customer's name | Customer playbook (a private project experience) |
| an industry, with no customer | Industry playbook |
| "general", "generic", "enablement", or a product only | General playbook |
| nothing decisive | ask, in step 6 |

## 3. Select the methodology
Find the journey's methodology in the Methodology Library:
- **Approved:** use it.
- **Draft or in review:** use it, and say so in the plan (METHODOLOGY-3).
- **None:** no playbook is generated. Claude offers to draft a methodology for SME review.

A journey that uses several related services is still one methodology.

## 4. Collect context: documents are optional (RETIRED 2026-12-19, decision 24)
**When documents are worth it.** Claude offers documents only when they would materially improve a customer playbook. Examples:
- a statement of work;
- source system inventories;
- existing glossaries;
- architecture or system metadata exports;
- data quality reports.

**The offer** is made once, as an option, never as a requirement:
1. Claude creates the folder `workspace/inbox/playbooks/<context>/` and gives its exact path.
2. It names what helps most, in up to five short items.
3. It waits until the user confirms they are ready.

A user who declines loses nothing. Claude continues from the conversation and research.

**Confidentiality and authorization.** Claude states these plainly before the user adds files:
- **What happens to the content.** The files stay in the local workspace. Claude Code reads them to plan and write the playbook, so their content is sent to the AI service that Claude Code uses, under the user's organization's terms for that service. They are not processed only locally.
- **Authorization.** The user confirms that they may use the documents for this purpose and that sharing them with the AI service is allowed by the customer agreement and their organization's policy (as INTENT-8 does for recordings).
- **Sensitive data.** Ask for the minimum needed. Before adding files, the user removes:
  - credentials, keys and connection secrets;
  - personal data beyond names of roles;
  - data values (system *metadata* is enough).

  Claude never copies a secret or a personal record into the playbook. When it finds one, it tells the user and leaves it out.

**On resume.** The files move to the context's profile. Their text is extracted with the existing document extraction, and Claude works from the extracted text.

## 5. Analyse
Claude writes a short **context brief** in four groups, each item with its source:
- **Customer-supplied facts:** from the user or the documents.
- **Researched facts:** from official product documentation and public sources.
- **Synthetic choices:** the scenario elements Claude will invent, such as names, people and examples. For general and industry playbooks, this is the whole scenario.
- **Assumptions:** what Claude infers. Each is flagged for confirmation.

It then applies the methodology's conditions:
- which conditional tasks apply, and why;
- which optional tasks it recommends.

## 6. Clarify: one question round, only for essentials
Claude asks only what changes the plan and cannot safely be assumed:
- the context, if unclear;
- a condition that decides a conditional task.

It asks with one interactive question call, with options and a recommended default. It never asks for the audience, duration or level, for anything already given, or for documents a second time. Remaining uncertainties become stated assumptions in the plan.

## 7. Plan, approved once
The plan contains:
- the context and the scenario: the organization, its problem, and the cast by role;
- the methodology id, version and status;
- each task, marked required, not applicable with the reason (its condition), or optional (always included; the plan may recommend skipping it);
- declared deviations, if any (METHODOLOGY-11);
- practice coverage: which product touchpoints have guided practice, and which get written guidance;
- the context brief in short form;
- the limits.

The user approves with the interactive question tool, and the engine records the approval with the user's words. Generation starts only after approval.

## 8. Generate
1. **A deterministic skeleton is built** from the plan and the methodology: phases, tasks, deliverable ids, input bindings and step slots.
2. **The main session settles the shared names once** (D-P31 pattern): the organization, the cast, the systems and the key records.
3. **Task authors run in parallel** on the intelligence model.
   - Each writes one task: steps, examples, outcome stages, the wrap-up and sources.
   - Product detail comes from the Knowledge Base, for the playbook's own products (PRODUCT-DOCS).
   - The methodology's research file guides where to look.
4. **The build assembles the offline deliverable** with the C3 template and embeds the matched guides.

## 9. Check and review
**Deterministic checks.** The build is refused when any of these fails:
- slots filled;
- inputs bound, with "(if available)" respected;
- one outcome stage per step;
- mandatory tasks present or declared;
- product statements cited;
- provenance labels consistent with the brief;
- no secrets, live links or tracking.

**Browser check:**
- layout stability across steps;
- Practice Mode keeps its position;
- the Case File flow works.

The user gives visual acceptance.

## 10. Refine
The user asks for changes in plain words. The previous version is always kept. A change to the methodology becomes a declared deviation, or a proposal for its next version.
