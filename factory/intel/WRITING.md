# Guide writing standard (naming, capitalization, voice)

This standard covers interactive guides: Guide Reference authoring (`GUIDING.md`) and composed guides
(`factory/guides/COMPOSITION.md`). It is written into the content, never applied by CSS capitalization. Presales demos
keep their own standards (`AUTHORING.md`, `NARRATION.md`).

## Capitalization
| Text | Case | Examples |
|---|---|---|
| Guide title (composed guide) | Title Case | Set Up a Glossary Domain and a Governance Policy |
| Task title (`story.json` `title`; a composed guide's task title) | Title Case | Create a Glossary Domain · Create a Governance Policy |
| Chapter title | Title Case | Define the Domain · Assign a Data Owner |
| Step title, group title | Sentence case | Choose the Domain asset type · Set the parent |
| Instructions, learning insights, introduction, transitions, completion | Sentence case | In **Name**, type **HR Domain**. |
| Button labels and other interface text we write | Sentence case | Start the guide |

- **Title Case:** capitalize every word except minor words (a, an, the, and, but, or, nor, for, so, yet, as, at, by, in,
  of, on, per, to, up, via, from, into, with, over, than) unless they come first or last. A verb particle may be
  capitalized: Sign In, Set Up. Capitalize each part of a hyphenated word.
- **Official capitalization always wins:** product names (Data Governance and Catalog, IDMC), acronyms (CDE, SAML)
  and native UI labels exactly as the screen shows them (**New**, **Business Glossary**, **SR_cus_Data Steward**), in
  every case style.

## Titles
- Concise, meaningful and action-oriented: a verb and its object ("Create a Governance Policy", "Define the Domain").
  Task and chapter titles: at most about 6 words. Step and group titles: at most 42 characters (GUIDING.md).
- Consistent: the same verb for the same kind of action across a guide (Create, Define, Assign, Review).
- **Don't repeat the product name** in task and chapter titles when the guide already names the product. Keep it only
  where the product is the object of the task ("Sign In and Open Data Governance and Catalog").

## Voice
- Plain, professional English. Short sentences, second person, present tense. No marketing language.
- Teach what the evidence shows: the recorded screens and interactions, plus reliable product knowledge
  (`PRODUCT-DOCS.md`). Never invent product behaviour, navigation or relationships between tasks.

## Checks
`factory/intel/writing.js` checks this deterministically and product-neutrally:
- **Guide References:** task, chapter, step and group titles, and product repetition, give warnings in
  `guide build --check` and `report.md`. Correct them in place with `guide refine` (G3.1c).
- **Composed guides:** the guide, task and chapter titles that `composition.json` sets must pass. A failing title is an
  error, except a repeated product name, which is a warning.
