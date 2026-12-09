# Shared intent, discovery and approval standard (GLC)

One intake for every request that produces a deliverable: an **Interactive Guide** (factory/guides/COMPOSITION.md) or a
**Presales Demo** (factory/customer/CUSTOMER-DEMO.md), and for every new recording (section 1a). This standard is the shared part: understanding the request,
discovering references, asking at most once, and one editable plan for approval. What each deliverable needs and how
it is built stay in its own standard. Their business logic is independent.

## 1. Read the request first
- List what the user already said: the deliverable, customer, objective or tasks, products, business area or
  department, examples, terminology, constraints. Read `customers/<slug>/customer.json` when a customer is named.
- **Never ask for anything already given** in the request, the conversation or the customer profile.
- Words such as "guide", "tutorial", "training", "walkthrough for learners" or "how to" mean an Interactive Guide;
  "demo", "presentation", "meeting", "pitch" or "show the customer" mean a Presales Demo. **Never redirect a request to
  another deliverable type silently.** Ask only when the words genuinely fit both. A request for both is two
  deliverables, planned separately.
- Natural-language changes to an existing output are refinement or management (section 6), not a new request.

## 1a. New recordings: purpose, product and authorization
A recording (a HAR, or a Navattic URL for the Capture Assistant) becomes a **Guide recording** (it teaches users how to
perform tasks: Guide References) or a **Demo recording** (it shows a capability to a customer: a Reference Demo). The same
recording could serve either, so the purpose is decided, never defaulted:
- Use what the conversation already says (the inbox subfolder, "guide library", "teach", "training", "how to" →
  guide; "demo", "show the customer", "presentation" → demo). Decide yourself when it is clear.
- When nothing says it, or the words fit both, ask, folded into the one question of section 3. `capture` and an import
  outside the inbox require `--guide` or `--demo` explicitly.
- **Product:** taken from the evidence (`guide discover` prints product hints: service and header labels, page titles,
  existing product concepts). Ask only when the evidence is ambiguous or shows a product without concepts that you
  cannot name; a recording that shows several products is reported (it may need splitting).
- **Capture authorization** (Capture Assistant): a clear statement by the user in the conversation counts ("our demo",
  "I am authorized to use it", "my workspace"). Otherwise ask, in the same single question as the purpose. Never ask
  again for the same Navattic workspace in the conversation. An unclear authorization stops the capture.

## 2. Discover references by meaning
- Run `node factory/factory.js library "<the request's key words>"` (both kinds; `--guides` or `--demos` to narrow).
  It ranks references by shared word stems and lists recorded tasks without a Guide Reference (candidates). Newly
  generated references appear automatically: the library is derived on every call.
- Then judge by meaning, not by words: titles, goals, capabilities, also-known-as, products. A reference that matches
  words but teaches something else is not coverage. Guides: `guide compose list` gives the composition view
  (chapters, prerequisites, relations). Demos: `customer library --brief` gives the demo shortlist.
- For each requested task or capability: `covered`, `partial` (say what differs) or `missing` (say so plainly, and name
  a recorded candidate task when one exists). Suggest suitable alternatives where they exist; never imply coverage.

## 3. Ask only for missing essentials, once
| Deliverable | Essential (ask only when missing) | Never ask |
|---|---|---|
| Interactive Guide | the tasks to learn or a learning objective | audience, learner experience, preferred duration (estimated automatically from the references) |
| Presales Demo | CUSTOMER-DEMO.md 1: customer, audience, duration, storytelling style (and persona) | anything already given |

- **Guides:** a customer named → customer guide; none named → a generic guide, stated as an editable **assumption** in
  the plan (not a question). A business area or department is optional context: use it when given (`business_area`),
  never ask for it.
- One `AskUserQuestion` call at most, only for genuinely missing essentials; fold every other choice into the plan
  approval (section 5).

## 4. Coherence across products and journeys
- A deliverable may combine references of several products when they form one journey (a task relates to another, or
  the learning objective spans them). Product names are compared by meaning (vendor and deployment words aside).
- When the requested capabilities do not form one coherent journey, propose **separate deliverables** in the plan
  (guides: `separate`, each with a title and why) instead of forcing one.

## 5. One consolidated, editable plan, approved once
- The plan states: deliverable and owner (generic or customer), objective, coverage per request item, sequence with
  why, included or left-out prerequisites, assumptions, missing coverage with candidates, separate deliverables, the
  estimated duration, and for guides the proposed business context.
- Guides: `request.json` + `guide compose check` print it (COMPOSITION.md 4). Demos: the reference selection
  (CUSTOMER-DEMO.md 3).
- Ask once: your plan first (Recommended), a real alternative only when one exists. The user edits it in free text;
  record the approval exactly as the user gave it. Never write an approval without the user's answer.

## 6. Existing outputs: refinement and management
- **Guides:** find and inspect with `guide outputs ["<words>"]` and `guide output show <dir>`. Content changes are a
  refinement (`guide output refine`, COMPOSITION.md "Refining a guide output"). Adding, removing or reordering tasks,
  or accepting a changed reference revision, is a plan update (COMPOSITION.md "Updating a guide"): `guide compose check`
  lists the changes since the approved plan, and the user approves exactly those.
- **Demos:** unchanged (Studio edits, `refine`, CUSTOMER-DEMO.md "Refinement").
