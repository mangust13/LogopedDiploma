# Project Context

This document describes the repository as inspected on 2026-12-18. Source code and configuration are treated as authoritative; thesis/reference documents are not used as implementation evidence.

## 1. Project Overview

LogopedApp is a Ukrainian-language mobile system for parents (`User` role) and speech therapists (`Logoped` role). Parents create child profiles, record problem sounds, assign a therapist, select the active child, open assigned articulation-exercise complexes, play sound-automation games, and view activity, sound progress, streaks, and therapist session history. Therapists see children assigned to them, edit child details/problem sounds, build ordered exercise complexes, assign those complexes to children, and create, edit, delete, and review session records. Articulation material consists of static images, exercise videos, descriptions, and tags; automation material consists of sound/word/image cards grouped by word position. Three game types are implemented: swipe classification, matching pairs, and living/non-living classification. The client can read game instructions aloud with device text-to-speech. Speech analysis uses the Python FastAPI SpeechService, Azure Speech and expo-audio; the mobile app records pronunciation and displays identified problem sounds. A YARP gateway fronts three independently configured ASP.NET Core services with separate SQL Server databases and the Python SpeechService.

## 2. Technology Stack

### Mobile / Frontend

- Expo SDK 58, React Native 0.88, React 19.3, TypeScript 6 with strict mode.
- React Navigation 7: native stacks plus a five-tab bottom navigator.
- Zustand for in-memory authentication/profile and selected-child state.
- Axios for HTTP; `expo-secure-store` for persisted JWT and role.
- NativeWind/Tailwind utilities for styling; Expo Vector Icons.
- `expo-video` for articulation exercise videos.
- `expo-speech` for Ukrainian (`uk-UA`) device text-to-speech instructions.
- Android native project is checked in; EAS profiles exist for development, preview APK, and production app bundle.

### Backend

- .NET SDK 9.0.309 and ASP.NET Core 9 controller APIs.
- Entity Framework Core 9 with SQL Server.
- JWT bearer authentication; BCrypt password hashing.
- FluentValidation is used only for login/registration requests.
- Swashbuckle/OpenAPI is configured per service in Development.
- No repository layer or shared application/domain class library exists.

### Databases

- `LogopedDiplomaUserDb`, owned by `UserService` through `UsersDbContext`.
- `LogopedDiplomaExerciseDb`, owned by `ExerciseService` through `ExerciseDbContext`.
- `LogopedDiplomaProgressDb`, owned by `ProgressService` through `ProgressDbContext`.
- All default connection strings target a local SQL Server instance. Production database topology is **Not confirmed from codebase.**

### External Services

- Gmail SMTP is used by `UserService.EmailService` for HTML welcome email.
- Device/OS speech synthesis is invoked through `expo-speech`; recorded audio is sent to the separate SpeechService for analysis.
- Hosted Render URLs for gateway, user, and progress services are hardcoded in the mobile wake-up helper. Their current deployment state is **Not confirmed from codebase.**

### Infrastructure / API Gateway

- ASP.NET Core YARP reverse proxy on local port 5000 or environment variable `PORT`.
- Local clusters: User `localhost:5001`, Exercise `localhost:5002`, Progress `localhost:5003`, Speech `localhost:5004`.
- Gateway CORS allows any origin, method, and header.
- No Docker, Compose, Kubernetes, IaC, or deployment workflow was found. Deployment orchestration is **Not confirmed from codebase.**

## 3. High-Level Architecture

```text
Expo / React Native mobile app
        |
        | HTTP + optional Bearer JWT
        v
YARP API Gateway (:5000, public prefix /api)
        |
        +-- /api/users/**     -> UserService (:5001)     -> LogopedDiplomaUserDb
        |
        +-- /api/exercises/** -> ExerciseService (:5002) -> LogopedDiplomaExerciseDb
        |                            |
        |                            +-- authenticated HTTP -> UserService
        |                            +-- static images/videos
        |
        +-- /api/progress/**  -> ProgressService (:5003) -> LogopedDiplomaProgressDb
        |                            +-- authenticated HTTP -> UserService
        +-- /api/speech/**    -> SpeechService (:5004)   -> Azure Speech

UserService -> Gmail SMTP
Mobile app  -> device text-to-speech
```

This is a microservice-style backend, not a monolith: the services are separately executable, own separate DbContexts/databases, and communicate over HTTP. The gateway removes the public service prefix before forwarding. `ExerciseService` calls `UserService` to validate therapist-child relationships and to obtain the current parent's children; it forwards the incoming `Authorization` header. `ProgressService` checks child ownership through an authenticated UserService client for game completion and resetting progress and stores cross-service user/child identifiers as unconstrained scalar IDs. Services share the JWT issuer, audience, and symmetric signing key through duplicated configuration rather than a shared authentication component.

Within each backend service the organization is lightweight layered architecture (`Controllers`, `Contracts`, `Domain`, `Infrastructure`, sometimes `Services`), but enforcement is inconsistent: User and Exercise controllers access EF Core directly, while Progress controllers delegate to a service layer. It is not Clean Architecture, and no repository pattern is implemented. The frontend is partly feature/role-based under `screens`, with cross-cutting `api`, `store`, `navigation`, `shared`, and `hooks` directories.

## 4. Repository Structure

`/LogopedApp/LogopedAppBack`
: .NET solution containing all three APIs and the gateway. The solution has no test projects.

`/LogopedApp/LogopedAppBack/ApiGateway`
: YARP entry point and route/cluster configuration. It has no business controllers.

`/LogopedApp/LogopedAppBack/UserService`
: Authentication, user profiles, parent-owned child profiles, and therapist assignment; owns the user database.

`/LogopedApp/LogopedAppBack/ExerciseService`
: Exercise catalog, tags, complexes, complex assignments, sound cards, and static media; owns the exercise database and calls UserService.

`/LogopedApp/LogopedAppBack/ProgressService`
: Game completion/roadmaps, activity streaks/inactivity, and therapist session records; owns the progress database.

`/LogopedApp/LogopedAppBack/SpeechService`
: Python FastAPI service for speech analysis; Azure Speech SDK, pydub/FFmpeg conversion and a separate environment configuration.

`/LogopedApp/LogopedAppMobile`
: Expo application. `index.ts` registers `App.tsx`; runtime code is in `src`. Native Android sources and generated Gradle wrapper files are checked in.

`/Helper`
: Offline data/media utilities, not runtime services. `main.py` analyzes exercise spreadsheet values with pandas; `generate_video_thumbnails.py` uses OpenCV to create JPEG thumbnails from exercise videos. A local `.venv` is present, but no requirements/pyproject manifest is present.

`/Note`
: PDF, DOCX, PPTX, Draw.io, and video thesis/delivery artifacts. No runtime code references this directory.

## 5. Backend Services

### ApiGateway

- Entry point: `ApiGateway.cs`; binds to `PORT` or 5000.
- Public root `GET /` returns gateway status.
- Routes `/api/users/**`, `/api/exercises/**`, `/api/progress/**` and `/api/speech/**` to the respective services and removes the matched prefix.
- Also exposes gateway health paths `/users/health/**`, `/exercises/health`, `/progress/health` and `/speech/health`.
- Development Swagger describes only a placeholder gateway document (titled `ProgressService`); it does not aggregate downstream OpenAPI documents.
- The gateway does not authenticate requests. JWT headers are forwarded and validated by downstream services.

### UserService

Responsibility: accounts, JWT issuance, user profile data, child ownership, and assigning one intended therapist to a child.

Important code:

- `UserProgram`: DbContext, JWT, email, validators, controllers, Swagger, and automatic migrations.
- `UsersController`: registration/login, `GET /me`, and `PUT /me/profile`.
- `ChildrenController`: parent-style child CRUD and therapist assignment.
- `LogopedController`: assigned-child queries, therapist directory, and assigned-child updates.
- `JwtTokenService`: issues two-day HMAC-SHA256 tokens with name-identifier, email, and role claims.
- `EmailService`: sends welcome/deletion email templates through SMTP; deletion email is not currently called.

Important API areas after gateway mapping:

- Anonymous: `POST /api/users/register`, `POST /api/users/login`.
- Authenticated profile: `GET /api/users/me`, `PUT /api/users/me/profile`.
- Children: `GET|POST /api/users/children`, `PUT|DELETE /api/users/children/{id}`, `POST /api/users/children/{id}/assign-logoped`.
- Therapist: `GET /api/users/logoped/logopeds`, `GET /api/users/logoped/children`, `PUT /api/users/logoped/children/{id}`.

Database: `LogopedDiplomaUserDb`. Migrations exist and are applied at startup. Controllers query `UsersDbContext` directly; there is no domain service/repository for users or children.

Dependencies: SQL Server and Gmail SMTP. It does not call the other application services.

### ExerciseService

Responsibility: articulation exercise metadata/media, exercise tags, default and therapist-created exercise complexes, assignments of complexes to child IDs, and word-image cards for automation games.

Important code:

- `ExerciseProgram`: DbContext, JWT, typed `IUserService` HTTP client, controllers, static files, and optional destructive reseeding block.
- `ExercisesController`: list/get exercises and tags; currently anonymous.
- `ComplexController`: role-aware complex CRUD/read/assignment operations; authenticated.
- `SoundCardsController`: anonymous sound-card lookup.
- `ExerciseSeeder`: creates six default complexes, tags, and Excel-derived exercises/media paths.
- `SoundCardSeeder`: creates four sound positions and synchronizes the 80-card catalog for eight sounds, validating the image files and preserving IDs for matching cards.
- `Services.UserService`: forwards the caller's authorization header and tries direct (`/children`, `/logoped/children`) and gateway-style fallback paths.

Important API areas intended through the gateway:

- Exercise catalog: `GET /api/exercises/all`, `GET /api/exercises/{id}`, and tag endpoints. These mobile/gateway paths do not currently match the controller route after gateway prefix removal; this pre-existing catalog issue is outside the analysis results flow.
- Complexes: `GET|POST /api/exercises/complexes`, assigned list, detail, update, soft-delete, assign children, and assigned-child IDs.
- Sound cards: `GET /api/exercises/sound-cards?sound=...`.
- Static media: `/api/exercises/static/**` through YARP to ASP.NET static files.

Database: `LogopedDiplomaExerciseDb`. ExerciseService uses EnsureCreated for its existing schema, seeds missing initial exercises and synchronizes sound cards without deleting the database. The shared legacy Exercise database is rejected for initialization.

Dependencies: SQL Server, UserService, and the external `../LogopedData` media directory configured with `MediaStorage:RootPath`.

### ProgressService

Responsibility: daily activity, streak/inactivity calculations, three-game completion state and ordered sound roadmaps, and therapist session records.

Important code:

- `ProgressProgram`: DbContext, JWT, scoped services, controllers, Swagger, and automatic migrations; binds to `PORT` or 5003.
- `ActivityService`: idempotent activity-per-child/date/type tracking, current/longest streak, recent active dates, and inactivity.
- `GameProgressService`: fixed 4 positions x 3 ordered game types, completion upsert, roadmap unlocking, and percentage summaries.
- `LogopedSessionService`: session CRUD and DTO mapping; update/delete are scoped to the JWT therapist ID.

Important API areas:

- `/api/progress/activity`: track, streak, active dates, and inactive-child calculation.
- `/api/progress/game-progress`: complete a game, load a sound roadmap, summarize sound progress and reset an owned child’s game progress.
- `/api/progress/sessions`: therapist create/update/delete/list and authenticated child history.

Database: `LogopedDiplomaProgressDb`. Three migration stages exist (initial game progress, therapist sessions, activity tracker) and are applied at startup.

Dependencies: SQL Server and the UserService client used to verify child ownership during game completion and progress reset. Cross-service IDs do not have database foreign keys.

## 6. Frontend Architecture

Startup:

- `index.ts` registers `App` with Expo.
- `App.tsx` imports NativeWind CSS, wakes hosted services, hydrates auth, and checks JWT expiry.
- `AppRoot` renders `RootNavigator`, which hydrates/checks auth again and selects Splash, Auth, or authenticated app routes.

Navigation:

- `AuthStack`: Login and Register.
- Authenticated `AppTabs`: Home, Games, Children, Progress, Profile.
- Home/Children/Progress/Profile entries choose parent or therapist screens from Zustand `role`.
- Root `ChildProgress` selects parent or therapist presentation based on role.
- `GamesStack`: catalog; articulation categories/gallery/detail; therapist complex create/list/assign screens; automation sound list, roadmap, and three games.

State management:

- `authStore`: JWT, role, email, user first/last name, hydration, login state, logout, and attempted account deletion. JWT/role persist in SecureStore; profile fields remain in memory and are reloaded from `/me`.
- `childStore`: selected child object/ID in memory only. Parent home/children screens select a child, defaulting to the first returned child. No persisted child selection exists.
- Screen-local React state handles lists, modals, filters, loading, and game state; there is no query cache or Redux-style global server cache.

Major screens/features:

- Parent home: child selector, add-child flow, streak/active dates, progress by problem sound, and start-session link.
- Parent children: create, edit, delete, assign therapist, and open session history.
- Therapist home: today's session counts, assigned-child count, inactivity warnings, recent sessions, and quick links.
- Therapist children: assigned-child list, session history navigation, and editing child/problem sounds.
- Therapist progress: local aggregation of today/week/month counts, child filter, and session create/edit/delete.
- Articulation: role-dependent complex list, tag filtering, thumbnail gallery, video player, description, and therapist complex management/assignment.
- Automation: sound selection, 4-position roadmap, sequential unlock of Swipe -> Matching -> Classification, and completion recording.
- Profiles: logout/delete actions for both roles; first/last name editing for both roles; navigation shortcuts.
- Reusable UI lives in `src/shared/ui` (`Screen`, headers, `Button`, `Input`, `Card`, progress bars, problem-sound picker, voice instruction, and profile sections). Feature-specific components stay beside their screens.

## 7. Roles and Main User Flows

### `User` (parent account)

- Can self-register and log in.
- Can create/list/update/delete child profiles through parent-owned queries.
- Can list therapists and assign a therapist to an owned child.
- Can see the union of active exercise complexes assigned to any of their children.
- Can select a child in local mobile state, play automation games for that child, record exercise/game activity, and view streaks, sound progress, and session history.
- Backend child endpoints require authentication but do not explicitly require role `User`; ownership queries are the primary protection.

### `Logoped`

- Can self-register; there is no approval/admin flow.
- Can list children assigned to their user ID and edit those children.
- Can see default complexes plus complexes they created; can create/update/soft-delete their own complexes.
- Can assign accessible complexes only to children currently assigned to them (checked by an authenticated UserService call).
- Can create/list/update/delete their own session records and view dashboard statistics.
- The mobile games catalog is visible, but automation requires `childStore.selectedChildId`; therapist screens never set that store value, so this flow normally stops with “select a child on the home screen.”

No `Admin` or child-login role exists. Additional roles are **Not confirmed from codebase.**

### Important end-to-end workflows

1. **Authentication**: Login/Register screen -> `authApi` -> gateway `/api/users/login|register` -> UserService validates input/password -> `JwtTokenService` -> response -> `authStore` saves JWT/role in SecureStore -> role-specific tabs render. Registration starts a fire-and-forget welcome SMTP send.
2. **Parent assigns therapist**: Parent child screen -> therapist directory and assignment APIs -> gateway -> UserService -> parent ownership check + therapist email/role lookup -> `ChildAssignment` insert/update -> child list returns assigned therapist email.
3. **Therapist assigns exercises**: complex assignment screen -> ExerciseService -> JWT role/complex ownership check -> ExerciseService forwards JWT to UserService to obtain assigned children -> invalid IDs rejected -> `ComplexAssignment` rows activated/deactivated.
4. **Parent opens articulation exercise**: selected role/complex list -> ExerciseService returns only complexes assigned to at least one owned child -> gallery loads complex exercises -> images/videos are fetched as static files through the gateway -> detail screen plays video -> opening the detail records `Exercise` activity for the locally selected child.
5. **Automation game**: parent selects child -> sound -> ProgressService roadmap -> SoundCards from ExerciseService -> game filters cards by word-position code -> completion posts child/sound/position/game type -> ProgressService upserts `GameProgress` and tracks `Game` activity -> roadmap/summary recomputes percentage and unlocks later games/positions.
6. **Therapist session log**: therapist progress screen -> assigned children from UserService + sessions from ProgressService -> create/update/delete -> `LogopedSession` stored with JWT therapist ID -> parent or therapist opens child history -> authenticated `GET sessions/child/{id}` returns records.

## 8. Data Model

### User database (`UsersDbContext`)

- `User`: unique email, BCrypt password hash, string role, optional first/last name, creation time.
- `ChildProfile`: belongs to one parent `User` (`ParentUserId`); cascade-deleted with parent. Holds name, birth date, comma/string problem sounds, and creation time.
- `ChildAssignment`: links a child to a therapist `User`; cascades with child and restricts therapist deletion. Code treats the assignment as one therapist per child, but the composite index is not unique and the database does not enforce one assignment.

### Exercise database (`ExerciseDbContext`)

- `Exercise` <-> `ExerciseTag` is many-to-many through composite-key `ExerciseTagLink`.
- `Complex` contains ordered exercises through `ComplexItem`; it is either default (`LogopedId = null`) or therapist-owned, and uses `IsActive` for soft deletion.
- `ComplexAssignment` links a complex to a scalar `ChildId` and has active/completed metadata. `ChildId` is a logical cross-service reference, not a database FK.
- `SoundPosition` (codes 1-4) has many `SoundCard` records. A card stores sound, word, image filename, and `IsAlive` for classification gameplay.

### Progress database (`ProgressDbContext`)

- `GameProgress`: child, sound, position, game type, completion flag/time; unique on `(ChildId, Sound, PositionCode, GameType)`.
- `DailyActivity`: child, UTC date, activity type; unique on `(ChildId, Date, ActivityType)`.
- `LogopedSession`: scalar therapist/child IDs, UTC date, optional duration, notes, comma-separated sounds, and creation time.
- All user/child IDs are logical cross-service references with no relational constraints.

Services do not share a DbContext or database schema. They are configured as three separate database catalogs, though local defaults use the same SQL Server host.

## 9. API Communication

- Active frontend client: `src/api/http.ts`, an Axios instance with `ENV.API_BASE_URL`, 10-second timeout, an in-memory bearer token, and a one-at-a-time 401 handler that logs out.
- `src/config/api.ts` defines a second 30-second Axios client that reads the Zustand token directly, but no code imports it; it is apparently unused.
- The active base URL is hardcoded to `http://192.168.0.100:5000/api`. Hosted and alternate LAN URLs are comments, not environment selection.
- API modules are grouped by domain: auth, user, children, therapist, exercises/complexes, sound cards, activity, game progress, and sessions.
- Gateway transformations remove `/api/{service}`. User, Progress and Speech routes align. Complex, sound-card and static Exercise routes align; the original ExercisesController catalog/tag routes retain their direct API prefix.
- JWT is attached to all requests once `authStore` calls `setHttpToken` during login/hydration. A 401 clears SecureStore and auth state. 403 receives no global handling and is left to screen-level error handling.
- Errors are handled inconsistently: many screens show `Alert`, while several dashboard/activity/profile loads silently ignore failures. There is no shared error DTO or exception middleware.
- SpeechService accepts multipart/form-data audio for analysis. Exercise media is prepared offline and served from the external `LogopedData/static` directory.
- Static URLs use the shared `buildMediaUrl` utility and backend-relative paths.

## 10. Authentication and Security

- Registration requires first name, last name, email and password, and accepts an optional role. Allowed roles are exactly `User` and `Logoped`; missing role defaults to `User`. Users choose their own role.
- Passwords are BCrypt-hashed. Login normalizes email and verifies the BCrypt hash.
- JWTs use HMAC-SHA256, shared issuer/audience `LogopedApp`, user ID name-identifier claim, email, role, and a two-day expiration.
- User, Exercise, and Progress services independently validate issuer, audience, and signing key. Lifetime validation is not explicitly configured in code. The mobile client also decodes `exp` at startup/navigation and logs out expired/invalid tokens.
- Role authorization is applied to therapist child operations, complex logic (partly manual claim checks), and therapist session mutation/listing.
- UserService checks parent ownership for child update/delete/assignment and therapist assignment for therapist child updates.
- ExerciseService verifies that therapists assign complexes only to their UserService-assigned children and restricts private complex access to its creator.
- Progress activity/game endpoints and `GET sessions/child/{childId}` require only a valid token and trust caller-provided child IDs. Therapist session creation does not verify that the child belongs to that therapist. This is an authorization/ownership gap.
- The gateway permits all CORS origins/methods/headers. Downstream services do not configure CORS because the intended client path is through the gateway.
- A development JWT signing key and working-looking Gmail address/app password are committed in `UserService/appsettings.json`; the same JWT key is duplicated across service configs. Secrets must not be copied into new code or documentation.
- No refresh token, password reset, email verification, MFA, token revocation, rate limiting, or admin approval flow was found. These are **Not confirmed from codebase.**

## 11. External Integrations

### Gmail SMTP

`UserService.EmailService` sends the registration email address and role-derived welcome content to Gmail SMTP over SSL/TLS. Registration does not await the returned task, so email failure does not alter the HTTP response. An account-deleted template exists but has no reachable backend deletion flow.

### Device text-to-speech

`VoiceInstruction` sends in-app instruction text to `expo-speech` with locale `uk-UA`, rate 0.95, and pitch 1. It is used by all three automation games. This is speech synthesis, not speech recognition or AI scoring. The optional `audioUrl` prop is declared but unused.

### Static media and offline preparation

ExerciseService serves exercise MP4/JPEG/PNG content from `../LogopedData/static`. `ExerciseSeeder` reads an Excel workbook and constructs media paths; `Helper/generate_video_thumbnails.py` extracts one-second video frames. These are local/offline workflows, not third-party APIs.

### Render wake-up calls

On app mount, `wakeUpServices` issues best-effort GET requests to hardcoded hosted gateway, UserService health, and ProgressService health URLs. ExerciseService is absent from this list. Failures are swallowed and do not block startup.

## 12. Important Coding Conventions

- Keep each backend capability in its owning service/database; represent cross-service user/child references as IDs and use HTTP validation where the existing architecture requires ownership checks.
- Add public routes deliberately at all three layers: controller route, YARP route/transform, and mobile API module. Verify the post-transform downstream path.
- Register backend dependencies in the service entry point with ASP.NET DI. Progress business logic belongs behind its existing `I*Service` interfaces; User/Exercise currently use direct EF queries in controllers unless introducing a broader, intentional refactor.
- Use async EF Core calls and `SaveChangesAsync`; use `AsNoTracking` for read-only Exercise queries as existing code does.
- Put request/response shapes under each service's `Contracts`; avoid returning EF navigation graphs. Existing mapping uses LINQ projections/DTO factories.
- Read user ID and role from standard claims. Enforce both role and resource ownership server-side; client-side role routing is not authorization.
- Preserve database ownership: do not add EF foreign keys across services. If a feature needs cross-service validation, reuse/extend the typed UserService client and forward the bearer token.
- Add EF migrations for schema changes. User/Progress apply migrations automatically; Exercise uses EnsureCreated and idempotent seeding for its existing schema.
- Mobile network calls belong in `src/api` and should use the active `http` client, not the unused duplicate `config/api.ts` client.
- Keep route parameter types in navigator `ParamList` types and use `import type` for type-only navigation imports.
- Use role entry components rather than duplicating tab navigators. Keep feature components beside their screen and generic primitives in `src/shared/ui`.
- Use Zustand only for cross-screen client state; server data is currently loaded on mount/focus and held locally. Remember that selected-child state is not persisted.
- Reuse `ENV.API_BASE_URL` for API/static URLs, SecureStore through `tokenStorage`, and the centralized 401 handler.
- Follow existing naming: PascalCase C# types, `*Dto`/`*Request`, `I*Service`; camelCase TypeScript values, `*Api` modules, `*Screen` components, and `use*Store`/`use*` hooks.
- Validation is not uniform: auth uses FluentValidation; other endpoints use manual checks. Do not assume model-wide automatic validation beyond `[ApiController]` binding behavior.
- Responses are direct DTOs/anonymous objects or bare status codes; there is no response envelope or global exception contract to reuse.

## 13. Known Issues / Incomplete Areas

- **Production gateway is incomplete:** `appsettings.Production.json` overrides User and Progress destinations but not Exercise, so Exercise inherits `http://localhost:5002` in Production.
- **Hardcoded configuration/secrets:** active mobile API URL is a LAN IP; wake-up URLs are separate hardcoded hosted URLs; JWT and Gmail credentials are committed in appsettings.
- **Missing account deletion backend:** mobile calls `DELETE /api/users/me`, but UserService exposes no `DELETE /me`. `SendAccountDeletedAsync` is unused.
- **Progress ownership gaps:** game completion and reset validate ownership; other progress/activity paths may still lack resource checks; child session history is not ownership-scoped; session creation does not confirm therapist assignment.
- **Parent complex scope is too broad for multi-child accounts:** assigned complexes are returned for any owned child, not for the currently selected child, because the endpoint has no child parameter.
- **Duplicate/unused code:** `src/config/api.ts` is an unused second Axios client; `LogopedComplexListScreen` is registered but no navigation call targets it; `ExerciseMainCategoryDto`, `ComplexAssignmentDto`, the email deletion method, and `VoiceInstruction.audioUrl` have no consumers.
- **Frontend/backend type drift:** mobile `LogopedDto.id` is typed as `string` while backend returns `int`; mobile child types include `avatarUrl`, but UserService DTOs never return it.
- **Inconsistent service style/error behavior:** only Progress consistently uses a service layer; there is no global backend exception handler or client error abstraction, and several catches silently discard errors.
- **Testing/automation:** no backend test project, frontend test setup, lint script, CI workflow content, or end-to-end tests were found.
- **Placeholder feature:** “sound differentiation” is rendered as disabled/coming soon and has no route or implementation.

## 14. Quick Context for AI

- Product: Ukrainian speech-therapy mobile app for parents (`User`) and therapists (`Logoped`).
- Runtime root: `LogopedApp`; `Helper` is offline tooling; `Note` is non-runtime thesis material.
- Mobile: Expo SDK 58 + RN 0.88 + TS strict + React Navigation + Zustand + NativeWind.
- Backend: .NET 9 solution with YARP gateway, UserService, ExerciseService, ProgressService, and Python FastAPI SpeechService.
- Architecture: independently executable services, separate SQL Server databases, HTTP through gateway.
- Gateway public base is `/api`; local ports are 5000 gateway, 5001 user, 5002 exercise, 5003 progress, 5004 speech.
- Mobile active API URL is hardcoded in `src/config/env.ts` to a LAN gateway address.
- Use `src/api/http.ts`; `src/config/api.ts` is unused duplicate code.
- JWT/role persist in Expo SecureStore; access token is injected by Axios; 401 logs out.
- JWT is issued by UserService for 2 days with user ID, email, and role claims.
- Roles are self-selected at registration; no Admin role exists.
- UserService owns users, children, and child-to-therapist assignments.
- ExerciseService owns exercises/tags, ordered complexes, child assignments, and sound cards/media.
- ProgressService owns game completion, daily activity/streaks, and therapist session records.
- Cross-service child/logoped IDs have no database FKs.
- ExerciseService calls UserService with the caller JWT to validate complex assignments.
- ProgressService validates ownership on game completion and game-progress reset; other resources need their existing authorization reviewed separately.
- Parent-selected child is Zustand memory state and is not persisted.
- Parent sees complexes assigned to any owned child, not specifically the selected child.
- Articulation exercises use thumbnails/videos/descriptions and tag filters.
- Automation has 4 word positions and 3 sequential games per position.
- Game types: SwipeGame, MatchingGame, ClassificationGame.
- Game completion also records daily `Game` activity; opening an exercise records `Exercise` activity.
- Speech functionality includes local expo-speech TTS and Azure pronunciation analysis through SpeechService, with microphone recording via expo-audio.
- ExerciseService serves external static media; SpeechService accepts recorded audio uploads.
- User/Progress migrations apply at startup; Exercise initializes its current schema without a reset and synchronizes the catalog.
- Mobile account deletion calls an endpoint that does not exist.
- Production gateway has no Exercise destination override.
- Never reuse committed JWT/SMTP secrets; move secret values to deployment configuration.
- Follow existing DTO/DI/async EF patterns and role-aware navigation structure.
- No repository pattern, shared backend library, global error envelope, or automated tests exist.
- Do not infer deployment, media availability, or unimplemented speech/AI behavior beyond this code.

## Diploma migration (SDK 58)

- The diploma services use independent `LogopedDiplomaUserDb`, `LogopedDiplomaExerciseDb`, and `LogopedDiplomaProgressDb` databases copied from the original local databases.
- Media lives outside the repository in `../LogopedData` with the `imports/exercises.xlsx`, `static/preparation`, and `static/automation` layout. ExerciseService initializes without resetting the database and synchronizes the 80-card catalog.
- The gateway keeps `/api/speech/**` and `/speech/health` for the Python FastAPI service on port 5004. `expo-audio` remains installed and handles microphone recording; Azure credentials stay in the SpeechService environment.
- Registration requires first and last names. Both roles use the shared profile editor. Child game progress can be reset by its parent.
- Automation has only SwipeGame, MatchingGame and ClassificationGame. The therapist can practice without persisting progress. The roadmap shows four positions and temporarily disables positions lacking cards. The 80-card catalog covers eight sounds at position 1. The full course still has 12 steps. Analysis results display the diagnosed problem sounds and actions to repeat analysis or return home; exercise and game recommendations were removed by request.

- The existing native Android project has SDK 58 Gradle/ReactHost and foreground microphone/splash configuration. Its package ID and debug signing key are preserved; the app continues to work with `expo-audio` in the foreground.
