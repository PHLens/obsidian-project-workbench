# Obsidian Project Workbench

Project Workbench is a mobile-compatible Obsidian plugin for project planning, research tracking, and progress review. It keeps Markdown as the source of truth and provides a visual workbench for projects, problems, tasks, notes, and explicitly pending inputs.

## Preview

![Project Workbench desktop preview](docs/assets/project-workbench-preview.svg)

The illustration shows the workbench's three regions: project navigation on the left, the active project and problems in the center, and focus/timeline/inbox context on the right.

The workbench provides:

- left project and navigation sidebar;
- center project summary and layered problem cards;
- right focus panel, timeline, related tasks, and pending inbox;
- adjustable side columns and responsive drawers for narrow panes;
- search, full-text opt-in, multi-select filters, and archived-item toggle;
- create, edit, associate, focus, archive, and open actions;
- conflict-aware Markdown frontmatter writes.

## Data model

Project Workbench reads existing Markdown files. It does not create a database or a second project-state store.

- Projects: `type: project`, `status`, `problems`, `focus_problems`, `current_gate`, `next_milestone`.
- Problems: `type: problem`, `status`, `stage`, `research_role`, `up`, and the `## Next Step` section.
- Experiments: `type: experiment`, a `project` link and a `problems` list of links.
- Tasks: TaskNotes-compatible `status`, `priority`, `due`, `projects`, and `tags` fields.
- Pending inputs: `pending: true` and `processing_status` (`pending` or `processed`).

Existing values are preserved when read. The plugin does not batch-migrate or rename existing notes.

## Development and test Vault

All development is performed in the repository's `test-vault/`. The fixture is intentionally generic and contains a Demo Project; it is safe to reset or delete.

```bash
npm install
npm test
npm run typecheck
npm run build
node scripts/check-device-configs.mjs --vault test-vault
```

The test fixture contains separate `.obsidian-desktop` and `.obsidian-mobile` configurations. Both configurations must contain the same plugin bundle and manifest. The checker compares their bundle hashes.

To try the plugin in Obsidian:

1. Open `test-vault` as a Vault.
2. Install or copy the same `main.js`, `manifest.json`, and `styles.css` into the plugin directory for the active device configuration.
3. Enable **Project Workbench** in Community Plugins.
4. In **Project Workbench → Data scope**, configure `Projects`, `Problems`, `Tasks`, `Inputs`, and `Records` for the respective directory fields, then select **Apply directory settings**.
5. Run **Open project workbench** from the command palette, select a project, and try the create/edit, focus, filter, and association actions.

## Directory configuration

Directory lists are empty on first use. Configure the project, problem, task, default-material, and progress-record directories in the plugin settings. Paths are relative to the Vault root; multiple directories are separated by commas, and subdirectories are included when reading. Directory edits take effect together after **Apply directory settings**. Invalid paths keep the draft visible without applying any directory changes.

Under **Material save directories**, configure separate destination lists for papers, ideas, and notes. For example, papers can use `Library/Papers, Library/Reviews`, ideas can use `Ideas`, and notes can use `Notes`. The first directory is the default. The capture dialog shows the selected destination and allows switching among that type's configured directories. An empty per-type list falls back to **Default material directories**. If the preferred initial type has no destination, capture starts with another configured type. Changing types or destinations preserves entered content and associations.

Destination folders must already exist. Absolute paths, traversal, empty path segments, backslashes, and Obsidian configuration directories are rejected. If a destination is removed from settings while capture is open, saving preserves the draft and asks for a current destination. Directory changes affect subsequent captures; existing records stay in place.

The workbench reads Markdown only in the configured directories. Material scope includes the default-material directories and all explicit per-type destinations. Empty directory lists disable the corresponding category; materials remain enabled when any default or per-type root is configured. Search and panel changes use the loaded snapshot; changes outside the configured directories do not schedule a reload. Reordering destinations changes creation defaults without reloading note data.

Include classification destinations in the material directory settings to keep moved records in the workbench and its counts. These settings control both creation destinations and the read/watch scope. Records retain their explicit pending/processed metadata after a move; the notification badge counts pending reviews.

Settings are stored by Obsidian in `<config-dir>/plugins/research-workbench/data.json`, where `<config-dir>` is the vault's active configuration directory. The same location applies to separate desktop and mobile configuration directories. Keep this file local to the vault; distribute only `main.js`, `manifest.json`, and `styles.css` when updating the plugin. Updates preserve existing settings.

## Custom creation templates

Under **Settings > Project Workbench > Templates**, configure a Vault-relative Markdown path for projects, problems, tasks, papers, ideas, and notes. Leave a field empty to use the built-in template. Template files are read only when the corresponding record is created; they are not indexed, watched, or included in snapshots.

Supported variables are `{{title}}`, `{{name}}`, `{{goal}}`, `{{question}}`, `{{content}}`, `{{kind}}`, `{{date}}`, `{{project}}`, `{{projectPath}}`, `{{problem}}`, `{{problemPath}}`, `{{source}}`, `{{status}}`, `{{stage}}`, and `{{researchRole}}`. Optional values become empty strings. Unknown variables and invalid YAML frontmatter stop creation before any file is written. Template paths must end in `.md`, stay inside the Vault, and use forward-slash relative paths such as `Templates/paper.md`.

The plugin applies required type, status, association, and Inbox fields after rendering while preserving custom frontmatter fields and body content. Existing notes and local settings are unchanged.

Inbox content entered during capture is retained even when the selected template omits it. Native body `{{content}}` placeholders keep their original placement; otherwise, captured notes are saved in a separate notes section. Creating another entry with the same title preserves the existing file and uses a distinct destination filename.

When Templater is installed, templates containing `<% ... %>` are executed through Templater at creation time. Templates using only `{{...}}` variables use the built-in renderer. Templater templates require the Templater plugin to be enabled on the active device; if its runtime is unavailable or fails, creation stops and removes any partial file. Templater's internal runtime adapter follows the installed plugin version and may require maintenance after a Templater upgrade.

## Inbox capture and direct editing

The Inbox is available before the first project exists. Use **Add material** in the shared header or **New entry** in the Inbox to capture a paper, idea, or note with a title. Project and problem associations are optional during capture and can be added later. Capture from a project or problem starts with that context selected.

Use **Reference existing note** to select a Markdown note from the vault. This creates a reference entry in the selected material destination while preserving the source note. Source directories do not become part of background loading.

Pending means provisionally valuable material whose value is not fully confirmed. Processed means its value has been confirmed and the source has been organized for traceability. Neither association nor reading progress completes this review. Existing association-oriented labels are displayed as pending until explicit confirmation; stored notes are not bulk-migrated.

The header Inbox icon and sidebar badge show the global pending backlog. Clicking them opens pending reviews with stale filters cleared. Simply opening Inbox does not clear the badge. Panel tabs and the project rail show scoped counts.

Each Inbox entry supports multiple project/problem associations. Association changes preserve its processing state. Pending, processed, and all-item views keep entries accessible after processing. Problem **View material** and the project rail open a filtered Inbox; shared Inbox navigation returns to the global list.

Click problem status, stage, role, or tags to edit that field. Project status, current gate, and next milestone also support direct editing. Pick an existing value or enter a custom one; Escape cancels. Tags support multiple values, and longer goal text uses save/cancel controls. A note changed externally while its editor is open produces a conflict message and preserves the entered value.

Inline selectors show all available choices before typing. The full problem editor uses native dropdowns for status and research stage, including existing custom values; select **Custom…** to enter another value.

**Problem status** (`status`) describes the problem lifecycle; **Research stage** (`stage`) describes its position in the research process. They are labeled separately on cards, editors, and filters. Updating either leaves the other unchanged. The full problem editor reads the current file when opening and saves only changed fields; a later external edit prevents the write and keeps the draft available.

The workbench title and icon return to the current project home. Header **Back** and **Forward** controls restore visited pages, selected projects, material scopes, search/filter values, and scroll positions using the loaded snapshot. Page state also participates in Obsidian view navigation.

Built-in problem notes include a Dataview list under **Reference**. It lists notes whose `problems` property contains the current problem link, across all Vault directories, and excludes notes with `type: project`. Rendering this list requires the Dataview plugin.

## Research progress in daily notes

Use **Record Research** from the command palette or assign it a native Obsidian hotkey. Each problem card also has **Record progress**, and the project progress page offers the same action. All entry points open one form with an optional title, Markdown body, and project/problem associations. Current problem notes and unambiguous material associations are preselected; selected text can prefill the body. Saving leaves the current editor in place.

Configure **Progress record directories** to include the active Daily Notes folder. The plugin follows the device's Daily Notes directory, filename format, and template. When Daily Notes configuration is unavailable, the first record directory and ISO date filenames are used. Daily targets outside the configured record scope are rejected. Directory and research-section edits take effect through **Apply directory settings**.

A missing daily note is created from its configured template. Standard title/date/time variables and optional Templater execution are supported. Records use the local date/time displayed when the form opens. Entries for the same problem share a daily section, with individual timestamped records and stable source identifiers. Unrelated journal sections remain intact. Failed saves retain the draft, and a changed destination requires confirming the newly displayed target.

The progress page and recent timeline display individual linked records. **Original / Edit** opens the current record in its daily source, even after preceding text shifts its line. Existing flat timestamp records, compatible research headings, and linked research bullets remain readable. Plain title mentions and links inside code examples do not create associations. Record parsing reuses the existing scoped file caches.

### Link daily progress through an experiment

In **Data scope**, set **Experiment directories** (实验目录) to the folders containing experiment notes and apply the settings. Leave this field empty to disable experiment indexing. Project, problem and daily note directories are configured separately.

For example, a daily entry under `## Research` can consist of:

```markdown
### 10:30 · Baseline comparison

The two runs had similar latency. A larger sample is needed.

[[Baseline trial]]
```

With the following frontmatter in `Experiments/Baseline trial.md`, the entry appears on the project timeline and in the linked problem's history:

```yaml
---
type: experiment
project: "[[Projects/Demo Project]]"
problems:
  - "[[Problems/Precision Study]]"
---
```

The index follows one hop through the experiment's current properties, not links in its body. Changing these properties updates the associations of earlier entries on refresh. Use a unique filename or a vault-relative path to disambiguate a link. Explicit project or problem selections on native records take precedence. Reading an entry requires no block ID or plugin comment and never rewrites the daily note.

QuickAdd is optional. [The adapter example](examples/quickadd-record-research.js) forwards an existing QuickAdd shortcut to the native API. When adapting a script shared with other record modes, delegate only its research branch. The Workbench command and buttons work with QuickAdd disabled.

Other integrations can call the enabled plugin's `recordResearch({ projectPath, problemPath, sourcePath, initialBody })` method. Every option is optional; the promise resolves to the saved source/entry or `null` on cancellation. This uses the same dialog and guarded save path as the native command.

## Research history and validation reasoning

Open **Research history** in the project sidebar to trace research rounds and their explicit continuations. The header shows the project's optional current research question (`research_question`) and tentative paper contribution (`paper_claim`). **Edit research direction** updates those fields with conflict protection.

Each problem card has **Validation plan**: the judgment to test, why it matters, the method or controls, and interpretation criteria. The plan is stored in a delimited Markdown block under `## Validation Plan`; manual text and other sections remain intact. **Record Research** keeps its quick body-first flow and adds an optional reasoning section. By default, saving snapshots the currently selected problem's plan. Individually filled fields override that snapshot, and inheritance can be disabled. Later plan edits do not change historical records.

A round can include its judgment, reason, method, criteria, interpretation, next action with rationale, and a continue/revise/pause/stop decision. Select **Previous records** to add explicit parents and an optional shared continuation reason. Parent candidates load only when expanded. **Continue from here** opens the same native capture form with that round selected as a parent. Record observations stay in the original daily note; readable reasoning and portable Obsidian block links are saved alongside them.

The graph uses chronological rows with branches and only draws explicitly recorded connections. Dates alone do not establish causality. Select a round for full observations, reasoning, source actions, and prior reasoning revisions. Missing context is labeled pending. **Supplement reasoning** preserves the original body and timestamp, labels later additions, and keeps previous reasoning revisions. Legacy records without stable identifiers become eligible parents only after an explicit supplement save; opening or canceling a form does not modify them. Ambiguous source records, unavailable parents, self-links, and cyclic edits are rejected.

Use graph/list mode, problem filtering, zoom, and older/newer navigation. Pages contain at most 40 rounds, and parent actions can navigate across pages. Unavailable, duplicate, or cyclic manually edited references are reported for source inspection. The responsive layout places details below the graph in narrow panes. Selection and capture typing do not reread daily notes; scoped caches and disposed layout observers bound background work.

## Adjustable columns and problem cards

Drag the separators to adjust navigation and context widths. Focus a separator and use the arrow keys to resize it; Home or a double click restores its default width. Header controls collapse either side and restore it, and the focus control temporarily shows only the main area. Requested widths and visibility are stored in the active configuration's local `data.json`.

Narrow panes show the side columns as drawers. Open them from the header, close with Escape or an outside tap, and return to the saved column layout when more space is available.

Each problem card separates its overview, editable properties, Next Step, and footer actions. Focused problems stay first. The Next Step preview shows three entries and expands to the full list, preserving source order and completion states. It reads checklist, bullet, and numbered entries under `## Next Step`, `## Next Steps`, or `## 下一步`. The preview is read-only; **Original note** opens the current source section for editing. Default problem search covers the overview and every Next Step entry.

Problems remain a vertical list. Within each card, the overview and properties share the left column while Next Step occupies the right column when space permits. The identity row and footer span the card. Resizing the surrounding columns can return narrow cards to a single column; long content wraps without truncation.

Use the visible **Set focus / Remove focus** button on each problem card. Each project supports up to three simultaneous focus problems, and the focus panel displays the current count. At the limit, remove a focus before adding another. The same limit applies when associating or creating a problem with focus enabled. Existing selections remain intact, and removing a focus is always allowed.

## Build output

`npm run build` produces:

- `dist/main.js` — the Obsidian plugin bundle;
- `dist/cli/export-context.js` — the Node CLI context exporter.

Only the plugin entry bundle is intended for mobile Obsidian. The plugin bundle contains no Node.js or Electron imports.

## Optional formal Vault handoff

The formal Vault is never touched by ordinary tests or builds. Before a handoff, create a readonly baseline outside the Vault:

```bash
node scripts/verify-formal-vault-readonly.mjs \
  --vault /path/to/formal-vault \
  --write-baseline /path/to/backup/formal-baseline.json
```

After the baseline and a separate configuration backup exist, installation requires an explicit apply flag and the baseline:

```bash
node scripts/install-formal-vault.mjs \
  --repo /path/to/project-workbench \
  --vault /path/to/formal-vault \
  --formalVault /path/to/formal-vault \
  --backup /path/to/backup/project-workbench-install \
  --baseline /path/to/backup/formal-baseline.json \
  --apply true
```

The installer accepts the target Vault only when the user supplies it explicitly, requires `--apply true`, keeps backups outside the Vault, copies the same bundle to desktop and mobile configuration directories, and checks that non-target files retain their baseline hashes.

## Privacy and repository hygiene

Do not commit personal Vault content, absolute home-directory paths, usernames, local backups, generated bundles, or Obsidian workspace state. The repository's `.gitignore` excludes generated output and local backups. Replace `/path/to/...` placeholders with local paths only in shell commands; do not write those paths into tracked files.

## License

MIT License. See [LICENSE](LICENSE).
