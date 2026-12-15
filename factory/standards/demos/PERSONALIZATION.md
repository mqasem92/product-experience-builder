# Personalization standard (experience demos, all products)

Type: standard

**PERSONALIZATION-1** **Personalize the data, preserve the product.** An experience demo (for a customer, an industry, a use case or a product) shows the real product with illustrative
customer data, in a configuration this customer could plausibly hold. It never changes what the product is or what it can do. It adapts the configuration only where
the product lets a customer configure it (PERSONALIZATION-4, PERSONALIZATION-16).

## 1. Discover everything the viewer can reach
- **PERSONALIZATION-2** The pack lists visible content, **content below the fold or in scrollable areas**, entered values and
  data images. All of it is part of the demo. Personalize reachable content like visible content. When the reference's business world
  is prepared (CUSTOMER-DEMO-86), its parts list all of it by record, hidden texts included, and the build refuses what still carries the source world (CUSTOMER-DEMO-87).
- **PERSONALIZATION-3** Keep **one coherent world across all screens**. A recurring name, record or value gets one replacement
  everywhere: headers, tables, side panels, graphs, descriptions, tooltips and alt texts. Use screen-scoped
  entities only when a string really means something different on other screens.
  - The world is consistent across descriptions, attributes, technical metadata, relationships, lineage, classifications and supporting content, on
    **every displayed screen, silent steps included**. Screens the demo never shows follow only the shared names.
- **PERSONALIZATION-15** **Records are adapted whole.** A record a shown screen displays agrees with the context in all its texts: name, description,
  purpose, goals, benefits, related texts, classification text, regulatory reason, evidence and file names. Renaming alone is not personalization: a record
  with a new name and the source world's description is a hybrid. Customer demos are customer-inspired (CUSTOMER-DEMO-88): no record, asset, identifier
  or text carries the customer's name, brand or researched facts; names describe what the record is in that industry.
  - **The context's industry, not the nearest neighbour.** A record is translated into what such a record is in the context's core business,
    keeping its kind and profile, not into the closest variant of the recorded industry (a retail checkout model does not become a fuel-station checkout
    model by default). Shared decisions (names, identifier stems, people, frame labels) are planned once for the whole demo: the industry portfolio
    (CUSTOMER-DEMO-86). "Fits as written" means it fits the planned industry, not that it lacks a source term.

## 2. What may change and what must stay

**PERSONALIZATION-4** Rule by class (decide what an item is, not where it appears):

| Class | Examples | Rule |
|---|---|---|
| **Native product UI and functionality** | Product and service names, menus, navigation, toolbars, buttons, fixed tabs, table chrome, actions, workflow steps, messages | Never change, hide or imitate |
| **Product-defined model** | System attributes and their labels, predefined options and statuses, fixed sections, built-in asset, entity and relationship types | Keep as captured |
| **Customer-configurable model** | Custom attributes and their option lists, custom sections and field groups, dashboards and widgets, templates and questionnaire content, custom types and roles, source-system definitions | May be adapted under PERSONALIZATION-16; otherwise keep and report |
| **Data values and illustrative technical metadata** | Record names, descriptions, purposes, goals, benefits, evidence and file names, people, organizations, products, categories and hierarchy nodes, related records, dates, amounts, free text, scanned table and column names | Personalize in full (PERSONALIZATION-15, PERSONALIZATION-18) |

- **PERSONALIZATION-16** **Adapting the configurable model.** An item of the customer-configurable model may be adapted only when all three hold:
  - (a) verified product knowledge says that kind of item is configurable (PRODUCT-DOCS-21);
  - (b) the result is a configuration this customer could plausibly hold, applied consistently on every screen, count and sort order;
  - (c) it invents no capability, behaviour, screen or obligation.

  Otherwise keep it and report it (PERSONALIZATION-11). A content-map entry that changes a configured label or option carries `"class": "configured"` and
  `"basis": "<knowledge citation>"`. The build lists these under "Configuration adapted" and warns about one without a basis.
  - A field's class may be shown by elimination: the documentation lists the product's own attributes of that asset type, the field is not among them, and
    the documentation says the rest are configured. Cite both passages as the basis.
  - Decide per item: an adaptation may change some fields of a section and keep others that have no real equivalent in the frame (kept and reported, with the
    reason). Never add fields, sections or screens.
  - Weigh the cost: when one rename would spread across most screens (options, counts, sort orders, many descriptions), prefer keeping the item and carrying
    the frame in data and narration.
- **PERSONALIZATION-17** **Uncertainty is resolved, not defaulted.** When the class of an item matters, reuse verified knowledge first: the reference's
  `product-docs.md`, the product concepts (their `configurable` flag), and the context's earlier `_internal/customer/product-docs.md`. Run one targeted
  `knowledge search --for <item>` only when an adaptation is wanted and nothing covers it; searches are never mandatory. Still uncertain: keep the item and
  record why.
- **PERSONALIZATION-5** **Values chosen from a list:** change one only to a standard value of the same kind: a country for a
  country, a currency for a currency, a language for a language. Values of a predefined list stay as captured. Values of a custom list
  (a location type, a channel, a product type) belong to the configurable model: adapted only under PERSONALIZATION-16, consistently wherever they appear.
- **PERSONALIZATION-6** **Data under a predefined label:** replace it only with a value that fits that label. A financing term
  does not go under "Size". If no value fits, keep the original.
- **PERSONALIZATION-14** **Sorted lists** keep their order: new names in a list sorted by name stay alphabetical.
- **PERSONALIZATION-7** **Counts and results** stay consistent with what is shown (e.g. "4 of 4 sources", "Description (4)").
- **PERSONALIZATION-18** **Technical metadata.** Scanned table, column and file names that carry the source industry (e.g. sales columns in a
  public-service story) may be adapted, consistently across data elements, glossary, lineage and model inputs, and keeping their naming conventions
  (SAMPLE-CONTENT-19). Generated ids and system names stay.
- **PERSONALIZATION-19** **Regulatory and business frame.** The demo brief proposes it (CUSTOMER-DEMO-11): keep the captured framework, add a relevant
  local or international one beside it, or adapt to it. Base it on reliable, preferably primary, sources. An international framework may remain where it
  applies. Never force localization, and never relabel one framework's obligations or terms as another's: a regulatory statement must be true of the
  regulation it names (BUSINESS-CONTENT-7). The frame then applies to every record, configured item and narration it touches.
  - `keep`: a framework that does not bind this customer is presented as what it is, e.g. an international benchmark the organization follows (*assumed*).
  - `add`: the second framework appears only where text can carry it (record values, template and record names, narration); no field, section or screen is added.
  - `adapt`: configured items change only under PERSONALIZATION-16 and only to a real, sourced scheme; what has no equivalent is kept and reported.

## 3. Data images
- **PERSONALIZATION-8** Data images are photos or pictures that belong to the captured data, such as a product photo or a record
  thumbnail. Icons, logos and source-system badges are product UI or configuration; they stay.
- **PERSONALIZATION-9** When a data image does not fit the scenario, use the **product's own empty image state**, never a substitute
  picture: content-map `"images": [{ "alt": "<original alt text>", "state": "empty" }]` (or `"id"`). **A picture that shows a record of the source
  world is decided, never left by default** (L-140): blank it, or keep it on purpose with `"state": "keep"` and a `"reason"` (why it fits the
  scenario). The build refuses a shown picture whose alternative text is a record's name (recorded or renamed) that the content map has not decided,
  an entry that is not `empty` or `keep`, an entry without `alt` or `id`, a `"screens"` list that is empty (it applies to none), and an `empty` entry
  that matched no picture. The author decides while writing the map, from "Data images" in `pack.md`; the reviewer checks the rendered pictures.
- The build chooses the product-safe state per image and reports it:
  - **Empty state:** where the capture shows that the product supports a record without that image (its
    stylesheet styles the page without the image's container, and that container holds only the image), the
    container is removed. The build renders the screen first: if the removal would move content under sticky
    or fixed product UI (tab bars, headers; their positions are frozen in the capture), that screen uses
    "cleared in place" instead.
  - **Cleared in place:** otherwise the picture itself is hidden. Its element and box stay, so the
    surrounding content and the layout do not move.
- **PERSONALIZATION-10** Only `<img>` pictures are handled. Pictures drawn as CSS backgrounds or inside canvas stay and are reported.

## 4. Report instead of forcing
- **PERSONALIZATION-11** Keep content and let the report say so when it belongs to the native UI or the product-defined model, when it is configurable but
  PERSONALIZATION-16 does not hold, or when it has no fitting replacement. Never invent fields, capabilities, screens or data the product would not hold.
- **PERSONALIZATION-12** List the source world's tell-tale terms in content-map `"source_terms"`: its industry, organizational and regulatory words
  (e.g. "TV", "4K", "Store", the name of a regulation the context does not use). The build reports every reachable text that still contains one, so the
  summary can name what remains.
- **PERSONALIZATION-20** **Texts still in the source world.** `check.md` lists, per shown screen, the texts that still carry a source term
  ("On shown screens: texts still in the source world (N)"), and the build gives one summary warning. With a world-backed map, a world or configuration
  text that carries one is refused unless kept with a reason (CUSTOMER-DEMO-87); the rest is a review aid: adapt what belongs to the customer's world,
  keep what legitimately stays (an international framework that applies, product terms). Not every source term must go.
- **PERSONALIZATION-13** The generation summary states what was personalized, the configuration adapted (with its basis), the content and images kept
  as captured (with the reason), and any remaining inconsistency.

## 5. Validation (lightweight; the build reports, the reviewer decides)
- Reference names remaining anywhere on the demo screens, visible or reachable by scrolling.
- Texts on shown screens still in the source world (`source_terms`; PERSONALIZATION-20).
- Configuration adapted, with its basis; a configured change without one is a warning (PERSONALIZATION-16).
- Records adapted whole and the frame consistent on every shown screen, silent ones included (reviewer; PERSONALIZATION-15, PERSONALIZATION-19).
- Data images: set to the empty state, kept (no empty state found) or shown as captured.
- Product controls touched by a replacement.
- Entered values that no longer match their personalized results.
