# Personalization standard (experience demos, all products)

Type: standard

**PERSONALIZATION-1** **Personalize the data, preserve the product.** An experience demo (for a customer, an industry, a use case or a product) shows the real product with illustrative
customer data. It never changes what the product is, how it is configured, or what it can do.

## 1. Discover everything the viewer can reach
- **PERSONALIZATION-2** The pack lists visible content, **content below the fold or in scrollable areas**, entered values and
  data images. All of it is part of the demo. Personalize reachable content like visible content.
- **PERSONALIZATION-3** Keep **one coherent world across all screens**. A recurring name, record or value gets one replacement
  everywhere: headers, tables, side panels, graphs, descriptions, tooltips and alt texts. Use screen-scoped
  entities only when a string really means something different on other screens.

## 2. What may change and what must stay

**PERSONALIZATION-4** Rule by class:

| Class | Examples | Rule |
|---|---|---|
| **Native product UI and functionality** | Product and service names, menus, navigation, toolbars, buttons, fixed tabs, table chrome, actions, workflow steps, messages | Never change, hide or imitate |
| **Configured business model** | Field labels, field groups and sections, record-page tabs, business entity and relationship types, attribute names, custom option lists (types, channels, statuses), source-system definitions and their badges | Keep as captured |
| **Data values** | Record names, descriptions, people, organizations, products, categories and hierarchy nodes, related records, dates, amounts, free text | Personalize |

- **PERSONALIZATION-5** **Values chosen from a list:** change one only to a standard value of the same kind: a country for a
  country, a currency for a currency, a language for a language. Values of custom lists stay as captured
  (a location type, a channel, a product type).
- **PERSONALIZATION-6** **Data under a predefined label:** replace it only with a value that fits that label. A financing term
  does not go under "Size". If no value fits, keep the original.
- **PERSONALIZATION-14** **Sorted lists** keep their order: new names in a list sorted by name stay alphabetical.
- **PERSONALIZATION-7** **Counts and results** stay consistent with what is shown (e.g. "4 of 4 sources", "Description (4)").

## 3. Data images
- **PERSONALIZATION-8** Data images are photos or pictures that belong to the captured data, such as a product photo or a record
  thumbnail. Icons, logos and source-system badges are product UI or configuration; they stay.
- **PERSONALIZATION-9** When a data image does not fit the scenario, use the **product's own empty image state**, never a substitute
  picture: content-map `"images": [{ "alt": "<original alt text>", "state": "empty" }]` (or `"id"`).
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
- **PERSONALIZATION-11** When content is industry-specific but belongs to the product's model or has no fitting replacement, keep
  it and let the report say so. Never invent fields, capabilities, screens or data the product would not
  hold.
- **PERSONALIZATION-12** List the source world's tell-tale terms in content-map `"source_terms"` (e.g. "TV", "4K", "Store").
  The build reports every reachable text that still contains one, so the summary can name what remains.
- **PERSONALIZATION-13** The generation summary states what was personalized, the content and images kept as captured (with
  the reason), and any remaining inconsistency.

## 5. Validation (lightweight; the build reports, the reviewer decides)
- Reference names remaining anywhere on the demo screens, visible or reachable by scrolling.
- Remaining industry-specific terms (`source_terms`).
- Data images: set to the empty state, kept (no empty state found) or shown as captured.
- Product controls touched by a replacement.
- Entered values that no longer match their personalized results.
