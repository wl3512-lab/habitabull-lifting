# HabitaBull native iPhone core design

Prepared October 14, 2026. Device and release scope are confirmed by the user. This specification is proposed for final design review; Swift implementation has not started.

## Outcome and scope

Build a native iPhone app for the first Apple release of HabitaBull. The user selected core workouts, timer, progress, photos, and backups first. The app must remain usable without a network or an account.

The current web app is the behavioral and visual reference. Its repository is `/Users/lucyliu/Desktop/habitabull`; the accompanying product/design material is `/Users/lucyliu/Desktop/Portfolio Documentation/habitabull redesign`. The inspected source revision is `444097c`. An October 13 test run passed 824 tests in 42 files; this is a web baseline, not evidence of native correctness.

Included:

- Current onboarding and bull arrival/comeback behavior, Today, planned and quick workouts.
- Fast set logging, weight/repetition controls, plate loading, lift changes, partial-session stopping, and session completion.
- Rest and cardio work timers, checkpoint recovery, haptics, and an optional local timer alert.
- Manual weekly planning, day templates, local workout-text import, exercise search/guidance, favorites, custom lifts, and named saved workouts.
- Progress, consistency, personal records, optional goals, body-weight history, calendar, and day details.
- Post-workout notes, progress photos, photo comparison, profile preferences, and compatible backup import/export.
- Existing playlist links and exercise-demo links, opened through native system presentation.

Deferred from this first native release: Crew, remote AI calls, accounts, cloud sync, Apple Watch, HealthKit, and Live Activities. The web app keeps its existing features. Core planning uses deterministic rules and manual choices. Existing text-based constraint and workout-import entry points use the current local parsers and preview their interpretation before applying it; they make no remote AI request.

## Approach

The recommended approach is a native SwiftUI client and a pure Swift rules package. It gives the logging interaction and local data a native implementation while retaining the product's established behavior. A native client coupled to the existing network services is a later expansion of this same architecture, once Crew or AI is selected for a release. Rebuilding those services at the same time would add work outside the chosen core scope.

## Platform and project constraints

- First-release device: iPhone. Portrait presentation; the supported-device family is iPhone, without an iPad-specific layout or Watch target.
- Proposed deployment target: iOS 18.0 or later. Build with the installed Xcode 26.6/iOS 26.5 SDK or a newer accepted release toolchain. The deployment target and build SDK are different settings. [Apple Xcode requirements](https://developer.apple.com/xcode/system-requirements)
- Swift 6 language mode; SwiftUI and Observation for UI/state, SwiftData for local records, PhotosUI for photo selection, and UserNotifications for optional timer alerts.
- Use Apple frameworks and a local Swift package. No third-party runtime dependencies are needed for core v1.
- Keep weights in pounds to match current behavior and backup semantics. Keep legacy optional fields readable; do not introduce a unit conversion as part of migration.
- Proposed application identifier: `xyz.lucyliu.habitabull`, already present in the legacy wrapper configuration. Confirm its registration and any existing app record before signing/upload.
- Prepare the project in `native-ios/` in the existing app repository. The existing `ios/` folder is a Capacitor wrapper and is not the implementation base.

## Structure and responsibilities

| Boundary | Responsibility | Reference |
| --- | --- | --- |
| `HabitaBullCore` local package | Codable domain values, deterministic rules, date semantics, validation, backup DTOs, and test fixtures | `lib/types.ts`, `lib/engine.ts`, and pure helpers |
| Persistence | Translate domain values to SwiftData records, explicit saves, recoverable errors, and schema versioning | `lib/storage.ts`, `lib/sane.ts` |
| Photo repository | App-owned image files, metadata, thumbnails, staging, and export data URLs | `lib/photos.ts`, `lib/photo-album.ts` |
| App state/coordinator | Observable UI state, selected session identity, navigation, and command handling | `app/page.tsx` |
| Workout feature | Logging, plates, exercise changes, timer/checkpoint state, end/finish summaries | Current logging/timer components |
| Planning feature | Week editor, templates, exercise selection, local text import, favorites, custom lifts, and workout library | `lib/plan.ts`, `lib/workouts.ts`, `lib/day-fit.ts`, `lib/import.ts` |
| History feature | Progress, calendar/day details, goals, weigh-ins, notes, and photos | Current progress/calendar/photo components |
| Native services | Haptics, timer alerts, Files import/export, share presentation, and external links | Apple device frameworks |
| Design system | Current colors, Barlow typography, mascot assets, branded controls, and accessible adaptation | `app/globals.css`, `public/`, current screens |

Domain values do not import SwiftUI or SwiftData. Persistence models are implementation details behind a repository interface. The rules package can be tested without a phone, database, UI, or service. The app coordinator does not become a second workout engine.

## Data and persistence

Use a versioned SwiftData schema with independently identified profile/settings, routines, sessions/checkpoints, goals, weigh-ins, custom exercises, saved workouts, day-library entries, and photo metadata. Preserve the local monthly challenge if present in a backup even though Crew is deferred. Never infer session identity solely from its date.

The UI works with domain values. Commands save the changed records explicitly rather than relying on autosave to eventually capture a logged set. Keep a single ordered persistence writer so a rapid second tap cannot allow an older state to overwrite a newer one. Photo conversion and backup encoding run off the UI thread. [Apple ModelContext documentation](https://developer.apple.com/documentation/swiftdata/modelcontext)

New photos are app-owned files in Application Support, with SwiftData metadata pointing to their paths. Generate thumbnails for lists and load full images on demand. Follow the current maximum-edge policy of 1400 pixels and JPEG quality 0.82 for new stored photos, preserving orientation. Preserve imported image bytes rather than recompressing existing backup photos. Filenames are generated by the app; imported IDs never become filesystem paths.

Use the native PhotosPicker for selecting images and copy the selected content into the app's storage. A canceled or unavailable selection leaves the workout untouched. [Apple PhotosPicker sample](https://developer.apple.com/documentation/photokit/bringing-photos-picker-to-your-swiftui-app)

A save failure must be visible and recoverable. Keep the in-memory workout available, show that its latest changes have not been saved, and offer retry and export. Do not silently initialize an empty database after a load or migration failure; show a recovery state that preserves the original store. Only a successful commit can be described as saved.

## Rules and identity parity

Port existing behavior rather than redesigning programming during the platform change:

- Deterministic workout generation, named day templates, starting loads, reps, progression, deloads, substitutions, and favorite selection.
- Logged-set facts drive history and progression. Temporary adaptations and freestyle workouts do not overwrite the saved plan.
- A completed session or at least one done set counts as attendance, matching `lib/attendance.ts`. An empty started workout does not count.
- Keep separate sessions on the same day and preserve each session's ID. Legacy sessions without IDs receive deterministic collision-safe IDs using the current migration behavior.
- Preserve custom exercise IDs, full saved-workout relationships, mixed-repetition sets, hold seconds, and cardio minutes/incline semantics.
- Store the original local `YYYY-MM-DD` workout date. Absolute timestamps describe start, completion, and timer deadlines; timezone changes do not relabel a historical workout.
- Preserve missing optional values separately from explicit empty arrays, especially `Profile.anchors`. Unknown historical exercise IDs remain in history with a readable fallback label.

The native port must match reference outputs for representative inputs from `engine`, `templates`, `workouts`, `plates`, `plan`, `day-fit`, `import`, `calendar`, `schedule`, `progress`, `attendance`, `session-memory`, `constraints`, `sane`, `voice`, and `backup` tests. Differences in collection ordering or numeric rounding must be intentional and documented, not accepted by weakening the comparisons.

## Workout flow and timers

Keep the current entry flow: short onboarding, optional personal reason, then a workout. Goals, schedule details, equipment, and preferences remain available without blocking the first session.

Starting a planned or quick workout creates an explicitly identified session. Logging a set updates its done flag and the checkpoint, saves, then presents the appropriate rest/workflow state. Existing controls for adding or dropping unlogged sets, changing the next lift/load, and loading the bar remain available. End preserves the partial workout. Finish keeps only the work actually logged and clears its checkpoint.

Persist duration, absolute deadline, mode, exercise ID, next load/reps, and selected exercise. Render remaining time from the deadline; do not rely on a repeating task surviving screen lock or app suspension. Resuming validates that the checkpoint still belongs to the session and an unfinished exercise, using the same fallback as the web app.

Rest completion follows current behavior: a foreground chime/haptic, a short beat, and return to logging; it never marks the next set done. Work mode requires an explicit finish action and records the actual rounded minutes worked rather than the requested duration. A background alert never completes work or logs a set.

Offer notification permission in context when someone enables timer alerts. Schedule an alert for the current deadline and cancel it when the timer is skipped, changed, or the workout ends. Denial leaves timer recovery and foreground behavior working. Do not request continuous background execution for a countdown, and do not promise exact system alert delivery. [Apple local notifications](https://developer.apple.com/documentation/usernotifications/scheduling-a-notification-locally-from-your-app)

## Design and navigation

Carry over the current charcoal surfaces, muted cyan, oxide orange action color, done green, Barlow/Barlow Condensed typography, and filled-eye mascot assets from `public/`. Source current tokens from `app/globals.css`; dated portfolio screenshots are supporting references rather than a second token source.

Use native navigation/presentation while retaining the branded controls and information hierarchy. The main destinations, in order, are Today, Calendar, Progress, and Profile. The main navigation is absent during active logging, rest, and completion modes, matching the existing workout focus. Planning/library and photo comparison are reachable from their existing contexts. Crew has no destination in core v1.

Logging remains usable with one thumb: retain the large stepper and primary-action geometry, make numbers readable, and avoid covering controls with navigation chrome. Native fonts scale with Dynamic Type; long labels wrap without hiding actions. VoiceOver names include value, unit, and action. Controls have at least 44-point targets, done states include more than color, and motion respects Reduce Motion.

Keep the bull's established language and no-guilt comeback behavior. Do not replace the product with a generic system-form layout. Use current source/screens to review the native equivalents of Today, logging, rest, editor, progress, calendar, profile, and photos.

## Backup contract and migration

The public backup format remains version 1: `app`, `version`, `exportedAt`, `state`, and `photos`. Native database versions are separate from this public format.

Import every recognized AppState field: profile, routines, sessions, goal, goalDismissed, challenge, weighIns, customExercises, dayLibrary, and workouts. Photo entries retain id, date, addedAt, and image data URL content. Optional newer fields may be absent from older files. Reject unsupported future versions and malformed structural data before replacing anything; report validation failures without silently discarding valid history.

Present an import summary with counts and replacement wording before confirmation. Imports replace rather than merge, matching the current product. Stage decoded images under unique app-generated filenames, validate the complete replacement state, and commit records and photo metadata together using an import context with autosave disabled. Publish the new UI state only after success. On failure, roll back records and remove staged files. Retain old image files until the replacement commits; clean unreferenced files only after checking committed metadata, including after crash recovery.

Export one self-contained JSON file through Files/share presentation. Use the same `habitabull-YYYY-MM-DD.json` naming. Include every local record and referenced photo. If any referenced photo cannot be read, explain the export failure and offer recovery rather than calling an incomplete backup complete.

Safari data moves through web export and native file import; the native app does not directly read browser storage. Crew identity is not in this backup and is outside core v1. A future Crew release needs its own identity/rejoin design.

## Network boundary

Normal use, photos, progress, and backups require no network. Core v1 sends no workouts, notes, images, or constraint text to the existing Crew/AI endpoints. Retained Spotify and YouTube links open only when requested, using system URL handling or native browser presentation; the application UI is SwiftUI. If a link cannot open, show a short message and keep the workout available. External media availability never blocks exercise guidance or logging.

## Delivery milestones and acceptance

Each milestone gets a focused implementation plan and must produce a working, testable result before expansion.

| Milestone | Deliverable | Evidence required |
| --- | --- | --- |
| 1. Native domain and migration | Native app target, local rules package, persistence, and backup codec | App builds for Simulator; rules/DTO cases match reference fixtures; old IDs/dates/optional values survive round trips; save/import failures preserve prior data |
| 2. A complete workout | Onboarding, Today, planned/quick logging, plates, timer, end/finish, and recovery | Complete and partial sessions persist; multiple sessions on one date stay distinct; background/relaunch returns to the correct checkpoint; timer expiration never invents a set |
| 3. Editable workouts | Week/routine editor, local text import/constraints, exercise library/guidance, custom lifts, favorites, and saved workouts | Editing preserves logged work; text interpretations are previewed; day edits and named workouts retain their established relationships; temporary substitutions do not become permanent |
| 4. History and photos | Progress/goals, weigh-ins, calendar/day details, notes, profile, photo gallery/comparison, Files backup flows | Attendance is consistent across screens; mixed reps and time-based work display accurately; failed/canceled photo/import operations leave records intact; native export is accepted by the web backup parser |
| 5. Apple distribution candidate | Native icons/launch behavior, permissions/privacy copy, release settings, archive, and TestFlight preparation | Supported iPhone Simulator checks and physical-device checks pass; archive validates; signing/app record and release metadata are supplied; actual TestFlight upload remains a separate distribution action |

Use Swift Testing for the domain and persistence/backup integration cases, and XCTest UI checks for the critical workout/relaunch flow. Visual review covers small and large supported iPhone sizes and large text. Physical-device checks include airplane mode, lock/unlock during rest, leaving the app, photo selection, Files/share, notification refusal, and backup recovery.

Do not rerun unrelated web checks merely to claim native validation. If web export tooling is changed to support fixtures or interoperability, run the affected web checks and the existing test suite. The first native milestone is accepted only on native build/test evidence, not on this specification.

## Distribution inputs and review boundary

The owner will supply or confirm the Apple Developer team, existing app-record status, support contact/URL, privacy-policy URL, and final listing text/screenshots before upload. Development and Simulator tests can proceed before those inputs are available. Confirm signing and app identity before creating/uploading a distribution build. [Apple distribution guide](https://developer.apple.com/documentation/xcode/distributing-your-app-for-beta-testing-and-releases)

Provide the privacy policy in the app and store metadata, and describe the shipped data flows accurately. Local-only records and user-requested external media links must be evaluated separately when completing App Privacy answers. Review required-reason APIs and manifests from the actual native implementation. [Apple App Review privacy requirements](https://developer.apple.com/app-store/review/guidelines/#privacy), [App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/)

This core design does not include a public Crew feed or third-party AI transmission. If either is introduced later, its content-handling/provider/consent work is part of that later release specification. It must not be enabled as an undocumented shortcut in core v1.

## Final review decision

Confirm this native core design, including the proposed iOS 18.0 minimum and the existing visual direction, before the first implementation plan and Swift project are generated. Account credentials and distribution metadata are release inputs, not prerequisites for reviewing this design.
