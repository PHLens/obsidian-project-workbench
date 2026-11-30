# Problem Fields and Capture Directories Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Make independent problem fields explicit and route captured materials through configured per-kind destinations.

**Architecture:** Keep the current TypeScript DOM and protected-write architecture. A focused capture-directory model resolves validated destination lists and their effective read scope. Settings apply directory drafts together; capture dialogs obtain live destinations from the view.

**Tech Stack:** TypeScript, Obsidian API, Vitest, happy-dom, esbuild.

**Spec:** `docs/superpowers/specs/2026-11-30-status-and-capture-directories-design.md`

## Global Constraints

- Status and research stage retain independent storage and existing values.
- All three per-kind directory lists are empty by default.
- Paths are relative to the Vault and multiple entries are comma-separated.
- Configured template files remain excluded from snapshots and background reads.
- Submitted capture content remains saved once, including templates without a content placeholder.
- Deliver a verified local development build in both authorized device configurations with existing local settings preserved.
- Development documentation and commit messages use English. Product controls use Chinese.

## Review Focus

- Missing problem fields remain absent when another field is edited.
- External changes after opening an editor preserve both the file and unsaved draft.
- Settings changes during capture invalidate a removed destination without losing entered content.
- Per-kind-only configuration enables capture and Inbox indexing without a legacy root.
- Destination ordering changes defaults without triggering additional file reads.

---

### Task 1: Independent Problem Fields and Protected Full Editing

**Files:**
- Modify: `src/ui/components/problem-card.ts`, `src/ui/components/workbench-shell.ts`, `src/ui/property-model.ts`, `src/ui/modals/form-fields.ts`
- Modify: `src/ui/modals/edit-problem-modal.ts`, `src/ui/workbench-view.ts`
- Test: `tests/ui/property-editor.test.ts`, `tests/ui/problem-editing.test.ts`

**Interfaces:**
- Consumes: `writeFrontmatterWithExpectedHash(app, path, expectedHash, mutate)` and `parseNote`.
- Produces: visibly distinct labels and an `EditProblemModal` that submits changed values using the opening file hash, retains errors, and guards concurrent saves.

- [x] Write failing tests asserting visible problem status/research stage labels and isolated inline updates.
- [x] Write full-editor tests asserting fresh-file initialization, unchanged absent fields, external-edit conflicts, retained drafts, and one write for repeated submits.
- [x] Run `npm test -- tests/ui/property-editor.test.ts tests/ui/problem-editing.test.ts`; confirm the new assertions fail.
- [x] Read the file before opening the editor; capture its hash and initial values. Validate only modified fields, save only modified properties, and keep draft/errors visible on failure. Use entity-specific status labels so project controls remain correctly named.
- [x] Run the focused tests; expect all assertions to pass.
- [x] Commit with `fix: distinguish problem status and research stage`.

### Task 2: Capture Directory Model and Atomic Directory Settings

**Files:**
- Create: `src/model/capture-directories.ts`
- Modify: `src/ui/settings-model.ts`, `src/ui/settings.ts`, `src/main.ts`
- Test: `tests/model/capture-directories.test.ts`, `tests/ui/directory-settings.test.ts`

**Interfaces:**
- Produces: `CaptureDirectories = Record<InputKind, string[]>`, `normalizeCaptureDirectories(value: unknown): CaptureDirectories`, `parseDirectoryDraft(value: string): string[]`, `captureDestinations(kind, configured, fallback): string[]`, and `effectiveInputDirectories(configured, fallback): string[]`.
- Consumes: existing `inputDirectories` as fallback and `InputKind` from the Inbox model.

- [x] Write model tests for per-kind precedence, fallback, union, Unicode/spaces, duplicate removal, and rejection of absolute, traversal, empty-segment, backslash, and configuration-directory paths. Invalid persisted entries must never become write options.
- [x] Write settings tests asserting no saves while typing, a single grouped apply, preserved invalid drafts, and unchanged unrelated settings.
- [x] Run the new focused tests and confirm failures.
- [x] Implement directory parsing/resolution in the new model. Add empty defaults and load normalization. Render directory drafts with one apply button and field-specific errors; publish committed settings only after successful persistence.
- [x] Run focused tests and type checking; expect success.
- [x] Commit with `feat: configure capture directories by material type`.

### Task 3: Routed Capture and Consistent Scoped Loading

**Files:**
- Modify: `src/ui/modals/inbox-capture-modal.ts`, `src/ui/modals/form-fields.ts`, `src/ui/inbox-writes.ts`, `src/ui/workbench-view.ts`, `src/main.ts`, `styles.css`
- Test: `tests/ui/inbox-dialogs.test.ts`, `tests/ui/inbox-workbench.test.ts`, `tests/ui/refresh-performance.test.ts`, `tests/writes/inbox-template-content.test.ts`

**Interfaces:**
- Consumes: Task 2 destination functions and settings.
- Produces: live `InboxCaptureOptions.directories: () => CaptureDirectories` resolved with fallback by the view; `InboxCaptureInput.directory?: string` carries the selected destination. The view validates kind and destination immediately before calling `createInboxEntry`.
- Effective input roots feed snapshot construction, Inbox indexing, file reads, and event filtering. Compare sorted directory sets before refreshing data, while always retaining current destination order for creation.

- [x] Write dialog tests for visible destination, kind switching with preserved draft/associations, preferred-kind fallback, unavailable destinations, and refreshed choices after a settings conflict.
- [x] Write integration tests for per-kind-only creation/reference capture, Inbox membership, scoped event reads, unchanged read counts on reorder, and rejection of removed destinations.
- [x] Extend template tests to prove native and Templater creation use selected configured destinations while preserving content, source, associations, and existing same-title files.
- [x] Run focused tests and confirm failures.
- [x] Add the native directory selector and inline configuration errors. Revalidate against live settings on submit; preserve the draft and refresh choices on failure. Use the effective root union everywhere the existing view reads input directories.
- [x] Run focused tests and type checking; expect success.
- [x] Commit with `feat: route material capture to configured destinations`.

### Task 4: Documentation, Whole-Branch Verification, and Local Installation

**Files:**
- Modify: `README.md` and fixtures only where their UI expectations change.
- Record execution evidence outside personal Vault data.

- [x] Document independent problem fields, Vault-relative per-kind destination settings, fallback, and apply behavior with generic examples.
- [x] Run `npm run check`, fixture consistency checks, `git diff --check`, and a privacy scan of tracked changes; all must pass.
- [x] Obtain a fresh read-only whole-branch review; resolve actionable findings and rerun affected checks.
- [x] Inspect wide/narrow controls with long directory paths; ensure labels and destination selectors remain readable.
- [x] Back up only the target plugin runtime files outside the Vault. Hash all other plugin/config files before and after copying `main.js`, `manifest.json`, and `styles.css` into both authorized configurations.
- [x] Confirm both copies match the verified build and all protected hashes remain identical. Report local installation and any limits of live verification.

## Execution

Native implementation proceeds in the current worktree. Progress is recorded in `.superpowers/sdd/status-and-capture-directories/progress.md`.
