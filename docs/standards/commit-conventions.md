# Commit Message Conventions

We follow [Conventional Commits](https://www.conventionalcommits.org/) v1.0.0.

## Format

```
<type>(<scope>): <short summary>

<body — optional, wrap at 72 chars>

<footer — optional, issue refs and breaking changes>
```

### Example

```
feat(issues): add status filter to list endpoint

Implements filtering by `status` query param on GET /api/issues.
Returns 400 if status value is not in the allowed enum.

Closes TRACER-23
```

---

## Types

Use exactly one of these:

| Type | When | Example |
|------|------|---------|
| `feat` | A new feature for the user | `feat(auth): add password reset flow` |
| `fix` | A bug fix | `fix(issues): prevent null assignee crash` |
| `docs` | Documentation only | `docs(readme): add deploy instructions` |
| `style` | Formatting, whitespace, no logic change | `style: apply ruff format` |
| `refactor` | Code change that neither fixes a bug nor adds a feature | `refactor(services): extract permission check` |
| `perf` | Performance improvement | `perf(issues): add index on status column` |
| `test` | Adding or updating tests | `test(comments): cover empty body validation` |
| `build` | Build system, deps, Docker | `build: upgrade fastapi to 0.115` |
| `ci` | CI config, GitHub Actions | `ci: cache pip deps between runs` |
| `chore` | Misc tasks that don't modify src/test | `chore: update .gitignore` |
| `revert` | Reverts a previous commit | `revert: feat(auth): add OAuth` |

---

## Scope

A noun describing the area of the codebase. Lowercase, single word when possible.

**Common scopes for Tracer:**

| Scope | Area |
|-------|------|
| `auth` | Authentication, JWT, login/register |
| `users` | User model, profile |
| `projects` | Project CRUD, members |
| `issues` | Issues, tags |
| `comments` | Comments |
| `api` | General API layer (router, deps, exceptions) |
| `db` | Database, migrations, models |
| `ui` | General frontend |
| `infra` | Docker, deployment, AWS |
| `ci` | GitHub Actions |
| `deps` | Dependencies |

Scope is **optional but encouraged**. Use when it clarifies. Omit for changes that cross multiple areas.

```
feat(issues): add priority filter     ← scope helps
chore: update .gitignore              ← no scope needed
```

---

## Summary (the first line)

### Rules

- **Max 72 characters** (the GitHub truncation point is 72)
- **Lowercase** (except proper nouns/acronyms)
- **Imperative mood** — "add", not "added" or "adds"
- **No period at the end**
- **Describe what the commit does**, not what you did

### Imperative mood test

A good summary completes the sentence: *"If applied, this commit will ___"*.

- "add password reset flow"
- NOT "added password reset flow"
- NOT "adding password reset flow"

### Good vs Bad

| Good | Bad | Why |
|------|-----|-----|
| `feat(auth): add JWT refresh endpoint` | `added refresh` | Vague, past tense, no type |
| `fix(issues): prevent crash on null assignee` | `bug fix` | What bug? In what area? |
| `refactor(services): extract permission check` | `cleanup` | Cleanup of what? |
| `test(comments): cover pagination` | `more tests` | Tests for what? |

---

## Body (optional but recommended for non-trivial changes)

### When to include

- The change is non-obvious from the summary
- There's important context (why was this needed?)
- There are gotchas or follow-ups
- You made tradeoffs worth explaining

### Format

- Separated from summary by one blank line
- Wrap at 72 characters
- Use bullet points for multiple changes
- Explain *why*, not *what* (the diff shows what)

```
feat(issues): add display_key auto-generation

Previously issues were only identified by numeric ID, which was
confusing across projects. Now each issue gets a display key like
"TRACER-42" on creation, based on the project's key.

- Auto-incremented per project, never reused
- Key generation happens in service layer, not DB trigger, so it's
  easier to test and migrate
- Stored denormalized for fast lookup
```

---

## Footer (optional)

### Referencing issues

- `Closes TRACER-23` — closes the ticket when merged to main
- `Refs TRACER-23` — references without closing
- `Part of TRACER-23` — multi-PR work

### Breaking changes

Use `BREAKING CHANGE:` (uppercase) in footer:

```
refactor(api): rename /api/v1/issues to /api/v2/issues

BREAKING CHANGE: clients using /api/v1/issues must migrate to v2.
The response shape no longer includes `created_by` as a nested
object; it's now just an ID. Fetch user details separately.
```

### Co-authors

```
feat(infra): configure CloudFront for SPA

Co-authored-by: Alice <alice@example.com>
```

---

## Squash Commits (on PR merge)

When you merge a PR with "Squash and merge", GitHub combines all your feature-branch commits into one. **Rewrite that commit message** to be clean:

- Set the title to follow the convention
- Clear out GitHub's auto-generated bullet list
- Write a proper summary + body

---

## What NOT to Do

### Bad commit messages to avoid

```
fix stuff
wip
oops
asdf
.
update
final
```

These will get rejected in code review. Rebase and fix:

```bash
git rebase -i HEAD~3    # interactive rebase last 3 commits
# change "pick" to "reword" for the ones to fix
```

### Don't commit mixed concerns

```
feat(issues): add filtering + fix login bug + update deps
```

Split into three commits/PRs.

### Don't commit commented-out code

```python
# def old_function():
#     pass  # keeping this just in case
```

Git already remembers. Delete it.

---

## Cheat Sheet

```
feat(scope): add something new
fix(scope): fix a bug
docs(scope): update docs
test(scope): add or update tests
refactor(scope): restructure without behavior change
perf(scope): improve performance
style(scope): format / whitespace
build(scope): build system / deps
ci(scope): CI config
chore: miscellaneous
```

---

## Pre-commit Hook Enforcement

We use [commitlint](https://commitlint.js.org/) via a commit-msg hook. Commits that don't follow the format will be rejected locally.

If you hit a rejection:

```bash
# Fix the last commit message
git commit --amend

# Fix a commit deeper in history
git rebase -i HEAD~N
```
