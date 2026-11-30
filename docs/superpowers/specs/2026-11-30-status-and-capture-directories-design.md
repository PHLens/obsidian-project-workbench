# Explicit Problem Fields and Capture Directories

## Purpose

Make problem lifecycle status and research stage understandable as separate properties, and let material capture save into configured destinations for each material type. Preserve submitted text, existing records, protected writes, and bounded data loading.

## Problem Status and Research Stage

Problem cards show visible labels for both **Problem status** (status) and **Research stage** (stage). The status picker, stage picker, full problem editor, and filters use these same names and field meanings.

Status describes the lifecycle of the problem. Stage describes its position in the research process. An active problem can remain in the inbox stage until its research stage is explicitly changed. The fields retain their existing values, custom options, and independent storage.

Inline editing saves only the selected property and refreshes the card from the resulting note. The full problem editor reads the current file when opening. It saves changed fields against that opening content hash, preserving other frontmatter and body content. A conflicting external edit leaves the file untouched and keeps the form and draft visible with an error. Concurrent submissions are coalesced by disabling in-flight controls.

Unchanged missing fields can remain missing. An edited lifecycle, stage, or role value must be nonempty. The editor does not write defaults to unrelated properties while changing another field.

## Capture Directory Behavior

Add a captureDirectories map to local plugin settings:

- paper: a list of Vault-relative destination directories.
- idea: a list of Vault-relative destination directories.
- note: a list of Vault-relative destination directories.

All three lists are empty by default. A nonempty per-type list determines that type's destinations. An empty per-type list falls back to the existing inputDirectories list. The first applicable directory is the default.

The capture dialog shows a **Save directory** field near material type. It displays the actual destination and lets people choose among the applicable configured directories. Switching material type updates its available destinations while preserving title, content, source, and associations. If the current destination is shared by the new type, it can remain selected; otherwise the first applicable directory is selected.

The preferred initial kind remains idea for new capture and note for reference capture. If that kind has no destination and another kind has one, the dialog starts with an available kind and visibly displays its destination. A missing destination for the selected kind prevents submission with a field-specific configuration message.

Referencing an existing note creates the reference entry in the selected destination. The referenced note remains the source.

## Settings

The existing inputDirectories setting remains the default material directory list for compatibility. Its visible label becomes **Default material directories**. Add paper, idea, and note directory fields under a dedicated capture-directories section. Paths are relative to the Vault and multiple entries are comma-separated.

Directory edits remain drafts until **Apply directory settings** is activated. Applying the group validates its paths, saves once, and updates open workbench views. Invalid paths retain their draft text and show an actionable error.

Safe directories permit spaces and Unicode and reject absolute paths, parent traversal, empty path segments, backslashes, and Obsidian configuration directories. New per-type paths stay in the active configuration's data.json. Source defaults and fixtures use generic empty or example values.

Applying destination-order changes updates capture defaults without reloading note data when the effective watched roots are unchanged.

## Loading and Indexing

The input scope is the union of the legacy inputDirectories list and all explicitly configured per-type directory lists. Data loading, vault event filtering, global Inbox indexing, and project-scoped material projections use this same effective scope.

Configured directories include their descendants for reads and event filtering. The capture picker lists only explicitly configured destinations. Unconfigured folders are not offered as write targets.

Changing destinations does not relocate existing files. Legacy input roots can continue to include existing material. Captured input_kind metadata determines the material's kind; folder names do not silently change it.

Configured template files remain excluded from snapshots and background reads. Folder settings add no vault-wide scan or source-note enrollment. File-content and parsed-note caches, hidden-view deferral, and coalesced refresh behavior remain active.

## Creation and Write Boundaries

At submission, revalidate the material kind and selected directory against current settings. A destination removed while the dialog is open prevents writing and keeps all entered text and selections. Refresh the directory choices so a valid target can be selected without retyping content.

The destination must be an existing Vault directory. A missing folder or a file used as a folder produces an error while preserving the form. Destination directories and collision-safe filenames remain controlled by the workbench, independently of template content.

Templates are chosen by material kind and retain the existing native/Templater execution behavior. The configured destination is passed through the existing guarded creation adapter. Template execution that moves the target away from the requested destination must produce an error rather than silently changing the selected destination.

Submitted capture content remains saved once, including templates without a content placeholder. Existing same-title records remain intact. Source, project/problem associations, and pending/processed semantics remain independent of routing.

## Approaches

For problem fields, explicit independent status and stage controls preserve lifecycle and research-process information. Combining the fields would remove that distinction and introduce a metadata migration.

For capture destinations, per-kind lists with an explicit selector make the target visible and support multiple configured destinations. Automatic-only routing is simpler but cannot select another allowed destination for an individual record. A free-form arbitrary-path entry would weaken the configured write boundary.

The implementation uses the existing TypeScript/DOM/settings architecture and native selectors. Module boundaries and exact spacing remain implementation choices.

## Acceptance Evidence

- The card visibly labels status and research stage. Editing either changes only that property, and the disk, card, full editor, and filter values agree afterward.
- A stale metadata cache does not initialize the full problem editor incorrectly. An external edit after opening produces a retained-draft conflict rather than an overwrite or a false success.
- Per-kind defaults, multiple destinations, kind changes, and legacy fallback select the expected write path.
- Capture works when per-type destinations exist and the legacy list is empty, including no-project and reference-note flows.
- Missing, removed, absolute, parent-traversal, backslash, and configuration-directory destinations prevent writes while preserving input.
- Apply saves the directory group once. Destination reorder and unrelated settings changes do not reread notes.
- Reads, event filtering, Inbox counts, material associations, and scoped search include configured input roots and exclude unrelated files and templates.
- Native and Templater capture retain content, source/association fields, and collision safety in the selected directory.
- Wide and narrow forms keep the destination and property labels readable with long paths and enlarged fonts.
- Type checking, full tests, production build, both device bundles, privacy/diff checks, and a final review pass before local installation.

## Delivery

Deliver a verified local development build in both authorized device configurations with existing local settings preserved. Publishing a release is outside this delivery.
