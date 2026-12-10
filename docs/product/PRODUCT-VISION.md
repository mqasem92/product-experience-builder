# Product vision

Type: reference

## Identity
The **Product Experience Builder** (PEB) is an AI-powered product experience and enablement platform. It was developed as a proof
of concept under the name *INFA Demo Factory*; that name and "Demo Factory" are historical. The engine keeps its internal name,
**Factory Engine** (the `factory/` folder, `factory.js`, schemas and stored identifiers), so nothing technical is renamed for branding.
There is no logo, visual rebranding or template redesign.

## Ultimate goal (approved)
A local, AI-powered builder of professional, customer-specific, interactive product experiences made from reusable captured
product journeys. Capture once, prepare and approve a reference once, generate many independent customer experiences. It supports:
- **Presales Demos**, for presenting a product's value to an audience;
- **Interactive Product Guides**, for teaching a task or a learning objective on the real product screens;
- **customer-specific product experiences**, with researched context and coherent illustrative data;
- **product knowledge and intelligent content generation**, grounded in the ecosystem's official documentation;
- **combined Demo-to-Guide experiences** (Explore How), and future **Learning Paths** and **Knowledge Assessments**.

Presales Demos and Interactive Guides are **equally important**. The product is intended for presales, enablement and partner
teams. It is not a general-purpose replica of any vendor's product and not a clone of the capture tool it reads.

A presenter should be able to show an executive, business user, data steward or technical audience a convincing story across a
vendor's services without depending on live environments, with actual product visuals and coherent sample data; a learner should be
able to follow a task step by step on the real screens. The user should not have to write a technical plan, edit JSON manually, or
rebuild a deliverable for each customer from scratch. The product must understand the capabilities available in the source and tailor
them, not invent missing capabilities.

## Product-agnostic by design
**Informatica is the first supported ecosystem, not the boundary.** Salesforce, MuleSoft and other enterprise products are intended
future ecosystems; they are not implemented and not validated. The engine names no vendor: which products belong to which ecosystem,
their official sources and their optional Knowledge Engine are data in an ecosystem registry, and product understanding is data per
product. Adding a product is registration, knowledge and recordings, not engine change (SOLUTION-GUIDE section 5;
[../contracts/ecosystems.md](../contracts/ecosystems.md)). Cross-product validation is part of the Multi-product & Production
Readiness phase ([../project/ROADMAP.md](../project/ROADMAP.md)).

## Reference and customer forms
- **Reference:** a complete, editable, faithful version of a captured journey with original sample content (a Reference Demo, or a
  Guide Reference for one task). No automatic editorial omissions. The author approves the canonical experience. Source captures are
  immutable; reference edits are explicit.
- **Customer:** an independently editable derivative, with researched context, coherent illustrative data and audience-specific
  scope and narration (a customer demo, or a customer guide composed from one or several Guide References). It may omit complete beats or
  adjust presentation where appropriate, but must preserve valid product paths and avoid fictional product behavior.

Both forms use one common capture model and one shared player core. Presales Demos use the Studio editor; Interactive Guides use the
Coach template and are refined in natural language. Customer research may be reused; personalized content and approved edits must
not leak into other deliverables, and a customer's organization is never inferred from a shared host. A reference update must not
silently alter existing customers.

## Scope and non-goals
Initial scope: offline HTML captures, guided flows, a reusable reference library, customer discovery and research, contextual
personalization, editing, quality checks and standalone HTML delivery, across several products of the first ecosystem (Informatica
Data Governance and Catalog, Marketplace and MDM today; Data Integration and Data Quality later). Natural browser interaction without
actual application navigation or transactions. Guided demo and guided task, not unrestricted simulation. No SaaS, authentication service,
collaboration backend, cloud deployment or paid platform dependency in the core architecture. No fabricated screens, fake graph, or
image-only product experience. English only; Arabic and RTL are permanently out of scope.

## Success
A user can capture a journey, place an approved export in the inbox, request a reference, review and edit it, request a customer
demo or guide in natural language, and present or hand it over offline. The viewer sees stable original visuals, believable navigation,
natural explanations and appropriate customer context. Generation is repeatable from a clean workspace and efficient enough for
practical reuse. Visual approval, not a green test count, is the final quality gate.
