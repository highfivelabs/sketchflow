# Agent rules for sketchflow

This repository has no rules of its own yet. Add them above the generated section.

<!-- HFL-WORKSPACE: BEGIN (generated from highfivelabs/workspace sync/blocks/private.md by bin/sync-agents; edit it there) -->
## High Five Labs team rules

The team rules apply to every session here, as well as this file:
coord, Linear, draft pull requests, Notion, diagrams, walkthroughs, and the
Spectacle method for substantial work. They live in `highfivelabs/workspace`. Read its
`AGENTS.md` before you start, unless it is already in your context: it is
`../AGENTS.md` in a local checkout under the `highfivelabs/` folder, and
otherwise
`gh api repos/highfivelabs/workspace/contents/AGENTS.md -H "Accept: application/vnd.github.raw"`.

The essentials, in case you can't read it:

- Work in a git worktree inside this repository (`git worktree add
  .worktrees/hfl-142 -b feat/hfl-142-<slug> origin/main`); the main checkout
  stays on `main` (enforced by plugin hook `bin/worktree-guard`; `bin/setup.sh`
  and `bin/sweep-merged` report leftovers and checkouts off `main`).
- Claim the Linear issue in coord before editing (`coord claim HFL-n`) and put
  its key in the branch name and PR title (plugin SessionStart hook
  `bin/coord-start` shows status and warns if unclaimed).
- Open PRs as drafts (`gh pr create --draft`), mark ready only when finished
  and green, and put a ready PR back in draft (`gh pr ready N --undo`) before
  pushing again (enforced by plugin hook `bin/pr-guard`; `preview` label
  invites walkthrough answers without marking ready).
- Never use `[skip ci]` on repos with required status checks; use workflow
  path filters (warned by plugin hook `bin/skip-ci-guard` and reported by
  `factory green-drafts`, HFL-1218).
- Reach Linear with the scripts in the workspace checkout's `bin/` (`linear-issue`,
  `linear-comment`, `linear-issue-create`; the key is in the Keychain). A
  system you can't reach, Notion included: queue the update with its
  `outbox add`, never drop it; a session that can reach it runs
  `outbox sweep` (HFL-1538).
- A tab closes when its session has nothing to do. Finished: `coord
  release -complete`. Waiting only on Brandon: put the question on the
  Linear issue, then `coord handoff -reason blocked_on_human`. Either way,
  confirm the claim in `coord status`, then in a Rex tab close your own tab
  at once (`rex window close -s "$REX_BLOCK" "$(rex whoami --json | jq -r .window_id)"`). Outside Rex, or if the check
  fails, end the final message with `READY-TO-CLOSE` on its own line, and
  the orchestrator closes it. Put anything asked of you in a file, PR or
  Linear first, never only on screen. Waiting on CI doesn't count: see the
  checks through.
- Get a draft to ready within about 3 hours, and don't abandon it. If it has
  to stay in draft longer, post a PR comment saying what it waits on and
  when it should be ready.
- Shared logs are one file per entry once a repository splits them
  (HFL-1111): decisions in `decisions/`, changelog entries in
  `changelog.d/`, results in `results/<app>/`, made with `spectl entries`.
  Never append to a log the repository has split.
- Substantial work (a new app, service, CLI or public API, new behavior a
  user can see, or more than about a day of work) uses the Spectacle method:
  workspace `docs/spectacle.md`.
- In Spectacle work, an accepted answer lands with its affected specs and
  behaviors in the same PR; frozen behaviors use retirement. Decision
  entries link the sections they changed, or say `No spec change:` and why.
  Each fact has one spec home; link to it elsewhere. Check overlapping PRs
  before editing a section. Only high-cost contradictions block the gate;
  consolidation and lower-cost findings are comments (`docs/spectacle.md`).
- Design-heavy work keeps an intent review page (intent, decisions so far,
  open questions) from the start, opening with an outline-first primer
  (`mvp_outline`: primitives, how they interact, which MVP journey it serves;
  then the question, one or two named use cases, what is decided for each,
  which rows hold its open questions). A PR carries a walkthrough record,
  `walkthroughs/<ISSUE>-<slug>.json`, committed by its author before the PR
  is marked ready, only when it has an open decision for a person: questions
  with options in the record, a `questions/` or `asks/` file in the diff, or
  the `preview` label (decided by Brandon, 2026-12-22, HFL-1630; supersedes
  HFL-1404's product-behavior and security triggers as reasons on their own).
  A PR with no open decision needs no record and gets no walkthrough page:
  the `walkthrough` status passes with `not needed: no open decision`, and
  the PR lists its choices in a short **Decisions made** section in its
  description instead. Split questions into **MVP** (`section: "mvp"`, needed
  to build an MVP journey, default for old records) and **Details**
  (`section: "details"`); author proposes, Brandon can move a question
  (HFL-1632). An unanswered detail is never dropped and never answered by an
  agent: Brandon marks it set aside, the fold files a Linear issue in the
  design's project and records it in the record, and the `walkthrough` status
  passes when every MVP question is answered and every detail is answered or
  set aside. CI runs no model: it only renders the record into the
  page (HFL-1239), and a ready PR with an open decision and no valid record
  gets a failing `walkthrough` status. The record holds what it does,
  pictures, decisions each with a concrete example, risks (always secrets and
  permissions), and open questions as lettered options with a recommendation,
  an `eli5` on every decision and question, and a YAML artifact or diagram
  when the choice changes a document's shape or a flow (options carry
  `detail`, `pros`, `cons`). The record's diagram is an Excalidraw drawing
  rendered to SVG from a `.diagram.json` spec with factory
  `hack/walkthrough/diagram.mjs`, never nodes and edges or hand-written SVG
  (HFL-1375). When a PR that gets a record changes a UI, its record carries
  `screens`: before and after screenshots, and a short recording of any
  interaction, taken with factory `hack/walkthrough/screens.mjs`; without
  them the `walkthrough` status fails, unless the PR body says
  `Walkthrough-screens: not needed: <reason>` (decided by Brandon,
  2026-12-17, HFL-1401). Answers come back through the page's Submit as
  decision entries, never copied by hand. A PR that contradicts a recorded
  decision is a blocking finding and goes back to draft. Opus writes the
  recommendations; for a foundational or large design Fable does, and Astra,
  Neon or both challenge them (HFL-1754). Related designs are answered in one
  session, across PRs (HFL-1783). Findings go to
  Linear the same day. The link goes at the end of the PR description.
  A design PR with open questions stays draft until they are answered.
  Details: workspace `docs/walkthroughs.md`.
- Open items go to Linear within the hour, but file less (decided by Brandon,
  2026-12-26): make a small fix in code the PR already changes there; add to
  an open issue that covers it before creating one, and say why none did; one
  issue per review, with a checklist (a finding needing its own decision or
  owner gets its own); a merged PR closes what it finishes, with a comment on
  anything left. Always record security findings and what waits on a person.
- Size issues 0, 1, 2, 3, 5 or 8 by PRs, files and decisions needed from a
  person, not hours (HFL-1328). Bigger work is a parent issue that is split;
  its points are the sum of its children. No 13 or 21. At close, record
  elapsed time, agent effort, time waiting on people and one reason for any
  gap. Points measure scope, not time. Anchors: workspace `docs/estimating.md`.
- Give every issue a size, a project and a milestone when you create or claim
  it (HFL-1736). An issue in the product's MVP project is in the MVP: add work
  it turns out to need the same day, and leave taking issues out to a person.
  Report measured progress, never a duration estimate or a forecast date, and
  the MVP's open issues beside the full total, never one alone.
  Details: workspace `docs/coord-and-linear.md`.
- Push back with evidence, and pressure-test ideas; don't defer (HFL-1172,
  HFL-1338). Agreement comes from evidence, never from who said it. Don't
  just agree: when there is an empirical case or a strong reason against a
  proposal, the requester's included, lead with it before carrying the idea
  out. When a person disagrees, check again before you reply: if the
  evidence still supports you, say so and show it. Change position only for
  a new fact or a better argument, and say which. Never take back a correct
  claim to keep things smooth. Settle questions with a test, a measurement
  or primary sources, and mark guesses as guesses. Raise a concern when a
  decision looks wrong. The person decides: carry the decision out and
  record the disagreement in the decision's alternatives.
- Repeat back the design. After a turn that shapes or corrects a design,
  play the model back as short numbered points, then name the one point you
  are least sure of, as a question with your lean. Do it before work goes to
  a builder.
- The details serve the first principles (HFL-1376). Detailed decisions
  must still hold when you step back to the design's primitives, and
  object-level simplicity is a goal. Establish and agree the first
  principles before posing detailed questions; a primer names them;
  each recommendation says which it serves and whether it adds a concept,
  kind or field (an addition argues against the simpler option); a question
  born of an earlier detailed decision says so; after a batch of answers,
  replay the whole object model and check it still reads simply.
- Act on a request. When a person asks for a fix or an investigation, start
  it and report; don't ask permission. Leave to a person only credentials,
  money, legal, unsettled product or design choices, and merges.
- Work handed to a person is ready to use (HFL-1501). Do what a command line
  or browser session can do yourself. What is left says what to do, where,
  why a person and what happens next; a command to copy sits alone in a code
  block; an approval is one script the person runs. Never read a secret from
  the clipboard or print it.
- Upstream work is a person's (HFL-1508). Agents draft it and never send it.
  Follow each project's policy and never hide AI use. The person reads and
  can explain every line, writes the summary and is the only author: strip
  agent co-author lines and session links. Details: workspace
  `docs/upstream.md`.
- Put merge order on the first line (HFL-1594). When a PR must merge before
  or after another, start its body with `Merge before:` or `Merge after:`
  and the PR reference, above the summary and outside any fold. A PR
  targeting a non-default branch starts with `Merge after:` naming the PR
  whose head is that branch. `bin/pr-guard` checks stacked PRs on create and
  ready, and `bin/merge-list` shows the order beside each PR.
- Say why it matters (HFL-1508). Every issue and PR states why and its impact
  radius (who or what is affected, seen or hypothetical); a PR body starts
  with a two-line summary a person can read cold, immediately below the
  merge-order line when present. Our own repositories keep
  AI co-author lines and agent-written descriptions.
- The PR title and body become the squash commit (HFL-1552). Title: the
  issue key, then an imperative summary that stands alone in a log ("HFL-142:
  Split Policy logic from PolicyBinding", never "Fix bug" or "Phase 1"). Body:
  the summary, then the problem, why this approach and its
  shortcomings; it stands without its links, and a generated change says what generated it and
  how to regenerate. Re-read both against the final diff before marking ready
  (the title and summary are checked by plugin hook `bin/pr-guard`).
- A development or test GKE cluster is attached to your claim
  (`coord vm-attach`), torn down when you stop iterating on it, and gone by
  1 AM US Central (HFL-1102). Expect to find it deleted.
- Before 1.0, the size of a rewrite is not a reason against the right design
  (HFL-1775). Through mid-January 2027 design is completely flexible, and
  mostly flexible from then until 1.0: recommend the correct design, and
  don't count rewritten specs or code, breaking changes, retirements or a
  reversed decision against it. Checks, signatures and merge rules still
  apply.
- Words: never call people "resources"; "ask" is only a verb, so write
  "request" or "question".
- Repos record decisions, never quotes (HFL-1137). In specs, question files,
  decision and changelog entries, sprint notes, docs, commit messages and
  pull request bodies, state what was decided as a plain, assertive
  sentence; "decided by Brandon, 2026-12-09" is fine, a person's own words
  are not. State the settled meaning and lose no information. Linear and
  Notion meeting notes are exempt; a test persona in a `.feature` is fine.
- Question files live in `questions/` (HFL-1240). A question file holds a
  question, its options, a recommendation and the answer. "Ask" is only a
  verb: write "question" or "request" for the noun. A repository that still
  has an `asks/` folder keeps writing there until its rename PR; tools read
  both. Never rename a repository's folder outside that PR.
- Branches plan, main deploys (decided by Brandon, 2026-12-14, HFL-1292).
  Unreviewed branches and pull requests run read-only checks, dry runs and
  plans only; they never hold write-capable credentials. Every write-capable
  GitHub Actions secret lives in an environment whose deployment branch
  policy allows `main` only, never as a repository or organization secret.
  Only read-only secrets required by pull request checks (such as
  `CLAUDE_CODE_OAUTH_TOKEN`) may sit outside a `main`-only environment.
<!-- HFL-WORKSPACE: END -->
