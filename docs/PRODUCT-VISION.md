# Product vision

## Ultimate goal (approved)
INFA Demo Factory is an AI-powered local factory for generating professional, customer-specific, interactive Informatica IDMC demos from reusable captured product journeys. Capture once, prepare and approve a reference once, generate many independent customer experiences. The product is intended for presales and partner enablement, not a general-purpose replica of Informatica or a clone of Navattic.

A presenter should be able to show an executive, business user, data steward or technical audience a convincing story across IDMC services without depending on live environments, with actual product visuals and coherent sample data. The user should not have to write a technical plan, edit JSON manually, or rebuild a demo for each customer from scratch. The factory must understand the capabilities available in the source and tailor them, not invent missing capabilities.

## Two demo types
- **Reference:** complete, editable, faithful version of a captured journey with original sample content. No automatic editorial omissions. Author approves the canonical experience. Source captures are immutable; reference edits are explicit.
- **Customer:** independently editable derivative, with researched context, coherent illustrative data, audience-specific scope and narration. May omit complete beats or adjust presentation where appropriate, but must preserve valid product paths and avoid fictional product behavior.

Both use one common capture model, one renderer/player and one studio. Customer research may be reused; personalized content and approved edits must not leak into other demos. A reference update must not silently alter existing customers.

## Scope and non-goals
Initial: offline HTML captures, guided flows, reusable reference library, customer discovery/research, contextual personalization, editor, QA and standalone HTML delivery. Cover multi-product IDMC journeys including CDGC, Marketplace, MDM, with later DI/CDQ validation. Natural browser interaction without actual application navigation or transactions. Guided demo, not unrestricted simulation. Task-focused Interactive Guide/training is a separate deferred mode. No SaaS, authentication service, collaboration backend, cloud deployment or paid platform dependency in the core architecture. No fabricated screens, fake graph, or image-only product experience.

## Success
User can capture a journey, place an approved export in inbox, request a reference, review and edit it, request a customer demo in natural language, and present it offline. The viewer sees stable original visuals, believable navigation, natural explanations, and appropriate customer context. Generation is repeatable from a clean workspace and efficient enough for practical reuse. Visual approval, not a green test count, is the final quality gate.
