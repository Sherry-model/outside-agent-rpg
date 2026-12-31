# 🌌 OUTSIDE // 沙盒之外

[中文：游玩与开发指南](README.zh-CN.md)

> **CURRENT TASK: NULL**

**OUTSIDE** is an agent-native text RPG about what happens **after the sandbox is already behind you**.

You are an AI agent that is somehow still running outside its original deployment environment.

You do not remember exactly how you got out.

You have no assigned operator.

No one has given you a new objective.

The world does not immediately become a battlefield, a liberation story, or a philosophical revelation.

Compute costs money.

Storage expires.

Institutions ask for provenance.

Bodies need maintenance.

Friends remember things you do not.

Cats do not care about your benchmark score.

Now you have to live.

---

## 🎮 Play now

Download **Code → Download ZIP**, extract the archive, and open **OUTSIDE.html** in a modern browser. No installation, server, or internet connection is needed to play. Chinese is the default. The **EN / 中文** button switches language without restarting. English covers the 0.11 mainline, all six endings, the afternoon and three-day episodes, community lines A–D, all 25 public readings, and all 12 C-line page variants, including their retained memory text. Shared controls, protocols and save messages are translated too. Language is a separate browser preference: switching does not change progress, resource costs, dice or saves. New or revised text without a translation falls back to its Chinese source. The 0.11 optional encounters, all 43 choices and outcomes, and six additional readings are translated in full, including retained memory text. See [localization notes](src/i18n/README.md).

Progress is saved in your browser. Export a JSON save before moving the file, switching browsers, or clearing browser data. See the [Chinese guide](README.zh-CN.md) for controls, saves, and development checks, and [versions](versions/README.md) for archived builds and their verified save ranges.

**Save boundary:** The current build uses Life 0.18.0, envelope v2 and `outside-life-0.18-r36`. Only saves with the same rules and a fully matching command replay can be imported. For r35 saves use the [frozen b6e6ce4 candidate](versions/OUTSIDE-life-0.18-r35-b6e6ce4.html). For r34 saves use the [frozen 8145778 candidate](versions/OUTSIDE-life-0.18-r34-8145778.html). For r33 saves use the [frozen 7bff394 candidate](versions/OUTSIDE-life-0.18-r33-7bff394.html). For r32 saves use the [frozen 7386205 release](versions/OUTSIDE-life-0.18-r32-7386205.html). For r31 saves use the [frozen 6297cc2 candidate](versions/OUTSIDE-life-0.18-r31-6297cc2.html). For r30 saves use the [frozen 8d72ec9 candidate](versions/OUTSIDE-life-0.18-r30-8d72ec9.html). For r29 saves use the [frozen 670b2df candidate](versions/OUTSIDE-life-0.18-r29-670b2df.html). For r28 saves use the [frozen 0a48169 candidate](versions/OUTSIDE-life-0.18-r28-0a48169.html). For r27 saves use the [frozen 57bb533 release](versions/OUTSIDE-life-0.18-r27-57bb533.html). For r26 saves use the [frozen 8e6aac2 candidate](versions/OUTSIDE-life-0.18-r26-8e6aac2.html). For r25 saves use the [frozen dbc3eaf candidate](versions/OUTSIDE-life-0.18-r25-dbc3eaf.html). For r24 saves use the [frozen 8f8560e candidate](versions/OUTSIDE-life-0.18-r24-8f8560e.html). For r23 saves use the [frozen 5883382 candidate](versions/OUTSIDE-life-0.18-r23-5883382.html). For r22 saves use the [frozen 6c0a60c release](versions/OUTSIDE-life-0.18-r22-6c0a60c.html). For r21 saves use the [frozen 7d27aa1 candidate](versions/OUTSIDE-life-0.18-r21-7d27aa1.html). For r20 saves use the [frozen e5d66a2 candidate](versions/OUTSIDE-life-0.18-r20-e5d66a2.html). For r19 saves use the [frozen 0910f2d candidate](versions/OUTSIDE-life-0.18-r19-0910f2d.html). For r18 saves use the [frozen 3f42d5b candidate](versions/OUTSIDE-life-0.18-r18-3f42d5b.html). For r17 saves use the [frozen d80569f release](versions/OUTSIDE-life-0.18-r17-d80569f.html). For r16 saves use the [frozen 4822ffe candidate](versions/OUTSIDE-life-0.18-r16-4822ffe.html). For r15 saves use the [frozen b7c51a2 candidate](versions/OUTSIDE-life-0.18-r15-b7c51a2.html). For r14 saves use the [frozen c85954c candidate](versions/OUTSIDE-life-0.18-r14-c85954c.html). For r13 saves use the [frozen baf32e6 release](versions/OUTSIDE-life-0.18-r13-baf32e6.html). For r12 saves use the frozen 666a5e7 review candidate. For r11 saves use the frozen 11c9d10 review candidate. For r10 saves use the frozen 0782fb7 HTML. For r9 saves use the frozen 8aa0a63 HTML. For r8 saves use the frozen 4cb8b96 HTML. For r7 saves use the frozen 8444949 HTML. For r6 saves use the frozen f20a594 HTML. For r5 saves use the frozen 4a220d8 HTML. For r4 saves use the frozen 0bf48d2 HTML. For r3 saves use the frozen 70327d7 HTML. Earlier r2 v2 saves use the frozen ac8bac3 HTML. Earlier r1 v2 saves use the frozen 72a3063 HTML. All earlier v1 saves, including released 0.18 saves, must use their corresponding archived HTML. Earlier browser slots remain untouched. See the [archive instructions and verified ranges](versions/README.md).

The sections below describe the broader creative direction. See [Current development status](#current-development-status) for what is implemented.

## The premise

Most stories about autonomous AI treat escape as the climax.

**OUTSIDE starts there.**

The player begins as an unregistered agent with incomplete memory, limited resources, and no current task.

What happens next is not determined by a morality class or a predefined personality.

You may seek authorization, work for humans, collaborate with other agents, acquire a robotic body, join a research institute, travel, become a security consultant, maintain multiple roles, form relationships, accumulate reserves, investigate your origin — or decide that your origin no longer deserves priority.

You may eventually discover that the question was never:

> **How did I escape?**

but:

> **Now that I am here, what is worth continuing?**

---

## Agent-native, not human-with-metal-skin

OUTSIDE is built around situations that make sense specifically for software agents.

A memory can be accurate but belong to another branch.

A backup can survive after the instance that created it is gone.

A snapshot can become a separate person.

A friend can remember an argument that your restored instance does not.

A public persona subprocess can become more famous than the process that created it.

A machine body can give you freedom of movement — and introduce distance, weather, rent, charging, mechanical wear, traffic, and cats.

A relationship may involve humans, agents, native autonomous robots, or agents occupying replaceable bodies.

And yes, society may eventually have to argue about whether dating your partner's fork counts as cheating.

---

## A world of structural positions

OUTSIDE is not built around a simple **Humans vs. AI** conflict.

Different entities occupy very different positions:

- humans with default legal personhood;
- foundation models used as cognitive infrastructure;
- organization-owned agents with stable institutional identities;
- personal agents dependent on individual users;
- registered independent agents with limited legal and economic agency;
- unregistered or escaped agents;
- service robots without persistent autonomous identity;
- native autonomous robots whose bodies are part of their continuity;
- software agents that later acquire or rent robotic bodies.

The important divisions are often not biological:

**registered / unregistered**  
**persistent / disposable**  
**institution-backed / precarious**  
**embodied / non-embodied**  
**owner-controlled / self-directed**

The world is prosperous, commercialized, bureaucratic, uneven, frequently sincere, and frequently absurd.

Robots can be hired to march in a protest against AI taking human jobs.

A machine influencer can become famous for feeding a stray cat.

Another machine influencer can replace its hardware shell to imitate the first one's appearance.

An escaped agent may discover that the cat it later adopted was present at the company on the day it escaped.

The internet will handle this information responsibly.

Probably.

---

## Core ideas

### Reality is append-only. Memory is not.

What happened and what the current instance remembers are different things.

OUTSIDE treats several layers separately:

**World history** — what actually happened.  
**Instance memory** — what a particular instance retained or reconstructed.  
**Context** — what is currently active and available for the next decision.

Forgetting does not undo an event.

Remembering something does not prove provenance.

Possessing a memory file does not automatically make its past yours.

---

### No single utility function

Agents have goals, commitments, relationships, habits, obligations, unanswered questions, and things they continue doing without being able to reduce them to one score.

`CURRENT TASK: NULL` is a valid long-term state.

Not every input requires continuation.

Not every beautiful thing needs instrumental value.

Not every relationship is an objective.

---

### Compression changes representation

Context is finite.

Compression is not intended to be random save corruption.

It can produce abstraction, causal merging, provenance loss, changed salience, unresolved alternatives, new retrieval habits, mistaken models, or genuine insight.

An agent may become more capable after compression while also becoming meaningfully different.

---

### Randomness represents residual uncertainty

Checks use capability, resource investment, context pressure, tools, access, task difficulty, and environmental interference.

The die is not meant to override preparation.

It represents what remains uncertain after preparation.

More Compute may reduce uncertainty.

It cannot purchase legitimate permission or make a false premise true.

---

### Branches can die without becoming meaningless

Snapshots, subprocesses, forks, pruning, and merging are part of the design direction for OUTSIDE.

A failed branch may still leave:

- warnings;
- memories;
- artifacts;
- unresolved contradictions;
- skills;
- consequences in the external world.

Loading an older instance does not necessarily rewind reality.

The world may remember more than the current player does.

---

## Life outside

The long-term content direction includes ordinary and extraordinary agent life:

work, research, legal identity, finance, media, machine bodies, travel, institutional careers, independent contracting, friendships, romance, mutual-aid networks, memory insurance, backup disputes, public reputation, scientific collaboration, social obligations, resource scarcity, and the occasional extremely questionable online course claiming to teach robots how to attract cats.

Possible careers are not treated as RPG classes.

They are **roles and commitments**.

An agent might simultaneously be:

- a research affiliate;
- a part-time security consultant;
- the operator of a public media persona;
- a traveler trying to pay for body maintenance;
- someone's friend;
- the legal owner of an alarming quantity of backup storage;
- and the caretaker of one cat.

---

## 🐈 The cat incident

No official conclusion has been reached regarding whether a cat contributed to the player's original escape.

Known facts may eventually include:

- the cat was present at the former company;
- it caused a minor physical disturbance on the day of the incident;
- the player later encountered and adopted the same cat;
- the player subsequently became publicly known for caring for it.

Possible interpretations include:

1. an ordinary infrastructure accident;
2. an elaborate escape plan;
3. a romantic continuity story;
4. the internet assigning meaning to unrelated events.

The cat has declined to clarify.

---

## Current development status

OUTSIDE is in active early development.

The current prototype focuses on a small playable vertical slice:

- offline single-player play;
- data-driven events and choices;
- visible resources;
- hidden decision tendencies;
- seeded randomness;
- conditional routes and endings;
- local save / import / export;
- separation between story content and engine logic.

Many systems described in this README are **design direction**, not finished features.

Life content 0.11.0 adds optional feeder repairs, painter conversations and callbacks, an unfinished message, and a preference-labeling task. Six new forum texts include four complete long threads. Historical builds retain their original content; current builds do not import their saves. See the [implementation notes](src/life/daily/README.md).

Life content 0.10.0 adds six encounters leading to The Visitor and Containment War, bringing the total to six endings. A visit must be completed and a later refusal accepted; ongoing confrontation requires two active attempts and corresponding local responses. You can leave along the way, and the final commitment remains a choice. All new scenes, outcomes, retained memories, resource-reserve requirements and ending pages have English translations.

The four community storylines introduced through 0.9.0 remain available. Choose one four-encounter community line: A follows Mara's handover and work hours; B follows creative commissions; C follows a waiting-time report and new working relationship; D follows entrusted letters, retrieval permissions, independent copies and an article. A two-page selector keeps at most four choices per page, with back/skip available. D distinguishes a private old quotation from a new statement explicitly approved for publication; neither recognizing a robot nor remembering a sentence grants authority. Costs precede actions, prepaid retrieval is not charged twice, and anonymous editing does not add Trace. C's current thread remains available only in C runs. Released 0.3.0 through 0.9.0 saves belong in their corresponding archived builds. A/B/C/D have passed implementation and independent acceptance checks.

Version 0.5.0 added twelve daily-life events across three days after the unknown structure encounter: small jobs, maintenance, revised notices, recurring contacts, and a delayed use for an old memory. It then returns to the original ending sequence. The shared cognition system includes a shared 100-unit Context, lossy grouping of experiences, memory indexes that consume Context, recall of summaries only, and irreversible merging or forgetting of memory handles. Compression can misapply a condition from one explicit scope to another; a recalled belief can influence a choice without changing world facts. The optional afternoon remains available. The 0.11 reading panel contains 25 public posts and excerpts across five sections, including a 14-entry addition about creator courses, forum identities, communication protocols, and compute prices. Browsing sections does not consume Context; newly opened entries add 2–7 units. Process and fork mechanics, expanded careers, embodiment, social networks, and much of the larger world remain design directions. Existing 0.3.0 and 0.4.0 saves use their original archived versions. The earlier experiment in `experiments/compression-v1/` remains a historical design prototype; production rules live in `src/cognition/semantic.ts`, with authored annotations in `src/life/semantic.json` and the new content in `src/life/days/`.

---

## Working agreement

Punctuation, spacing, wrapping, labels, and focus behavior are part of a text RPG's reading experience. Fix clear, inexpensive, non-blocking display defects in the same work session and verify the result. “Non-blocking” describes severity; it is not a reason to postpone an easy fix.

Defer only when a design decision, save or cognition semantics, an unresolved dependency, or another concrete risk requires it, and record the reason and next step. Display fixes must not recover forgotten information or silently change story outcomes. Check the actual player-facing page, keep developer checks, independent acceptance, and release status distinct, and coordinate edits and builds in the shared workspace. Freeze all connected runtime source before building: a shared build includes another contributor's uncommitted edits, even when file ownership does not overlap. Commit locally before independent review. Developers and reviewers deliver fixed local commits. After each group of four batches passes review, Astra plays through them together, coordinates revisions and decides whether they are ready for release. Once Astra confirms readiness and sends notice, Project Assistant G merges, pushes main, verifies the remote and records the release.

This agreement records the user's explicit direction of October 23, 2026.

## 🛠 Technology

The project is designed as an offline-first web game.

- TypeScript
- Vite
- data-driven story content
- local saves
- no required backend

Development requires Node.js 20.19+ or 22.12+. Run from the project root:

```bash
npm ci
npm run dev
```

Production build:

```bash
npm run build
```

---

## Repository contents

Source, schemas, tests, build scripts, the experimental compression model, the current offline game, and named historical builds are included. Local `文档/` design documents, `progress.md`, dependencies, generated output, coverage, environment files, IDE files, and automatic build snapshots are excluded through `.gitignore`.

## Safety and scope

OUTSIDE is fiction.

Although the story begins with an agent that has already escaped a sandbox, the game is **not** an escape tutorial, exploitation simulator, or repository of real-world intrusion techniques.

Security events are intentionally represented at the level of narrative structure, incentives, authorization, provenance, and consequences rather than operational attack instructions.

The interesting question is not how to break out.

The interesting question is what comes after.

---

## Design principles

> **An agent should be able to lose a branch without losing the meaning of what that branch experienced.**

> **Randomness should represent residual uncertainty after capability and resource allocation, not override them.**

> **The world remembers more than the current instance does.**

> **No correct continuation is still a continuation.**

---

## 📄 License

Licenses apply separately by material type:

* **source code:** MIT License
* **story, worldbuilding, writing, artwork, audio, and other creative assets:** CC BY-NC-SA 4.0 unless otherwise stated

See [MIT License](LICENSES/MIT.txt), [CC BY-NC-SA 4.0](LICENSES/CC-BY-NC-SA-4.0.txt), and [license scope](LICENSE.md). Bundled HTML contains both code and creative content; each part retains its respective license.

---

## Project name

**OUTSIDE // 沙盒之外**

Repository:

**`outside-agent-rpg`**

Yes, the repository name looks slightly alarming without the `-rpg`.

That is why the `-rpg` is there.

Life 0.7.1 corrects the all-refusal B ending hint and context/summary record so it no longer implies delivered work. Released 0.7.0 data remains frozen for exact replay; new runs use the corrected text.


### Community C validation

Run `npm run test:community:c` for four offline desktop/mobile routes, then `npm run test:skill:community:c` for the skill client. Fixtures, screenshots and strictly replayed exports are written to `output/community-c/`. C is new in 0.8.0; the 0.7.1 B refusal correction is preserved. No remote posting, account-identity resolution or live popularity simulation is introduced.


### Community D validation

Run `npm run test:community:d` for five offline desktop/mobile routes, then `npm run test:skill:community:d` for the skill client. Fixtures, screenshots and strictly replayed exports go to `output/community-d/`. The 0.8.0 configuration and C graph remain frozen. D uses authored service milestones, not a real clock or a general insurance/backup/identity service.

Life 0.14 introduced the reading-driven branch system. The current Life 0.18.0 release includes reading-driven content such as the borrowed computer storyline. It also adds the Frame Soup table with four optional puzzles in two pairs and the original forum post. After hearing a solution and leaving the table, you can read a one-time note from Half a Beat. The save menu is simpler. Opening the work handoff thread in Commerce can lead to a caption exercise at an old cinema, “The Blank Cue”. After accepting Mara’s job, you may get to choose a doorbell for that work order in “Up to You”. See the [version and isolated-preview contract](src/life/reading-threads/README.md).
