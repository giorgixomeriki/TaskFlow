
# Phase 2 — Master Implementation Roadmap
### Unified Platform: Workspace · Learning Center · English Coach

**Status:** Execution blueprint. Architecture is frozen per the finalized spec; this document sequences the build.
**Author:** Staff Engineering / TPM pass over the three existing codebases (TaskFlow, SkillArena, Personal English Coach) as of 2026-08-07.
**Estimation basis:** Solo senior engineer working with AI pair-programming (Claude Code), not a team-sprint model. "Days" below are focused working days, not calendar days.

---

## 0. Scope Assumptions (locked in this session — revisit only if wrong)

These three decisions were resolved with the project owner before this roadmap was written, because they materially change the critical path:

1. **Runtime unification: single .NET modular monolith.** The three codebases are currently on incompatible runtimes — TaskFlow is Node.js/Express/Prisma, SkillArena is ASP.NET Core **.NET 9** (Clean Architecture, EF Core, MediatR), Personal English Coach is ASP.NET Core **.NET 10** (Clean Architecture, EF Core, MediatR, ASP.NET Identity). A literal in-process "modular monolith" requires one runtime. **TaskFlow is ported from Node/Express/Prisma into .NET/Clean Architecture** to match the other two, since SkillArena and PEC already share the target pattern and PEC in particular is production-quality (281 backend + 53 frontend tests passing).
2. **TaskFlow's extra domains (Finance, Habit, Gym, "Cognitive Performance OS") fold into the Workspace module as sub-modules**, rather than becoming top-level modules or being descoped. They are ported alongside Task/Subtask/Attachment/Focus.
3. **PEC's Identity pattern (ASP.NET Core Identity, roleless, rotating hashed refresh tokens, device-tracked, replay-detectable) is the seed for the shared Identity module.** It is materially more mature than SkillArena's (plaintext `RefreshToken` string on the `User` row, no rotation, no revocation) and TaskFlow's (bcrypt + long-lived JWT, no refresh flow at all). Both other apps' auth is retired, not merged in.

Two design calls made in this pass that don't require sign-off (normal architect judgment, easily reversible):

- **Gamification absorbs currency/XP/rating fields that currently live on domain `User` rows.** TaskFlow's `User.totalCoins` and `Skill/UserSkill` (XP, level) and SkillArena's `User.EloRating` all move out of their domain aggregates into the shared Gamification module, addressed by `UserId`. Domain modules stay logic modules; Gamification stays a shared engine (see [M4](#m4--gamification-v1)).
- **AI usage is unified behind one provider abstraction.** TaskFlow currently calls the Anthropic SDK directly inside a controller (`server/src/controllers/ai.controller.js`); SkillArena has a stubbed `ClaudeAIService` in Infrastructure. Both collapse into the shared AI module (see [M6](#m6--ai-module-unification)).

---

## 1. Complete Project Timeline

Twelve milestones, `M0`–`M11`, sequenced by real dependency order rather than the example ordering in the brief (justification inline). Each is independently buildable and shippable behind a feature flag or an unreleased route — none requires a later milestone to compile or demo.

| # | Milestone | One-line goal | T-shirt | Solo-dev days |
|---|---|---|---|---|
| M0 | Foundation & Repo Consolidation | One solution, one module-host pattern, CI skeleton | M | 4–6 |
| M1 | Identity (shared) | One login for all three products | L | 8–10 |
| M2 | Shared Kernel Skeleton | Cross-cutting contracts: module registration, event bus, API gateway, AI/Analytics/Notifications/Gamification interfaces | L | 8–10 |
| M3 | English Coach Module | Port PEC's working, tested domain into the monolith | L | 10–14 |
| M4 | Gamification v1 | XP/Level/Currency/Badges engine, wired to English Coach | M | 6–8 |
| M5 | Learning Center Module | Build out SkillArena's Duels/Elo/Leaderboard/Achievements | XL | 14–18 |
| M6 | AI Module Unification | One provider abstraction for all three domains | M | 5–7 |
| M7 | Workspace Module | Port TaskFlow (Task/Subtask/Focus + Finance/Habit/Gym/Cognitive) | XL | 18–24 |
| M8 | Analytics Module | Cross-module event pipeline + dashboards | M | 6–8 |
| M9 | Notifications Module | In-app + email/push, triggered by domain events | M | 5–7 |
| M10 | Cross-Module Integration & Unified Dashboard | Single frontend shell, unified nav, cross-module widgets | L | 8–12 |
| M11 | Production Hardening & Launch | Observability, security review, load test, cutover | M | 6–8 |

**Total: ~98–124 focused solo-dev days** (roughly 5–7 calendar months at sustainable part-time/evenings pace, or ~3–4 months full-time). This is a rewrite-scale project, not a refactor — size the calendar expectation accordingly.

### Why this order, not the example order

The brief's example (`Foundation → Identity → Shared Kernel → English → Learning → Workspace → AI → Cross-module → Dashboard → Production`) is *close* to correct and is mostly preserved. Three changes, each justified by what's actually in the repos:

- **English Coach ports before Learning Center**, not "English then Learning" as a coincidence of naming but as a deliberate risk sequencing: PEC is a *finished, tested, working* Clean Architecture app (281+53 tests). SkillArena is a *scaffold* — Domain entities exist, but the Application layer is empty and the only controller is the default `WeatherForecastController`. Porting PEC first proves the "merge a real, working module into the monolith" pattern against the highest-quality codebase, with a safety net (its own test suite) to catch integration mistakes. Building Learning Center is closer to greenfield work and is safer to attempt *after* the module-host pattern is validated, not before.
- **Gamification gets a v1 milestone (M4) between English Coach and Learning Center**, rather than being folded silently into "Shared Kernel." English Coach doesn't need gamification to function, but standing up a thin, real Gamification engine right after the first working module — instead of waiting until Learning Center demands it — means Learning Center is built *against* a working Gamification contract from day one instead of bolting one on after the fact. This also gives Workspace (M7, the largest module) a proven Gamification integration pattern to copy for its Skill/XP/coins migration.
- **AI unification (M6) sits before Workspace (M7), not after.** TaskFlow's AI usage (task-advice) is simple; SkillArena's (question generation) is more demanding and touches Learning Center directly. Building the shared AI abstraction once Learning Center's real AI needs are known (M5), then handing Workspace a finished abstraction to consume, avoids building the AI module twice.

---

## 2. Dependency Graph

```mermaid
graph TD
    M0[M0 Foundation] --> M1[M1 Identity]
    M1 --> M2[M2 Shared Kernel Skeleton]
    M2 --> M3[M3 English Coach]
    M2 --> M6pre[AI contracts drafted]
    M3 --> M4[M4 Gamification v1]
    M4 --> M5[M5 Learning Center]
    M2 --> M5
    M5 --> M6[M6 AI Unification]
    M6 --> M7[M7 Workspace]
    M4 --> M7
    M3 --> M8[M8 Analytics]
    M5 --> M8
    M7 --> M8
    M2 --> M9[M9 Notifications]
    M8 --> M9
    M3 --> M10[M10 Cross-Module Dashboard]
    M5 --> M10
    M7 --> M10
    M8 --> M10
    M9 --> M10
    M10 --> M11[M11 Production Hardening]
```

**Module dependency direction (steady state, post-migration):**

```
Identity  ←── everything (all modules resolve UserId against Identity; nothing reverses this)
Identity → Gamification → {Learning Center, Workspace, English Coach}
Identity → AI → {Learning Center, Workspace}   (English Coach has no AI surface in current scope)
Identity → Analytics ← {Workspace, Learning Center, English Coach}   (domain modules emit events; Analytics never calls back into them)
Analytics → Notifications   (notification triggers are analytics-event-driven, not polled)
```

The rule enforced throughout: **domain modules (Workspace, Learning Center, English Coach) never reference each other directly.** They only depend on shared modules (Identity, AI, Analytics, Notifications, Gamification), and shared modules never depend on domain modules. This is the actual architectural invariant that makes it a *modular* monolith instead of a ball of mud with fewer deploy targets — it should be enforced by an architecture test (see [Testing Strategy](#6-testing-strategy)), not just code review discipline.

---

## 3. Critical Path

**Hard critical path (single-threaded, cannot parallelize):**

`M0 → M1 → M2 → M3 → M4 → M5 → M6 → M7 → M10 → M11`

This is the load-bearing chain. Identity blocks literally everything (every table in every module has a `UserId` foreign key into it). The Shared Kernel skeleton blocks every module port, because it defines *how* a module registers itself, gets its own DbContext/schema, and exposes contracts — building a module before this exists means rebuilding its plumbing later. Gamification-before-Learning-Center and AI-before-Workspace are critical-path items for the reasons in §1.

**What can run in parallel, and with whom:**

- **M8 (Analytics) and M9 (Notifications)** don't block M5/M6/M7 and can be staffed in parallel with Learning Center or Workspace once M3 (English Coach) has produced the first real domain events to design the event schema against. If this is a solo effort, defer them — they're valuable but not gating.
- **Frontend shell work for M10** (routing, nav, design system unification) can start as soon as M1 (Identity) issues real tokens — the shell can be built against a single working login before every module is ported, then modules get slotted in as they land. This is the one place where starting "early" (before its formal dependency M7 completes) is worth doing, because a unified shell built at the end, all at once, is a much larger and riskier milestone than one grown incrementally.
- **Content/data work** (SkillArena's question banks, TaskFlow's habit/gym seed data) is decoupled from code and can happen anytime, by anyone, independent of the engineering critical path.
- **TaskFlow's uncommitted Cognitive Performance OS work** (visible in the current git status — new controllers, routes, services, 8 new frontend pages, none committed) should be **finished and committed on the Node/Express side *before* M7 starts porting Workspace**, not mid-port. Porting a moving target doubles the work; freeze TaskFlow's feature surface first.

**The single biggest schedule risk is M5 (Learning Center) and M7 (Workspace), both `XL`.** M5 is large because there's almost nothing to port — Duels, Elo, Leaderboard, Achievement logic, and AI question generation are all being *built*, not moved. M7 is large because TaskFlow is the broadest codebase (9 Prisma models beyond core auth, 4 folded sub-domains) and every line of it is a cross-language rewrite, not a copy. Budget contingency against these two specifically, not the schedule as a whole.

---

## 4. Git Strategy

**Repositories:** Consolidate to **one repository** (the current `taskflow` working tree is the natural host, since it already contains `SkillArena/` and `personal-english-coach/` as subdirectories). A single repo is correct for a modular *monolith* — one build, one deploy, one version — whereas today's three separate `.git` histories (SkillArena and personal-english-coach both currently have their own `.git`) actively work against that goal.

- Preserve history: import SkillArena and PEC into the monolith repo with `git subtree add` (not a fresh copy-paste), so `git blame`/`git log` on ported files still resolves to their original authorship and reasoning. Do this once, at the start of M0, before any module-porting work touches those files — a subtree merge after edits have started loses the point of preserving history.
- After the subtree import, delete the nested `.git` directories inside `SkillArena/` and `personal-english-coach/` so they stop being submodule-like landmines.

**Branching model:** Trunk-based development with short-lived feature branches, one per milestone-sub-task (not one giant branch per `M#`). A milestone this large left on one branch for two weeks becomes unmergeable; land it in `Task`/`Subtask`-sized slices (see §9) directly reviewed against `main`.

- `main` is always deployable. No long-lived `develop` or `release` branches — with a solo-dev + AI-pairing cadence, the overhead of GitFlow-style branch hierarchies outweighs the benefit at this team size.
- Branch naming: `m<N>/<short-slug>`, e.g. `m3/port-vocabulary-domain`, `m7/finance-submodule`. Makes it trivial to see which milestone any open branch belongs to.

**Release strategy:** Continuous deployment to a staging environment on every merge to `main`; manual promotion to production. No versioned release trains — this isn't a distributed package with external consumers, so semver-style releases add ceremony without benefit. Tag production deploys (`prod-2026-08-15`) for rollback reference, not for release planning.

**Feature flags:** Required for every module port, not optional. Each of M3/M5/M7 should ship behind a flag (`ff.workspace.v2`, `ff.learningCenter.v2`, `ff.englishCoach.v2`) so the new .NET module can be deployed dark, smoke-tested against production data shape, and cut over per-module rather than in one big-bang release. Use a simple config-driven flag (appsettings + a `FeatureFlags` table readable at runtime) — this doesn't need a SaaS flagging product at this scale.

**Migration branches:** For each module port, keep the **old codebase (Node/Express for TaskFlow, empty scaffold for SkillArena, existing PEC repo state)** untouched on its own branch/tag as a rollback reference (`legacy/taskflow-node`, `legacy/skillarena-scaffold`, `legacy/pec-standalone`) until that module's M-milestone is confirmed stable in production for at least one full week. Do not delete the old Express server or its Prisma schema until M7 is verified — it's the fastest rollback path if the .NET Workspace module has a data bug.

---

## 5. CI/CD Strategy

**Build pipeline (GitHub Actions, since the repo is already on GitHub-flavored tooling):**

1. `dotnet restore` + `dotnet build` for the solution (all `.csproj` projects: Domain/Application/Infrastructure/Api per module, plus shared-kernel projects).
2. `npm ci` + `npm run build` (or `tsc -b && vite build`) for the unified frontend.
3. Fail fast on build warnings treated as errors for nullable-reference violations (PEC's codebase already does this — carry the convention forward monolith-wide) — this is free regression protection during the Node→.NET port, where null-handling bugs are the single most likely mistake.

**Testing pipeline (runs on every PR, blocks merge on failure):**

1. Unit tests per module (`dotnet test` filtered by project).
2. Architecture tests (module-boundary enforcement — see §6) run **before** integration tests, since a boundary violation is cheaper to catch than a failing integration test caused by one.
3. Integration tests against a real ephemeral Postgres (Testcontainers — PEC's existing `PersonalEnglishCoach.IntegrationTests` project already establishes this pattern; extend it monolith-wide instead of introducing a second approach).
4. Frontend unit/component tests (Vitest — already used by PEC's frontend; adopt for the unified frontend rather than introducing Jest).
5. E2E smoke suite (Playwright) against a docker-composed full stack, gated to run on PRs touching `main` app-shell code or any module's public contracts — not on every doc change, to keep PR feedback fast.

**Deployment pipeline:**

- **Staging**: auto-deploy on every merge to `main`. Runs full E2E suite post-deploy; a failure here pages nobody but blocks promotion.
- **Production**: manual promotion trigger (one click) after staging E2E is green. Blue/green or rolling deploy — the monolith is a single deployable, so a bad deploy needs a fast, single-command rollback (redeploy previous image tag), not a multi-service rollback dance.
- TaskFlow already has a `server/railway.json` — Railway is the existing deployment target and the path of least resistance for the monolith's first production home; re-evaluate only if the .NET monolith's resource profile (memory, cold-start) doesn't fit Railway's model well in practice.

**Environments:** `local` (docker-compose Postgres, matching PEC's existing pattern of a single `docker-compose.yml` with one Postgres service) → `staging` → `production`. No separate `qa` environment at this scale — staging serves that purpose.

**Database migration flow:**

- One EF Core `DbContext` **per module**, each owning its own Postgres **schema** (`identity`, `workspace`, `learning_center`, `english_coach`, `gamification`, `analytics`, `notifications`) inside a single physical database. This is what makes it a *modular* monolith at the data layer too: modules don't share tables, they share a database server for operational simplicity.
- Migrations are per-module (`dotnet ef migrations add --project Modules/Workspace/Infrastructure`), applied in module-dependency order at deploy time (Identity's schema migrates before any module that FKs into it).
- No cross-schema foreign keys except `UserId → identity.Users.Id`. Anything that looks like it needs a cross-module FK (e.g., Gamification needing to know about a specific Task) is a signal that it should be an event/reference-by-ID instead — enforce this in code review and the architecture test suite.

---

## 6. Testing Strategy

| Layer | Tooling | What it catches | Owner module scope |
|---|---|---|---|
| **Unit** | xUnit (backend), Vitest (frontend) | Domain logic correctness — scheduler math (already 281 tests in PEC), Elo calculation, XP curves, validators | Per-module, runs on every commit |
| **Integration** | xUnit + Testcontainers Postgres | Repository/EF Core mapping, migrations actually apply, MediatR pipeline behaviors (validation, logging) | Per-module, runs on every PR |
| **Architecture** | `NetArchTest` or `ArchUnitNET` | Module-boundary violations: Workspace referencing Learning Center's types, a domain module bypassing Gamification's public interface to write directly to its schema, Domain projects referencing Infrastructure (dependency-rule violations Clean Architecture is supposed to prevent) | Solution-wide, runs on every PR, **fails the build** — this is the test suite that actually protects "modular monolith" from decaying into "monolith" |
| **End-to-End** | Playwright | Real user flows across module boundaries: register → complete a vocabulary review → see XP appear on the unified dashboard → see a notification | Cross-module, runs on PRs touching shell/contracts, and nightly on `main` |
| **Performance** | k6 or NBomber | Elo/leaderboard queries under load (Learning Center is the highest write-contention module — every duel writes a rating), Gamification's XP-write hot path (every domain event touches it) | Targeted at M5, M7, M11 — not needed before there's real load-bearing logic to test |
| **AI** | Golden-file/snapshot tests against recorded Claude responses + a small live-call smoke suite | Prompt regressions (a prompt edit silently breaking JSON-shape parsing, e.g. TaskFlow's `ai.controller.js` expects a strict JSON contract from Claude with no schema validation today — that's a real bug waiting to happen and should become a typed contract test), cost/latency budget regressions | M6 onward |
| **Regression** | Full suite re-run against each legacy app's known behavior before its old codebase is retired | Confirms the .NET port didn't silently change behavior (e.g., PEC's idempotent review-submission guarantee, TaskFlow's streak-bonus-coin logic) | Per module, immediately before its `legacy/*` branch is allowed to be deleted |

**Test-count expectation, not aspiration:** PEC already proves 281 backend + 53 frontend tests is achievable for a domain of its size at this pattern. Use that as the density benchmark per module rather than an arbitrary coverage percentage target.

---

## 7. Technical Debt Strategy

Concrete debt found while reading the three codebases, prioritized by when it must be paid down relative to the milestone schedule — not a generic checklist.

| # | Debt | Where | Severity | Pay down when |
|---|---|---|---|---|
| 1 | Refresh token stored as plaintext string on `User`, no rotation/revocation | SkillArena `Domain/Entities/User.cs` (`RefreshToken`, `RefreshTokenExpiresAt`) | High (security) | Never carried forward — resolved *by construction* in M1, since SkillArena's auth is retired in favor of PEC's pattern, not merged |
| 2 | No refresh-token flow at all; long-lived JWT only | TaskFlow `server/src/utils/jwt.js`, `auth.middleware.js` | High (security) | Same — resolved by construction in M1 |
| 3 | Direct third-party SDK call inside a controller, no retry/rate-limit/cost tracking, unvalidated JSON-shape contract with the model | TaskFlow `server/src/controllers/ai.controller.js` | Medium | M6 (AI Unification) — don't port this pattern into .NET, replace it |
| 4 | Gamification state (`totalCoins`, `XP`, `level`, `EloRating`) embedded directly on domain aggregates instead of owned by a dedicated module | TaskFlow `User.totalCoins`, `UserSkill`; SkillArena `User.EloRating` | Medium | M4/M7 — migrated out during the relevant module's port, not left in place "for now" |
| 5 | `DailyRoutine.routineJSON` stored as an untyped JSON string column | TaskFlow `server/prisma/schema.prisma` | Low–Medium | M7, when the Cognitive sub-module is ported — model it as a real typed table or `jsonb` with a schema, not a string blob |
| 6 | CORS policy allows any `http://localhost:*` origin by design | TaskFlow `server/src/app.js` | Low (dev-only, but must not leak to prod config) | M0 — set the production CORS allowlist explicitly and narrowly when the pipeline is stood up; don't inherit the permissive dev rule into any prod config file |
| 7 | SkillArena backend is a scaffold, not an implementation — Domain entities exist but Application layer is empty, only controller is the default `WeatherForecastController` | `SkillArena/backend/SkillArena.Application`, `.../API/Controllers` | N/A — not debt, a gap | Addressed directly by M5, not a pre-cleanup step |
| 8 | Uncommitted, cross-cutting working-tree state at the start of Phase 2 (Cognitive Performance OS controllers/routes/services/pages, plus unrelated modified files: `.claude/settings.local.json`, `schema.prisma`, `app.js`, `Sidebar.jsx`, `App.jsx`) not yet organized into logical commits | TaskFlow working tree | Medium (process, not code) | M0, before Workspace porting starts — commit this work on the Node side in logical units first (see Critical Path note in §3); porting a dirty, half-committed tree multiplies M7's risk |
| 9 | No automated tests found in TaskFlow (`server/`, `client/`) at all | TaskFlow | Medium | Not "fixed" — moot, since M7 is a full rewrite; the .NET Workspace module is built test-first from day one instead of retrofitting tests onto JS that's about to be deleted |
| 10 | Frontend written in plain JS, not TypeScript (TaskFlow client only — SkillArena and PEC frontends are already TS) | `client/src/**/*.jsx` | Low–Medium | M10, when the unified frontend shell is built — the new shell is TypeScript from the start; JS files are only ported in as they're rewritten per-module, not converted en masse |

**Ordering principle:** security debt (1, 2) is resolved *by construction* because the identity systems it lives in are being replaced outright — no separate remediation task needed. Everything else is paid down at the natural point a milestone already touches that code, never as a standalone "cleanup sprint," because a standalone cleanup sprint on code that's about to be rewritten is wasted effort.

---

## 8. Development Order — Backlog

Full `Epic → Feature → Story → Task → Subtask` depth is provided for **M0 and M1** as a worked template (these are the next actionable milestones). M2 onward are broken to `Epic → Feature → Story` — subtasking them now, before M0/M1 land and possibly change assumptions, would mostly be thrown away. Decompose each milestone to Task/Subtask at the start of its own sprint, following the M0/M1 pattern below.

### Epic: M0 — Foundation & Repo Consolidation

**Feature: Repository consolidation**
- Story: Import SkillArena and PEC into the monolith repo with history preserved
  - Task: `git subtree add` SkillArena into `modules/learning-center/`
    - Subtask: Verify `git log -- modules/learning-center` still resolves pre-import commits
  - Task: `git subtree add` PEC into `modules/english-coach/`
    - Subtask: Verify `git log -- modules/english-coach` still resolves pre-import commits
  - Task: Remove nested `.git` directories and any submodule config left behind
- Story: Commit TaskFlow's dirty working tree in logical units before porting starts
  - Task: Commit Cognitive Performance OS controllers/routes/services as one logical change
  - Task: Commit Cognitive Performance OS frontend pages as one logical change
  - Task: Separately review and commit/revert the unrelated modified files (`.claude/settings.local.json`, `schema.prisma`, `app.js`, `Sidebar.jsx`, `App.jsx`)

**Feature: Solution scaffolding**
- Story: Stand up the empty modular-monolith solution shape
  - Task: Create solution with `Modules/{Identity,Workspace,LearningCenter,EnglishCoach}` and `SharedKernel/{AI,Analytics,Notifications,Gamification}` project groups, each `Domain/Application/Infrastructure` split
    - Subtask: Wire each module's `Infrastructure` project to its own EF Core `DbContext` and Postgres schema
    - Subtask: Add a `Modules/*/Api` project per domain module, `SharedKernel/*/Api` where a shared module needs its own endpoints (none should, initially — shared modules are consumed in-process)
  - Task: Define the module-registration contract (an `IModule` interface with `RegisterServices(IServiceCollection)` + `MapEndpoints(...)`) that every module implements, called once from the host `Program.cs`
  - Task: Stand up the single ASP.NET Core host project that composes all modules

**Feature: CI skeleton**
- Story: Get a green build/test pipeline before any real feature code exists
  - Task: GitHub Actions workflow: restore/build solution, run (currently empty) test projects
  - Task: Add the architecture-test project (empty ruleset placeholder) so the CI gate exists before there's anything to violate
  - Task: docker-compose for local Postgres, single instance, schema-per-module

### Epic: M1 — Identity (Shared)

**Feature: Port PEC's identity pattern as the shared Identity module**
- Story: Bring ASP.NET Core Identity + rotating refresh tokens into `Modules/Identity`
  - Task: Port `RefreshToken` entity and rotation/revocation logic from PEC as-is (`Domain/Entities/RefreshToken.cs` is already correct — SHA-256 hash, device info, replay detection)
  - Task: Port PEC's Register/Login/Refresh/Logout MediatR commands into `Modules/Identity/Application/Auth`
  - Task: Configure ASP.NET Identity as roleless (matching PEC's existing convention) — no role system needed yet across any of the three products
- Story: Retire SkillArena's and TaskFlow's auth in favor of shared Identity
  - Task: Delete SkillArena's `User.RefreshToken`/`RefreshTokenExpiresAt` plaintext fields at the Domain-entity design stage (never migrate this data — force a re-login on cutover, it's fine for a personal project's existing tiny user base)
  - Task: Map TaskFlow's `User` (bcrypt password) to a data-migration script that creates a corresponding Identity user and forces a password reset (bcrypt hash isn't Identity's hash format — don't attempt a byte-compatible migration)
- Story: Cross-module `UserId` contract
  - Task: Define the shared `UserId` value object / claim shape every other module resolves against
  - Task: JWT access token + rotating httpOnly-cookie refresh token issuance endpoint, matching PEC's existing client contract so the frontend integration is a known quantity

**Feature: Identity data migration**
- Story: Bring existing TaskFlow, SkillArena (if any real users), and PEC users into the unified Identity store
  - Task: Export existing user tables from each source DB
  - Task: Write and dry-run a migration script per source, idempotent and re-runnable
  - Task: Cutover plan: run migration, invalidate old sessions, communicate re-login requirement (single-user/personal-project scale, but still a real cutover step)

---

### Remaining milestones — Epic/Feature/Story only

**Epic: M2 — Shared Kernel Skeleton**
- Feature: Module registration & composition host — Story: `IModule` contract finalized against a real second module (not just Identity); Story: per-module schema migration ordering at startup
- Feature: In-process event bus — Story: domain-event publish/subscribe contract (e.g., MediatR `INotification` conventions extended monolith-wide); Story: event schema versioning convention (events are the one thing every future module depends on — get the envelope right once)
- Feature: Shared module contracts (interfaces only, no implementation yet) — Story: `IAiProvider`, `IAnalyticsSink`, `INotificationSender`, `IGamificationEngine` public interfaces, each in its own `SharedKernel/*/Application` project so domain modules can compile against them before the implementations exist
- Feature: API Gateway/BFF routing — Story: single public API surface (`/api/workspace/*`, `/api/learning-center/*`, `/api/english-coach/*`) mapped to internal module endpoints

**Epic: M3 — English Coach Module**
- Feature: Port Domain layer as-is (Vocabulary*, SpacedRepetition/*, UserProfile, ContentPackImportBatch) — Story per entity/aggregate
- Feature: Port Application layer (Auth is dropped — now uses shared Identity; Profile/Review/Vocabulary/ContentImport ported) — Story per feature folder
- Feature: Port Infrastructure (EF Core mappings, content-pack import pipeline) — Story: re-point `UserId` FKs at shared Identity instead of PEC's own Identity tables
- Feature: Port frontend (`features/vocabulary`, `features/review`, `features/dashboard`, `features/settings`) into the unified frontend shell — Story per feature folder
- Feature: Regression-verify against PEC's existing 281+53 test suite, ported and green in the new host

**Epic: M4 — Gamification v1**
- Feature: XP/Level engine — Story: define XP-award event contract, level curve, first consumer wired to English Coach (e.g., XP per completed review session)
- Feature: Currency/wallet — Story: generalize TaskFlow's coin concept into a module-agnostic wallet, addressed by `UserId`
- Feature: Badges/Achievements skeleton — Story: define achievement-rule contract (not full rule engine yet — Learning Center in M5 will be the first real consumer of complex rules)

**Epic: M5 — Learning Center Module**
- Feature: Domain build-out on top of existing entities (`Duel`, `Achievement`, `Question`, `DuelQuestion`, `Topic`) — Story per aggregate's command/query set (largely net-new, Application layer is currently empty)
- Feature: Elo rating — Story: migrate SkillArena's embedded `EloRating` into Gamification as a rating-type extension; Story: Elo computation service (port `EloService.cs` reference from SkillArena's Infrastructure, currently a stub)
- Feature: Duel flow (vs AI opponent) — Story: duel lifecycle state machine; Story: AI question generation integration (defers to M6's shared AI module, or ships with a direct-call placeholder if M6 hasn't landed yet — this is the one place where slipping the "AI before Workspace" ordering by borrowing early is acceptable)
- Feature: Leaderboard & public skill profile — Story: leaderboard query performance (this is the module's highest write-contention path — see Performance testing in §6)
- Feature: Frontend build-out (SkillArena's frontend is also largely scaffold beyond routing/shadcn setup) — Story per page

**Epic: M6 — AI Module Unification**
- Feature: Provider abstraction (`IAiProvider`) implementation over Anthropic SDK — Story: typed request/response contracts replacing TaskFlow's unvalidated JSON-shape assumption; Story: retry/rate-limit/cost-tracking middleware
- Feature: Migrate Learning Center's question-generation onto the shared provider (replacing any M5 placeholder)
- Feature: Migrate Workspace's task-advice feature onto the shared provider (ready ahead of M7's port)
- Feature: AI test harness — Story: golden-file prompt-regression suite (see §6)

**Epic: M7 — Workspace Module**
- Feature: Core Task/Subtask/Attachment/FocusSession port — Story per entity, 1:1 from Prisma schema to EF Core
- Feature: Finance sub-module (Expense/Income/Budget/FinancialGoal/Subscription) — Story per entity
- Feature: Habit sub-module (Habit/HabitCompletion, streak logic) — Story: streak computation parity test against current Node behavior
- Feature: Gym sub-module (GymExercise/Workout/WorkoutExercise/WorkoutSession/SessionSet/BodyStat) — Story per entity
- Feature: Cognitive Performance OS sub-module (CognitiveProfile/DailyCognitiveMetrics/DeepWorkSession/QaThinkingLog/StartupDecisionLog/WorkingMemorySession/DailyRoutine/CognitiveModuleTask/CognitiveProgressPhase) — Story per entity; Story: replace `routineJSON` string column with a typed model (Debt #5)
- Feature: Gamification migration — Story: move `totalCoins`/`UserSkill` XP/level out of Workspace into Gamification calls
- Feature: Frontend port (all 16 existing pages, including the 8 uncommitted Cognitive pages) into the unified shell, TypeScript from the start (Debt #10)
- Feature: File upload/attachment storage parity (Multer-backed today — decide object storage vs local disk for the .NET host)

**Epic: M8 — Analytics Module**
- Feature: Event ingestion pipeline consuming the shared event bus (from M2) — Story: per-module event catalog (first real one from M3, extended by M5/M7)
- Feature: Aggregation/rollup jobs — Story: daily/weekly rollups per module
- Feature: Dashboard read APIs — Story per cross-module metric the unified Dashboard (M10) needs

**Epic: M9 — Notifications Module**
- Feature: In-app notification feed — Story: event-triggered notification rules per module
- Feature: Delivery channels — Story: email (transactional provider integration); Story: push (defer to Future Vision if no mobile client exists yet — see §10)

**Epic: M10 — Cross-Module Integration & Unified Dashboard**
- Feature: Unified frontend shell (nav, auth guard, theme) — Story: can start as early as M1 lands (see Critical Path)
- Feature: Cross-module dashboard widgets (today's tasks + due reviews + open duels + XP/streak summary) — Story per widget, each consuming its module's public API only
- Feature: Deep-linking and shared search across modules

**Epic: M11 — Production Hardening & Launch**
- Feature: Observability (structured logging, tracing across module boundaries within the single process, error tracking)
- Feature: Security review (see the `security-review` process for the pending-changes pass; also a manual pass over CORS/auth config per Debt #6)
- Feature: Load test against Learning Center's leaderboard and Gamification's XP-write path (the two hot paths identified in §6)
- Feature: Cutover — retire `legacy/*` branches only after one full week stable in production per module

---

## 9. MVP Definition

The smallest version of this platform that already provides **real daily value** to the actual (single) user, without pretending the rest doesn't matter:

**Must Have (MVP — ships at end of M7):**
- Single login across all three products (M1)
- Working Task/Subtask workflow — the thing used daily today (M7 core)
- Working Vocabulary/Spaced-Repetition review flow — PEC's core loop, already proven valuable (M3)
- XP/coins visible and consistent across both (M4)
- Both apps reachable from one shell, even if navigation between them is just a switcher, not deep integration (minimal slice of M10)

**Should Have (ships M5–M9):**
- Learning Center's duel mode and leaderboard
- Cross-module AI features (task advice, question generation) on the shared provider
- Analytics-driven dashboard (real numbers, not per-module silos)
- Notifications for streaks/due-reviews/duel results

**Nice to Have (post-M11, opportunistic):**
- Achievements/badges beyond the basic set
- Public skill profile / shareable badge (SkillArena's stated long-term vision)
- Habit/Gym/Finance/Cognitive sub-modules reaching full parity with today's TaskFlow feature set (these are real but not on the path to "platform is usable")

**Future Vision (24-month horizon, not scoped here):**
- Mobile client
- Push notifications
- Multi-user / social features (SkillArena's "global skill ranking infrastructure" vision explicitly implies other people existing on the platform, which is a different product shape than today's single-user apps)

---

## 10. Long-Term Evolution

**3 months (post-M11):** Platform is live, single monolith, three modules at MVP-or-better parity with their standalone predecessors. Focus shifts to closing the "Should Have" gap (§9) and burning down the Nice-to-Haves that were explicitly deferred, not started fresh. No new modules.

**6 months:** Gamification and Analytics mature from "v1, wired to one consumer" into genuinely cross-module systems — this is where the payoff of the shared-module investment starts compounding (a new feature in any domain module gets XP/analytics/notifications for free instead of bespoke work). This is also the natural point to revisit whether the module-per-schema Postgres approach is holding up under real combined load, before it's load-bearing enough that changing it is expensive.

**12 months:** If the SkillArena "global ranking" vision or any multi-user feature is still wanted, this is when Identity needs to grow from "one person, one account per product" into real multi-tenancy — friend graphs, public profiles, leaderboards with other real users. This is a substantial Identity/Gamification extension, not a rewrite, *if* M1's `UserId`-addressed design was kept clean (another reason the shared-module boundary discipline in §2 matters early).

**24 months:** Re-evaluate the modular monolith itself. If any single module's scale/team/deploy-cadence needs genuinely diverge from the others (the classic trigger being "this module needs to deploy 10x more often than the rest, or needs a different runtime/scaling profile"), the module boundaries drawn now (schema-per-module, no cross-module FKs, event-driven cross-module communication) are exactly what makes extracting that one module into its own service later a mechanical operation instead of a rewrite. That's the actual payoff of doing it as a *modular* monolith today instead of either a tangled monolith or premature microservices — this roadmap is deliberately building the extraction seams in now, even though nothing gets extracted for at least 24 months, if ever.

---

## Appendix: What this roadmap deliberately does not re-decide

Per the brief, the following are treated as fixed and are not re-litigated anywhere above: the three-domain-module + five-shared-module architecture, the modular-monolith deployment model, and the specific module names (Workspace/Learning Center/English Coach, Identity/AI/Analytics/Notifications/Gamification). The three scope calls in §0 were the only points where the existing codebases contradicted an unstated assumption badly enough to need resolving before sequencing could start.
