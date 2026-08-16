# Learnly

Learnly is a course-learning platform consisting of an Admin/Student web application and a Student mobile application, backed by a single shared Firebase project. Administrators manage courses, sessions, and student accounts; students browse published courses, watch embedded YouTube lessons, track their own progress, and access supplementary resources linked from Google Drive.

This repository is a pnpm monorepo containing the web app, the mobile app, a shared TypeScript package, a dormant/reference Cloud Functions codebase, and the automated test suites that verify Firestore Security Rules and Cloud Functions behavior.

## 1. Project Overview

Learnly exists to give a small training organization ("Codeboosters Tech") a real, working platform for delivering video-based courses to students, without any recurring hosting cost. One Firebase project (`learnly-codeboosters`) serves three clients:

- **Admin Web** — course/session management, student account management, bulk student import.
- **Student Web** — browsing courses, watching sessions, tracking progress.
- **Student Mobile** (Expo/React Native) — the same student-facing experience, natively.

The project is deliberately built to run entirely on Firebase's Spark (free) plan. See [Section 6](#6-firebase--cost-model) for the full cost model.

## 2. Core Features

Only features that exist in the current codebase are listed here.

- **Admin authentication** — email/password sign-in, authorized via a Firebase Auth custom claim (`token.admin === true`), never a client-readable field.
- **Student authentication** — email/password sign-in; forced password change on first login for admin-created accounts; Firebase's password-reset flow with anti-enumeration behavior.
- **Admin dashboard** — course and session CRUD, publish/unpublish, archive/restore, drag-to-reorder sessions.
- **Student management** — list/search/filter students, view/edit a student's profile (name, phone), activate/deactivate accounts, single-student creation with a temporary password, and bulk creation via Excel import.
- **Excel student import** — client-side `.xlsx` parsing (SheetJS), validation (invalid email, in-file duplicates, already-registered emails), preview before import, per-row import results.
- **Course management** — title/description/category/instructor/image, publish state, archive state.
- **Session management** — per-course ordered sessions, YouTube video attached per session, optional notes/resource link, publish state.
- **Student progress tracking** — per-student, per-course completed-sessions tracking stored in Firestore (web) / local device storage (mobile), with a simple completion percentage.
- **YouTube-based video content** — sessions embed video via the official YouTube IFrame Player API (web) and `react-native-youtube-iframe` (mobile) — no YouTube Data API key, no paid API.
- **Google Drive / link-based resources** — course thumbnails and session notes can reference Google Drive share links (normalized into directly renderable URLs) or any other `https://` URL; Learnly never calls the Google Drive API.
- **Responsive web application** — Admin Web and Student Web share one Vite/React app, verified at multiple viewport widths.
- **Mobile application** — Expo Router-based React Native app for the student experience.
- **Firebase-backed authentication and Firestore data** — one Firebase project, one Firestore database, shared by all three clients.

## 3. Architecture

This is a pnpm workspace with five top-level packages:

```
apps/web        Admin Web + Student Web — single Vite/React SPA, React Router
apps/mobile     Student Mobile — Expo Router / React Native
packages/shared Shared TypeScript: types, Firestore queries, auth helpers,
                Excel import logic, YouTube/Drive URL handling
functions       Cloud Functions source — DORMANT / REFERENCE ONLY (see below)
tests           Firestore Security Rules tests and Cloud Functions tests,
                run against the local Firebase emulator only
```

**`functions/` is not required by the live application.** It contains a full, tested Cloud Functions implementation of course/session admin operations, kept in the repository as a reference and as a documented fallback path. Neither `apps/web` nor `apps/mobile` imports from it or calls `httpsCallable` anywhere — all course/session/student-management writes go directly through the Firebase client SDKs, authorized entirely by Firestore Security Rules. This is what allows the project to run on the Spark plan: Cloud Functions require the Blaze plan to deploy, and this project intentionally does not deploy them.

```mermaid
flowchart LR
    subgraph Clients
        W["apps/web<br/>Admin Web + Student Web"]
        M["apps/mobile<br/>Student Mobile (Expo)"]
    end
    S["packages/shared<br/>types, queries, auth helpers"]
    W --> S
    M --> S
    S --> FA["Firebase Authentication"]
    S --> FS["Firestore<br/>(Security Rules enforce authorization)"]
    W --> FH["Firebase Hosting<br/>(static SPA)"]
    S -.->|"YouTube IFrame API<br/>(no API key)"| YT["YouTube"]
    S -.->|"https:// links only"| GD["Google Drive<br/>(link, not API)"]
    F["functions/<br/>DORMANT — not deployed,<br/>not called by any client"]
    F -.-> FA
    F -.-> FS
```

## 4. Technology Stack

Versions below are read directly from this repository's `package.json` files, not assumed.

| Area | Technology | Version |
|---|---|---|
| Web framework | React | 19.1.0 |
| Web routing | react-router-dom | 7.18.2 |
| Web build tool | Vite | ^6.0.7 |
| Web styling | Tailwind CSS | ^4.1.0 |
| Data fetching/caching (web + mobile) | @tanstack/react-query | ^5.101.4 |
| Drag-and-drop (session reorder) | @dnd-kit | ^6.3.1 / ^10.0.0 |
| Excel parsing | xlsx (SheetJS) | 0.20.3, via SheetJS's own CDN tarball — see [Section 6](#6-firebase--cost-model) note on why |
| Mobile framework | Expo | ~54.0.27 |
| Mobile runtime | React Native | 0.81.5 |
| Mobile routing | Expo Router | ~6.0.17 |
| Mobile video | react-native-youtube-iframe | 2.4.1 |
| Backend | Firebase (Auth, Firestore, Hosting) | JS SDK 12.17.1 |
| Cloud Functions (reference only, not deployed) | firebase-functions | ^6.4.0 |
| Language | TypeScript | ~5.9.2 |
| Package manager | pnpm workspaces | — |

## 5. Security Architecture

- **Firebase Authentication** — email/password is the only sign-in method used anywhere in this codebase.
- **Admin authorization is claim-based, not field-based.** Every admin-only Firestore rule and every admin-only route check evaluates `request.auth.token.admin == true` (the Firebase Auth custom claim). The `role` field stored on a user's Firestore profile is **never** used to authorize anything — it exists purely for display. This is enforced in `firestore.rules` and mirrored in both apps' route guards.
- **Firestore Security Rules are the real authorization boundary**, not the client UI. Course/session CRUD, student-management operations, and progress access are all denied server-side regardless of what any client attempts, independent of the UI's own route guards.
- **Student-to-student isolation** — a student can read their own profile and progress only; reading or writing another student's profile or progress is denied by rule, verified by automated tests covering direct-read and direct-write attempts.
- **`isActive` enforcement for students** — a deactivated student's Firestore access (published courses, published sessions, their own progress) is denied at the rules level, not only at sign-in. This is enforced via a rules-level `isActiveUser()` check that re-reads the caller's own profile document on every relevant read/write, so an already-authenticated session loses access as soon as the flag flips, without requiring a reload or sign-out.
- **Progress write validation** — the `users/{uid}/progress/{courseId}` subcollection restricts writes to a known field set and basic types (`completed` must be a list, `updatedAt` must be a server timestamp when present), while remaining tolerant of the app's real partial-write patterns.
- **No production credentials are committed.** Firebase Web config values (API key, project ID, etc.) are public client identifiers, not secrets, and are still kept out of version control via `.env` (gitignored); no service-account key or private key exists anywhere in this repository.
- **Emulator isolation for tests.** `pnpm test:rules` and `pnpm test:functions` run exclusively against the local Firebase emulator under a `demo-*` project ID, which the Firebase SDK refuses to bridge to any real project by construction. Every secondary Firebase App instance used in the app (for admin-side student account creation) explicitly connects to the emulator only when the app itself is running in emulator mode.

Security claims here are intentionally scoped to what has been implemented and tested — see [Section 14](#14-known-limitations) for what is not yet covered (e.g., a full accessibility/pen-test pass).

## 6. Firebase / Cost Model

**Learnly is currently designed for a strict ₹0 operating target, running entirely on the Firebase Spark (free) plan.**

- **Firebase Hosting** serves the built Admin/Student web app as static files (HTML/CSS/JS) — no server-side rendering, no server runtime.
- **Firebase Authentication** is used only for its standard email/password sign-in functionality.
- **Firestore** is used within Spark-plan usage limits for all application data (courses, sessions, users, progress).
- **Cloud Functions are not required by the live application.** The `functions/` directory exists as reference architecture only (see [Section 3](#3-architecture)) — it is not deployed and is not called by `apps/web` or `apps/mobile`.
- **No paid Google API is required.** YouTube video playback uses the free, keyless YouTube IFrame Player API — not the paid YouTube Data API. Google Drive resources (course images, session notes) are referenced as plain `https://` links normalized for direct display — Learnly never calls the Google Drive API.
- **Blaze is currently disabled** on the `learnly-codeboosters` Firebase project. Cloud Functions cannot deploy at all without Blaze, which is one more reason the live application does not depend on them.
- **The project must remain on the Spark plan** unless the project owner explicitly and deliberately decides otherwise. No workflow, script, or deploy command in this repository enables Blaze or targets any paid service.

This is **not** a claim of unlimited free operation. Spark has real, published usage quotas (Firestore reads/writes/storage, Hosting bandwidth/storage, Auth verification volume). The architecture is designed to comfortably operate within those quotas at this project's current and reasonably foreseeable scale — it is not a guarantee that no scale of usage could ever exceed them.

## 7. Local Development

### Prerequisites

- Node.js (a recent LTS; Cloud Functions' own `package.json` pins `"engines": {"node": "20"}` for that one workspace package specifically)
- pnpm (workspace-managed monorepo; install via `corepack enable` or a global pnpm install)
- The Firebase CLI (`firebase-tools`, already a workspace devDependency, invoked via `pnpm exec firebase`)

### Install dependencies

```bash
pnpm install
```

### Everyday commands (verified against this repository's package.json scripts)

```bash
# Typecheck every workspace package
pnpm typecheck

# Firestore Security Rules test suite (spins up a local emulator, runs, tears down)
pnpm test:rules

# Cloud Functions test suite (builds functions/, spins up emulators, runs, tears down)
pnpm test:functions

# Production build of the web app
pnpm --filter @workspace/web build
```

## 8. Environment Configuration

Two apps each read their own `.env` file (each has a matching `.env.example` documenting the required keys):

**`apps/web/.env`** (Vite):
```
VITE_FIREBASE_API_KEY
VITE_FIREBASE_AUTH_DOMAIN
VITE_FIREBASE_PROJECT_ID
VITE_FIREBASE_STORAGE_BUCKET
VITE_FIREBASE_MESSAGING_SENDER_ID
VITE_FIREBASE_APP_ID
VITE_USE_FIREBASE_EMULATOR   # 'true' to use the local emulator; must be 'false' for production
```

**`apps/mobile/.env`** (Expo, `EXPO_PUBLIC_*` prefix instead of `VITE_*`):
```
EXPO_PUBLIC_FIREBASE_API_KEY
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN
EXPO_PUBLIC_FIREBASE_PROJECT_ID
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
EXPO_PUBLIC_FIREBASE_APP_ID
```

**These Firebase Web config values are public client identifiers, not secrets** — this is Firebase's own documented model, the same class of value that ships inside any built app's bundle regardless. They are still kept out of version control (both `.env` files are gitignored) so each environment/developer can point at their own Firebase project without a code change. No file in this repository contains a private key, a service-account credential, or any other true secret.

## 9. Firebase Emulator

Local testing never touches the real `learnly-codeboosters` project:

- `pnpm test:rules` and `pnpm test:functions` both run via `firebase emulators:exec` against a `demo-*` project ID (`demo-learnly-rules-test` / `demo-learnly-functions-test`). The Firebase SDK structurally refuses to talk to real Google servers for any `demo-*` project ID — this makes production access impossible by construction, not just by configuration.
- For manual local development against the emulator, start it directly:
  ```bash
  pnpm exec firebase emulators:start --project learnly-codeboosters --only firestore,auth
  ```
  and set `VITE_USE_FIREBASE_EMULATOR=true` (web) when starting the dev server, so the app's own emulator-connection code activates.
- Every place a Firebase App/Auth instance is created in this codebase — including the secondary, isolated instance used for admin-side student account creation — independently checks emulator mode before connecting. This was the subject of a specific, since-fixed defect (a secondary Auth instance that did not originally inherit the primary instance's emulator connection) and is now covered by tests that assert the resulting network traffic stays on the local emulator only.

## 10. Web Deployment

The web app deploys to Firebase Hosting as a static SPA. **The web application has not yet been deployed** — this section documents the safe deployment procedure, not a completed action.

### Before deploying

1. Confirm the active Firebase CLI project:
   ```bash
   firebase use
   ```
   Output must be `learnly-codeboosters`.
2. Confirm `apps/web/.env` has `VITE_USE_FIREBASE_EMULATOR=false`.
3. `pnpm typecheck` — must pass.
4. `pnpm --filter @workspace/web build` — produces a fresh `apps/web/dist`.
5. Verify the production build is emulator-free (no `127.0.0.1` string anywhere in `apps/web/dist/assets/*.js`).

### Deploy

```bash
firebase deploy --only hosting
```

**Do not run a bare `firebase deploy`.** `firebase.json` also declares a `functions` deploy target (the dormant reference codebase from [Section 3](#3-architecture)), and this project intentionally stays on the Spark plan, which cannot deploy Cloud Functions at all. An unscoped `firebase deploy` will attempt to deploy functions too and fail on that step. Always scope the command explicitly with `--only`.

Firestore rules are a **separate** deploy target from Hosting and are not deployed automatically alongside it:

```bash
firebase deploy --only firestore:rules
firebase deploy --only firestore:indexes   # only if indexes actually changed
```

## 11. Mobile Deployment

**Mobile deployment is entirely independent of Firebase Hosting.** `firebase.json`'s hosting configuration serves only `apps/web/dist`; it has no relationship to the mobile app whatsoever.

The mobile app's current build/serve mechanism, as it exists in this repository today:

- `apps/mobile/scripts/build.js` — produces a static Expo web export/bundle.
- `apps/mobile/server/serve.js` — serves that static build.
- `.replit-artifact/artifact.toml` — a Replit deployment descriptor wiring the above build/serve scripts into Replit's own hosting/preview mechanism.

This is a browser-accessible preview of the Expo app, not a native app-store release. Native Android/iOS packaging (APK/AAB/IPA) is not yet configured in this repository — no `eas.json` or native `android/`/`ios/` project exists here today.

## 12. Testing

Current verified test state (see also the M11 security hardening and M11.5 Hosting-readiness audits referenced in this project's history):

| Suite | Result |
|---|---|
| Firestore Security Rules (`pnpm test:rules`) | 118/118 PASS |
| Cloud Functions (`pnpm test:functions`) | 20/20 PASS |
| Typecheck (`pnpm typecheck`) | PASS |
| Web production build (`pnpm --filter @workspace/web build`) | PASS |

No test results are claimed beyond what has actually been executed and verified against this repository.

## 13. Performance

- The Excel student-import route (`/admin/students/import`) is lazy-loaded (`React.lazy` + a route-level `Suspense` boundary), so the `xlsx` library it depends on is not included in every other page's initial bundle.
- The web app's main production bundle is approximately **1.1 MB**; `xlsx` is isolated into its own on-demand chunk (loaded only when the import page is visited), separate from the main bundle.
- No further bundle-size or runtime-performance guarantees are made beyond what has been measured.

## 14. Known Limitations

- A full accessibility audit (complete keyboard-navigation, focus-visibility, and color-contrast verification across every screen) is still pending — only a targeted smoke check has been done so far.
- Seven transitive dependency vulnerabilities remain, all inside `apps/mobile`'s Expo/Metro build-toolchain dependency tree (`postcss`, `image-size`, `uuid`) — none are shipped in any deployed runtime bundle, and no direct dependency exists in this repository to patch them.
- The YouTube IFrame Player's own control chrome (its logo/title) can still navigate a viewer to youtube.com — this is inherent to the official embedded player and is not something an embedding site can suppress; Learnly does not add any additional "watch on YouTube" redirect of its own during playback.
- The Excel-import chunk remains relatively large on its own (xlsx is an inherently sizable library) even though it no longer loads on every page.
- Because of React Query's default retry/backoff behavior, a deactivated student's UI can take several seconds to visibly reflect the block, even though the underlying Firestore authorization denies access immediately on the very first attempt.

## 15. Future Scope

The following are documented as potential future directions only. **None of them are implemented, and none should be inferred as planned or committed work.**

- A complete accessibility audit and remediation pass.
- Improved mobile release/distribution (e.g., a proper native build and app-store-style distribution, if that direction is chosen).
- A dedicated staging environment separate from the production Firebase project.
- Additional admin-facing reporting (e.g., cross-student progress dashboards).
- Reintroducing server-side logic via Cloud Functions — only if a future requirement genuinely cannot be met within the Spark/client-authorized-by-Firestore-Rules architecture, and only as a deliberate, explicit decision to move off the strict ₹0 model.

## 16. Project Structure

```
learnly-mobile/
  firebase.json            Hosting, Firestore, and (dormant) Functions deploy config
  firestore.rules          Firestore Security Rules — the real authorization boundary
  firestore.indexes.json   Composite indexes
  .firebaserc              Firebase project alias (learnly-codeboosters)
  pnpm-workspace.yaml
  package.json             Workspace-root scripts (typecheck, test:rules, test:functions)

  apps/
    web/                   Admin Web + Student Web (Vite + React + React Router)
      src/
        components/        Shared UI primitives, layout, student-facing components
        context/           AuthContext (Firebase Auth + Firestore profile state)
        features/          Feature-scoped React Query hooks (courses, sessions, students)
        lib/                Firebase init, query keys, YouTube IFrame API wrapper
        routes/            Page components (admin/*, student/*)
    mobile/                Student Mobile (Expo Router + React Native)
      app/                 Expo Router file-based routes
      components/          SessionVideoPlayer, UI primitives
      context/             LearnlyContext (Firebase Auth + local progress state)
      lib/                 Platform-specific Firebase init (native/web)
      scripts/, server/    Static build/serve pipeline (Replit deployment)

  packages/
    shared/                Framework-agnostic TypeScript shared by web, mobile, functions
      src/
        authTypes.ts       LearnlyUser type, error mapping, password-reset helper
        adminUsers.ts, adminAccountCreation.ts   Admin-side student management
        excelImport.ts     Excel parsing/validation (SheetJS)
        courseQueries.ts, progressQueries.ts     Firestore read/write functions
        driveUrl.ts, resourceUrl.ts, youtube.ts  URL validation/normalization

  functions/               Cloud Functions — DORMANT, not deployed, not called by any app
    src/
      courses/, sessions/, admin/  Reference implementation of admin operations
      students/                    Reserved placeholder — the real implementation is
                                    client-side (packages/shared), not here

  tests/                   Firestore rules + Cloud Functions test suites, emulator-only
```

## 17. Git / Contribution

- Work from a branch for any non-trivial change; avoid committing directly to `main` for anything beyond documentation/config fixes.
- Run `pnpm typecheck`, `pnpm test:rules`, and `pnpm test:functions` before merging any change that touches `firestore.rules`, `functions/`, or shared authorization logic.
- Never commit `.env` files, service-account keys, or any other credential — `.gitignore` already excludes the standard set; verify `git status`/`git diff` before every commit regardless.
- Do not modify Firebase project configuration (`.firebaserc`, `firebase.json`) or Firestore Security Rules casually — these are the application's real security boundary.
- Do not enable Blaze or introduce a paid service without an explicit, deliberate decision to move off the Spark/₹0 architecture (see [Section 6](#6-firebase--cost-model)).

This repository does not currently have a formal, separately documented contribution policy beyond the discipline above.

## 18. License

No license file currently exists in this repository. All rights reserved by the project owner unless and until a license is explicitly added.
