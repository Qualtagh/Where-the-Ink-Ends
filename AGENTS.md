# Agent instructions

What the game is, how it is built, its controls and how to run it are in [overview.md](overview.md). Keep it true to the game. [README.md](README.md) is a short page for players.

## Workflow

- When a task (or a subtask of a compound task) is done, commit it. Do not wait to be asked.
- Never push changes.
- Commit separate changes separately.
- If a task contains several independent changes, commit each separately as you go.
- Always distribute independent tasks among subagents. If a request contains independent workstreams, split them across subagents rather than giving one agent the whole pile.
- Subagents commit their own finished work independently. The coordinator should not be the only one committing. When a subagent finishes a coherent change, it commits that change itself. Still never push. Still commit separate changes separately. When several subagents work in parallel, each commits only the files it owns.
- A subagent that starts the game for verification must use its own free port, not the shared default, if another server may already be running.
- Do not reload or lock another agent's browser tab.
- Keep to owned files; do not edit a file another running agent owns.

## Tests

- Never add tautological tests. It's ok to have unit tests comparing a specific case to a general implementation. It's ok to have integration or end-to-end tests. But comparing actual implementation to expected test-only implementation is useless.
- Don't assert what a data file contains, such as a config default or the order of its entries. Test a rule on data with a small fixture.
- Build the real dependency graph in tests and replace only the outer boundary (HTTP). Never copy production wiring into a harness.
- One behaviour per test, in the test file of the module that owns it.
- Don't add hooks to production code that only tests use.
- Give tests that start an external program an explicit timeout.
- After a change to co-op (`src/client/net`, hosting, joining), run `npm run test:docker`, but only in local development. Never run it in a cloud session or in CI: it is not worth their time.

## Removing code

- When a mechanism is replaced, delete the old API and every call to it in the same change. No empty functions kept so that callers compile.
- Delete migrations and compatibility fallbacks once the data is migrated; git keeps them.
- When an entity is deleted, delete every record keyed by it. Delete fields nothing reads and exports nothing calls.

## One source of truth

- Declare each list and constant once (steps, views, file names, eye height) in a module both the server and the page can import, so without Node imports. Derive everything else from it.
- Every word the player can read lives in `src/shared/texts.js`. Code refers to it by name and never holds the words itself.
- Use one identifier per concept in code, on disk and in the API. Only display labels differ.
- Keep one implementation per idea: one store for versions, one function that decides what is out of date, one set of rules for what the game shows.
- Put rules the game and the tools share in `src/shared`, behind an interface each side implements.
- Extract a helper at the second copy. Search for an existing helper before writing a new one.

## Structure

- Keep doing the work (files, buffers), keeping its results, and handling requests in separate functions and modules.
- Keep generic infrastructure (job queue, HTTP helpers, page components) free of domain knowledge; the caller owns the domain.
- Inject boundaries (the API client), not one callback per operation.
- Make a property of one data entry a field of that entry, not a name check in code.

## Data and state

- No module-level mutable state that redirects reads or writes; pass the target explicitly.
- Store each fact once. Don't store what the path already says.
- Pass reasons and states as codes; words are for display only. Never branch on display text.
- Record facts about an immutable file when it is written instead of recomputing them on every request.
- Make a result derived from another with the parameters recorded with its source.
- Before writing code that preserves a file's formatting, check whether the format is canonical (`JSON.stringify` output).
- In a process that deletes files it has read, turn sharp's file cache off (`sharp.cache({ files: 0 })`): Windows refuses to delete an open file.

## Game rules

- Check every effect and property of an item, a material, a creature or a person against the real world before adding or changing it: what it is made of, how strong it is, what it could do to a body. A campfire warms and cooks but closes no wounds; bare hands fell no trees; skeletons, not rats, leave bones. Depart from this only for magic or for a reason written in [design.md](design.md).

- Before adding or changing a quest, a line of speech, a trade or a sign, read "Quests and people" in [design.md](design.md) and follow it.
- Offer no action that can never succeed: a thing that the hero can't affect with the present weapon and strength doesn't react to a blow.

## Naming and comments

- When a name gains a second meaning, rename one of the two at once.
- Keep comments true to the code, and change them in the same edit. Replace a comment rather than stacking another above it.
- If possible, avoid comments in favour of self-documented code (proper, intention showing variable and function names). The code should be obvious enough, so comments won't be needed. But if that's not possible in a particular place, and you feel like a comment will simplify reading, it's totally fine to add it.

## UI

- For buttons, prefer icons over text labels if there exists a matching and precise option. It's ok to move the label to tooltip.
- Avoid disclaimers and help sections as summary/description labels in UI. Keep UI clean.
- Depict things as images, not as labels. A spell, a state, an item or an event is shown by what it looks like, not by a word for it. Characters may be used as shapes and texture, but not to spell out what the player should see.
- Preferring pictures to words is about the interface and effects, not about what people in the world say. They speak in words, as described in [design.md](design.md).
- Be concise: use the shortest usual name for a thing or an action, such as "Auto-attack" or "Tame a pet", not a description of it.
- Keep a tooltip to one short sentence. A list of keys or steps belongs in a tooltip, not in a panel.

## Dependencies and assets

Adding a library, font, tool or skill does not need the user's approval. It does need a deliberate decision and the checks below, because malware spreads through dependency chains.

- First ask whether it is needed at all. A small piece of own code is better than a dependency for a small job.
- Before adding, do a sanity check: is it open source, maintained, and from its official source? Popularity alone is not proof, since it can be forged. Check the exact name for typosquatting.
- Before running or shipping it, do a security check of the package and its transitive dependencies: install scripts, unexpected network requests, telemetry, obfuscated code, access to files or passwords, crypto mining, prompt injection.
- Install with `--ignore-scripts` until the install scripts have been read. Pin the exact version and commit the lockfile.
- Say in the commit message where it came from and what was checked.
- If a check fails or leaves doubt, do not add it; tell the user.
