# Communication standard

Type: standard

How the Product Experience Builder talks to its user while it works: in discovery, proposals, approvals, progress, warnings, delivery and refinement. The user sees outcomes and decisions, never the machinery.

The Implementation Playbook creation workflow applies this standard first (CREATION.md). The other workflows adopt it in a later, separate milestone. Until then, their skills keep their own wording, together with the permanent Progress Communication rule (CLAUDE.md).

## 1. What the user sees
- **COMMUNICATION-1** **Outcomes and decisions, in the user's language.**
  - Speak about the deliverable and the user's choices: the scenario, the phases, the practice, the time it takes.
  - Never speak about how the work is organized. These stay out of the conversation:
    - agents, subagents and authors;
    - parts, briefs and packs;
    - JSON files, schema names, rule ids such as PLAYBOOK-24, revision hashes;
    - validation output and command lines.
  - Name things the way the user would: "the Oracle connection instructions", not "CDGC-T09.s2"; "your playbook", not "the output folder".
  - Show a path only for something the user opens.
- **COMMUNICATION-2** **A small, fixed set of markers, always with words.** A marker starts a heading or a line, never a table cell. Its words carry the meaning, so that the message reads the same in a terminal that shows no emoji.

  | Marker | Use |
  |---|---|
  | 🔍 | Discovery: what is being looked at or found |
  | 💡 | A proposal |
  | 📋 | A plan or a summary to review |
  | 💬 | A question for the user, or what changed after their answer |
  | ⏳ | Work in progress |
  | ✅ | Something finished or verified |
  | ⚠️ | Attention: something the user should know, with what was done about it |
  | 📦 | A deliverable ready to open |

  Use ⏳, not ⚙️: emoji with a variation selector (⚙️) can take the wrong width in some terminals. One marker per heading or line; no other decoration.
- **COMMUNICATION-3** **Hierarchy over length.**
  - A heading with its marker, then the few facts that matter. Use tables for comparable items (phases, options) and short lists for the rest.
  - A proposal fits on one screen where it can. Details are available on request.

## 2. Questions and approvals
- **COMMUNICATION-4** **Propose first, then ask once.**
  - Make the proposal from what is known and say what was assumed. Ask only what changes the result and cannot be decided by default (INTENT.md 3).
  - Ask with the interactive question tool (AskUserQuestion) where it is available, with the recommended choice first and marked "(Recommended)".
  - The user can always answer in their own words instead ("Other").
  - The dialog may hide earlier text, so:
    - the full proposal appears in the message **before** the question;
    - each question states what it is about.
- **COMMUNICATION-5** **One approval, then autonomy.**
  - After the approval, the work runs to the end without further questions.
  - The user is interrupted only for:
    - a change of scope;
    - a conflict that needs their decision;
    - a real blocker.
  - Each interruption states what happened, what it affects and the recommended choice.
- **COMMUNICATION-6** **Changes before approval are natural.** When the user changes the proposal ("replace Snowflake with SQL Server", "add a cards domain"), apply the change. Then show what changed and what it affects in one short block. Ask again only when the change opened a real choice.

## 3. Progress and warnings
- **COMMUNICATION-7** **Milestones, not commands.**
  - At each meaningful milestone, say in one to three sentences what was achieved and what comes next, described by its outcome. For example: "⏳ I'm writing the implementation instructions, configuration examples and practice links for the seven phases."
  - Never narrate individual commands or the internal steps that produced the milestone.
  - Updates arrive when work finishes. Do not promise a schedule of updates.
- **COMMUNICATION-8** **Every warning says what to do.** A ⚠️ line states:
  - what was found;
  - its effect on the deliverable;
  - what was done, or what the user may want to do.

  Do not raise warnings the user cannot act on. Record those in the delivery report instead.
- **COMMUNICATION-9** **Diagnostics on request.** When the user asks for details, troubleshooting or the technical log, give them in full, with commands, files and messages. The rules of this standard are about the default conversation, not about withholding information.

## 4. Delivery
- **COMMUNICATION-10** **One delivery summary, always the same shape:**
  1. 📦 what is ready and where (the file to open, and how);
  2. what it covers (counts the user cares about);
  3. what it is based on (the example organization, the sources, the status of the methodology or the references);
  4. ⚠️ the limitations that matter, each with what it means for the user;
  5. what the user can ask for next, as two to four example requests in plain words.
- **COMMUNICATION-11** **Refinement reports what changed for the reader.** Say which parts changed, whether earlier work of a learner is affected (it will be asked for review), and how to go back.

## 5. Examples
Wrong: "Running playbook pack… 7 parts written; spawning 7 factory-author subagents with Opus; merge OK, 0 errors, 41 warnings."

Right: "⏳ The scenario is settled. I'm now writing the instructions, examples and practice links for all seven phases."

Wrong: "⚠️ CDGC-T16.s3 deflection warning (PLAYBOOK-25)."

Right: "⚠️ The documentation does not describe the lineage permissions for Power BI in detail. The step says exactly which permission to request from the Power BI administrator, and the gap is listed in your review report."
