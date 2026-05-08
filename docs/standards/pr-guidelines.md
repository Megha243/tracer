# Pull Request Guidelines

A good PR is easy to review, easy to understand, and easy to merge.

## Before Opening a PR

Run this checklist:

- [ ] Branch is rebased on latest `staging`
- [ ] All tests pass locally (`make test`)
- [ ] Linter passes (`make lint`)
- [ ] Type checker passes (`make typecheck`)
- [ ] No commented-out code or debug statements (`console.log`, `print`, `debugger`)
- [ ] No TODO/FIXME without ticket reference
- [ ] No secrets committed (check `.env.example` only)
- [ ] New code has tests
- [ ] Docs updated if behavior/API changed
- [ ] Self-reviewed your own diff (seriously, do this)

---

## PR Size

**Target: under 400 lines changed.** Smaller PRs:
- Get reviewed faster
- Have fewer bugs found in production
- Are easier to revert
- Get merged within a day

If your PR is >600 lines, split it. Options:
- Split by layer (model PR → service PR → API PR → UI PR)
- Split by resource (project CRUD → issue CRUD → comments)
- Open as a "stacked PR" series

**PRs over 1000 lines will be asked to be split** unless there's a compelling reason (e.g., auto-generated code, straightforward refactor).

---

## PR Title

Same format as commit messages:

```
<type>(<scope>): <short summary>
```

### Examples

```
feat(issues): add status and priority filters
fix(auth): handle expired refresh tokens gracefully
refactor(services): extract shared permission logic
```

The PR title becomes the squash-merge commit message. Make it good.

---

## PR Description Template

Save this in `.github/pull_request_template.md`:

```markdown
## What

<!-- One or two sentences on what this PR does -->

## Why

<!-- Context: why is this change needed? Link the ticket -->

Closes TRACER-XX

## How

<!-- Brief summary of the approach. Skip if obvious from diff -->

## Screenshots / Demo

<!-- For UI changes: before/after screenshots or short video -->

## Testing

<!-- How did you verify this works? What did you test manually? -->

- [ ] Unit tests added/updated
- [ ] Integration tests added/updated
- [ ] Tested locally with real data
- [ ] E2E tested (if applicable)

## Checklist

- [ ] Rebased on latest `staging`
- [ ] CI passes
- [ ] No new warnings in console/logs
- [ ] Docs updated (if needed)
- [ ] Breaking changes noted (if any)

## Notes for Reviewer

<!-- Call out tricky bits, design decisions, things to look at closely -->
```

---

## Writing a Good Description

### What to include

1. **The problem** — what was broken or missing?
2. **The solution** — what did you do?
3. **Why this approach** — if there were alternatives, say why you picked this one
4. **What reviewers should look at** — point to the risky/tricky parts
5. **How you tested** — manual steps, new tests, edge cases

### What NOT to include

- **Repeating the code** — reviewers can read the diff
- **Ticket description copy-paste** — link the ticket instead
- **Vague praise** — "this should be cleaner now" tells us nothing
- **Excuses** — "I know this is ugly but..."

---

## Screenshots for UI Changes

For any PR touching the UI:

1. **Before** and **after** screenshots
2. **Both light and dark mode** if applicable
3. **Mobile and desktop** if responsive changes
4. **Short video/GIF** for interactive changes (use [Kap](https://getkap.co) or Loom)

Drag images directly into the GitHub PR description — they'll upload automatically.

---

## Draft PRs

Open a **Draft PR** when:
- You want early feedback on direction
- You want CI to run but aren't done yet
- You're blocking a teammate and they need to see your WIP

Draft PRs don't notify reviewers. Convert to "Ready for review" when done.

```bash
# Via CLI
gh pr create --draft
gh pr ready   # mark as ready when done
```

---

## Labels

Apply relevant labels:

| Label | When |
|-------|------|
| `type:feat` | New feature |
| `type:fix` | Bug fix |
| `type:refactor` | Refactor |
| `type:docs` | Docs-only |
| `area:backend` | Backend changes |
| `area:frontend` | Frontend changes |
| `area:infra` | Infra/deploy changes |
| `size:small` | < 100 lines |
| `size:medium` | 100-400 lines |
| `size:large` | > 400 lines (consider splitting) |
| `priority:high` | Blocking others |
| `needs-review` | Ready for first review |
| `needs-changes` | Reviewer requested changes |
| `ready-to-merge` | Approved, CI green |

---

## Requesting Reviews

- **Always request at least 1 reviewer** (required by branch protection)
- **Pick someone familiar** with the area you changed
- **Don't review your own code** — it defeats the purpose
- **For infra/security PRs** — always include the DevOps lead
- **For tricky logic** — consider 2 reviewers

### Rotation

Try to spread reviews across the team. Don't make one person review everything.

---

## While Your PR is Open

- **Respond to comments within 4 hours** during work hours
- **Push fixes as new commits** (don't force-push after review started — it makes re-reviewing hard)
- **Resolve conversations** only when you've addressed them (reviewer can reopen if not satisfied)
- **Re-request review** after making requested changes
- **If CI fails, fix it immediately.** Don't leave broken PRs overnight.

---

## When to Merge

All must be true:
- [ ] At least 1 approval
- [ ] All CI checks green
- [ ] All conversations resolved
- [ ] Branch up to date with base
- [ ] No merge conflicts

Use **"Squash and merge"** for feature branches into `staging`.
Use **"Create a merge commit"** for `staging` → `main` at sprint end.

---

## After Merge

- [ ] Delete your branch (usually automatic)
- [ ] Close the linked ticket (or move it to "Done")
- [ ] Announce in team channel if it affects others ("deployed new login flow to staging")
- [ ] Monitor for issues if it went to staging/prod

---

## Examples

### Good PR

**Title:** `feat(issues): add status and priority filters`

**Description:**
```markdown
## What
Adds `status` and `priority` query params to GET /api/issues, and the corresponding filter dropdowns on the issue list page.

## Why
Story TRACER-12 — users currently have to scroll the full list.

Closes TRACER-12

## How
- Backend: used `fastapi-filter` to keep the filter logic declarative
- Frontend: new `IssueFilters` component, syncs with URL query params so filters survive refresh

## Screenshots
[before] [after]

## Testing
- [x] Unit tests for filter logic (`test_issue_repo.py`)
- [x] Integration test for combined filters
- [x] Manually tested empty, single, and multi-filter cases

## Notes for Reviewer
The URL sync uses a custom `useQueryParams` hook — please sanity-check the back/forward nav behavior.
```

### Bad PR

**Title:** `filters`

**Description:**
```
added filters
```

Do not do this.

---

## Reverting a PR

If a merged PR broke something:

```bash
# GitHub UI: click "Revert" on the merged PR, it creates a revert PR
# Or locally:
git revert <commit-sha>
git push
# Open a PR titled: revert: feat(issues): add filters (#42)
```

Then fix forward in a new PR. Don't just revert silently — tell the team.

---

## Summary

| Do | Don't |
|----|-------|
| Keep PRs small (<400 lines) | Open a 2000-line PR on Friday afternoon |
| Write clear titles and descriptions | Title it "wip" or "changes" |
| Link the ticket | Force reviewers to find context |
| Add screenshots for UI | Make reviewers clone and run locally |
| Self-review before requesting | Push and run |
| Respond within hours | Ghost your reviewers for days |
| Push fixes as new commits | Force-push after review started |
