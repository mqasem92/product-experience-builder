# Business content standard (generated sample content; shared)

Type: standard

> Used by guide business contexts (factory/standards/guides/COMPOSITION.md 7) and by any Factory step that writes business sample
> content, including Presales Demo personalization (factory/standards/demos/CUSTOMER-DEMO.md). Checks:
> `factory/content/business-content.js`.

**BUSINESS-CONTENT-1** **The output owns the quality of its business content.** A recording gives the product evidence: the fields, the
behaviour and what the learner does. The values typed during the recording are placeholders. Neither they nor the
baseline values that cleaned them up are a template. Write every value from four things:
- the asset type;
- the field it fills (its meaning in the product);
- the asset's business purpose;
- the organization of the context.

Then make it consistent with everything else the learner sees.

## Method (per asset)
1. **BUSINESS-CONTENT-2** **Purpose first.** State in one sentence why the organization has this asset: what decision, process, obligation
   or question it serves (context.json `purpose`).
2. **BUSINESS-CONTENT-3** **Field by field.** Write each value as a knowledgeable person in that organization would type it into that field,
   to be read by colleagues. Never describe the field ("rules for …", "concepts for …", "information about …").
3. **BUSINESS-CONTENT-4** **Specific and plausible:**
   - name real-world objects, scopes, thresholds, timeframes and responsibilities that fit the organization;
   - don't invent figures presented as facts about a real customer;
   - illustrative specifics such as "within 5 working days" or "at least one verified survey" are fine as sample
     content.
4. **BUSINESS-CONTENT-5** **Consistent:**
   - the description matches the name;
   - aliases are what people really say;
   - related assets agree (the policy regulates what the term defines; the domain's scope includes them);
   - people hold roles that fit what the screens show.
5. **BUSINESS-CONTENT-6** **Fit the field:**
   - names are short;
   - descriptions are one or two sentences (about 80–180 characters; at most 160 when the learner types the value)
     unless the screen clearly shows a longer text;
   - codes keep their format.

## Asset types (generic; adapt to the product's own terms)
**BUSINESS-CONTENT-7** Name and long text by asset type:

| Type | Name | Description, definition or other long text must say |
|---|---|---|
| Domain, subdomain, business area | the business area in the organization's words | the scope: which business activities and concepts it covers, and for whom or which decisions (e.g. "Concepts used to receive, assess and approve building permit applications, from plot eligibility to final inspection.") |
| Business term, glossary concept | the concept as people say it | a definition: what the concept is, with what distinguishes it (genus + differentia), and its unit or format where relevant. Not "the identifier field" or "data about X" |
| Policy, standard, rule | subject + kind of rule (e.g. "Plot Record Completeness Standard") | **the requirement itself:** what must be true, for which data or activity, when or by when, and who is accountable or what happens otherwise (e.g. "Every plot record must carry a verified cadastral survey number and boundary coordinates before a permit application can be approved.") |
| Regulation (external) | the law or regulation as officially named (only real ones that apply, or clearly generic) | what it requires of the organization, at the level the screens need; every statement true of the regulation it names, never another framework's obligations or terms relabelled (PERSONALIZATION-19) |
| System, application, data store | the system as the organization calls it | what it is (type and platform as shown), what it holds or does, and who relies on it |
| Data set, table, report | what the data represents | its content and grain (one row per …), its main attributes and its use |
| Process, project | verb-led activity or project name | goal, scope and outcome |
| Metric, KPI | the measure | what it measures, how (formula in words), unit and period |
| Comment, review note | — | a specific remark a colleague would make about this asset (what is good, what to check), not generic praise |
| Person, role holder | fictional name plausible for the organization and region | consistent initials, username and e-mail forms; never a real person |
| Organization | the context's organization | — |

**BUSINESS-CONTENT-8** Types the table does not list follow the same rule: say what the asset is, what it covers or requires, and why it
matters to the organization.

**BUSINESS-CONTENT-14** **Name form by asset type and field.** The form of a value (case, spaces, separators) follows the asset type and the
field it fills, never the recorded or baseline spelling. A placeholder typed as `testDomain` or `new_term` is still a business name when it
fills a business field. The same rule applies to business worlds, Demo and Guide References, customer demos and customer guides.

| What the value is | Form | Illustration (not a rule to copy) |
|---|---|---|
| Business-facing name or alias (domain, subdomain, business term, metric, policy, process, business area, the business name of a data set or system) | words as people say them, Title Case | Refining Operations · Crude Oil Processing · Refinery Utilization Rate |
| Technical identifier (scanned or system table, column, file, schema, source, API field, generated id) | the system's own convention, as recorded | `refinery_production_records` · `crude_oil_volume` |
| Code or reference id | the code pattern the field shows | `DOM-REFINING-OPS` · `BT_CUST_005` |

Native product labels and official names keep their own capitalization (WRITING-3). A name never changes its form between the instruction,
the typed value, the screens, a parent selector and related assets (BUSINESS-CONTENT-5).

**The naming class** (`"naming": "business" | "technical" | "code"`) is semantic. A field labelled Name can hold a business domain, a table or
an API field: what the asset is decides, never its label or spelling. Most specific first:
1. **Declared on the entry** by the author who knows the asset: a world entity, a guide context asset, a customer demo brief name or map entry
   (`"technical": true` and a derived form `"of"` count as technical). Declare it where an asset differs from its concept, such as an AI model
   registered under a technical name, and on identifier stems (`retail_demo`).
2. **Inherited through the asset's identity:** a guide context value takes the class of the world asset it binds; a customer demo entry the class
   of its world asset. Personalization never decides it again.
3. **The product concept** (PRODUCT-DOCS.md 5): the `naming` of the concept of the value's field (a Reference ID is a code), else of its asset
   type (a domain is business, a technical data set technical).
4. **Unknown:** the check asks for the class to be declared when a value is in programming form; it never guesses from the spelling.

Checks (`business-content.js` `nameForm`): the business world refuses a business name in programming form, a technical identifier whose
convention changes, a code whose pattern changes, and an undeclared programming-form value; the guide context and customer demo checks refuse
the same against the inherited class and ask for an undeclared one. The context pack shows each name's class.

## Never
- **BUSINESS-CONTENT-9** Restate the name or the field ("Plot Data Standard: data standard for plots").
- **BUSINESS-CONTENT-10** Use category phrases instead of content ("Data quality rules for …", "Business concepts for …", "Information
  about …", "This policy contains …").
- **BUSINESS-CONTENT-11** Copy the shape of the baseline value when it is a placeholder or a generic phrase: neither its wording nor its
  form (case, separators; BUSINESS-CONTENT-14).
- **BUSINESS-CONTENT-12** Change native product labels, predefined options, configuration values, technical identifiers, generated ids, counts
  or dates (SAMPLE-CONTENT-7, SAMPLE-CONTENT-8, SAMPLE-CONTENT-9). Experience demos: the customer-configurable model and illustrative technical
  metadata follow PERSONALIZATION-4.
- **BUSINESS-CONTENT-13** Present illustrative content as the customer's real data, systems or decisions, or show the customer's name, brand or
  researched facts in it (customer-inspired content, CUSTOMER-DEMO-88; demos and guides alike).
