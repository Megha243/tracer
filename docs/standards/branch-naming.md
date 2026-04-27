# Branch Naming

Consistent branch names make the repo navigable and work-in-progress obvious.

## Format

```
<type>/<TICKET-ID>-<short-description>
```

### Examples

```
feat/AUTH-1-register-endpoint
feat/ISSUE-5-edit-form
fix/TRACER-42-null-assignee-crash
chore/TRACER-99-update-deps
docs/TRACER-15-deploy-guide
refactor/TRACER-30-extract-permissions
test/TRACER-44-comment-pagination
hotfix/TRACER-88-login-500
```

---

## Types

| Prefix | Purpose |
|--------|---------|
| `feat/` | New feature |
| `fix/` | Bug fix |
| `refactor/` | Code restructuring, no behavior change |
| `test/` | Adding or improving tests |
| `docs/` | Documentation only |
| `chore/` | Maintenance, deps, configs |
| `ci/` | CI/CD changes |
| `infra/` | Deployment, Docker, AWS |
| `hotfix/` | Urgent production fix (branches from `main`) |
| `spike/` | Experimental, not meant to merge |

Match the prefix to the primary commit type in the branch. If you're mixing, pick the dominant one.

---

## Rules

### 1. Always include the ticket ID

Every branch ties back to a story or task. If no ticket exists, create one first (even a 1-line one).

```
Good:  feat/ISSUE-5-edit-form
Bad:   feat/edit-form
```

### 2. Keep the description short (3-5 words max)

```
Good:  feat/AUTH-2-jwt-refresh
Bad:   feat/AUTH-2-add-jwt-refresh-endpoint-with-rotation-and-blacklist
```

### 3. Use lowercase and hyphens

```
Good:  feat/ISSUE-3-list-view
Bad:   feat/ISSUE-3-ListView
Bad:   feat/ISSUE-3_list_view
Bad:   feat/ISSUE-3/list-view
```

### 4. Use slashes only as the type separator

```
Good:  feat/ISSUE-5-edit-form
Bad:   feat/issues/edit/form
```

One slash after the type prefix. That's it.

### 5. No personal names

```
Bad:  alice/feat/issue-list
Bad:  feat/alice-issue-list
```

The author is recorded in git. Branches are about the work, not the person.

### 6. Branch from the right base

| Type | Branch from |
|------|-------------|
| `feat/`, `fix/`, `refactor/`, `test/`, `docs/`, `chore/` | `staging` |
| `hotfix/` | `main` |
| `spike/` | `staging` (but won't merge) |

---

## Bad Branch Names to Avoid

| Bad | Why | Fix |
|-----|-----|-----|
| `my-branch` | No context | `feat/AUTH-1-login` |
| `fix` | Fix what? | `fix/TRACER-42-null-crash` |
| `alice-work` | Personal | `feat/ISSUE-5-edit-form` |
| `test-123` | Ambiguous | `test/TRACER-44-comments` |
| `update` | Too vague | `chore/TRACER-99-bump-fastapi` |
| `new-feature` | Same | Ticket + description |
| `backup` | Don't use git branches as backups | — |

---

## Long-Lived Branches (exceptions)

Only these branches live beyond a few days:

- `main`
- `staging`
- `release/*` (if we ever do release branches)

Everything else: **merge within 1-3 days, then delete**.

---

## Cleaning Up

### After your PR is merged

GitHub has "auto-delete branch on merge" enabled. Locally:

```bash
git checkout staging
git pull
git branch -d feat/ISSUE-5-edit-form
```

### Prune remote-tracking branches periodically

```bash
git fetch --prune
```

Or globally:

```bash
git config --global fetch.prune true
```

### List stale branches

```bash
# Branches merged into staging (safe to delete)
git branch --merged staging

# All local branches with last commit date
git for-each-ref --sort=-committerdate refs/heads/ --format='%(committerdate:short) %(refname:short)'
```

---

## Quick Reference

```
feat/TICKET-##-short-desc     # new feature
fix/TICKET-##-short-desc      # bug fix
refactor/TICKET-##-short-desc # restructure
test/TICKET-##-short-desc     # tests
docs/TICKET-##-short-desc     # docs
chore/TICKET-##-short-desc    # maintenance
ci/TICKET-##-short-desc       # CI/CD
infra/TICKET-##-short-desc    # deployment
hotfix/TICKET-##-short-desc   # urgent prod fix (from main)
```
