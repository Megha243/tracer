# Git Workflow

How we use git as a team. Follow this religiously to avoid merge hell.

## Branching Model: Trunk-Based with Short-Lived Branches

```
main (protected, always deployable)
  │
  ├── staging (auto-deployed to staging env)
  │
  ├── feat/AUTH-1-register-endpoint   ← short-lived, 1-3 days max
  ├── feat/ISSUE-3-list-issues-ui
  └── fix/ISSUE-42-null-assignee-crash
```

### Core Branches

| Branch | Purpose | Protected? | Deploys to |
|--------|---------|------------|-----------|
| `main` | Production-ready code | Yes | Production (manual approval) |
| `staging` | Integration branch for sprint | Yes | Staging env (auto) |
| `feat/*`, `fix/*`, etc. | Feature work | No | Nowhere (PR checks only) |

### Rules

1. **No direct commits to `main` or `staging`.** Ever. Not even by leads.
2. **Feature branches merge into `staging`** via PR.
3. **`staging` merges into `main`** via PR at end of sprint (with QA sign-off).
4. **Branches live 1-3 days max.** Long-lived branches cause painful merges.
5. **Delete branches after merge.** GitHub does this for you with "delete branch on merge".

---

## Daily Flow

```bash
# 1. Start your day — pull latest staging
git checkout staging
git pull

# 2. Create your feature branch
git checkout -b feat/ISSUE-5-edit-form

# 3. Work, commit often (small commits)
git add -p
git commit -m "feat(issues): add edit form validation"

# 4. Stay current with staging (once or twice a day)
git fetch origin
git rebase origin/staging

# 5. Push
git push -u origin feat/ISSUE-5-edit-form

# 6. Open PR into staging
gh pr create --base staging

# 7. After merge, clean up
git checkout staging
git pull
git branch -d feat/ISSUE-5-edit-form
```

---

## Rebase vs Merge

**Rule:** Rebase feature branches onto `staging`. Merge PRs into `staging` (squash).

| Situation | Command | Why |
|-----------|---------|-----|
| Update your feature branch with latest `staging` | `git rebase origin/staging` | Keeps history linear |
| Merge PR into `staging` | GitHub "Squash and merge" | One commit per feature |
| Merge `staging` into `main` at end of sprint | GitHub "Create a merge commit" | Preserves sprint boundary |

**Never:**
- Never rebase a branch someone else is working on
- Never rebase `staging` or `main`
- Never force-push shared branches

**Force-push is OK on YOUR feature branch only.** Use `--force-with-lease` (safer than `--force`):

```bash
git push --force-with-lease
```

---

## Handling Conflicts

When `git rebase origin/staging` shows conflicts:

```bash
# 1. Git pauses and shows conflicted files
git status

# 2. Open each file, find <<<<<<< markers, resolve them

# 3. Stage resolved files
git add path/to/file

# 4. Continue the rebase
git rebase --continue

# 5. If things get weird, abort and try again
git rebase --abort
```

**If stuck:** ask in #tracer-dev channel. Don't just `git reset --hard` and hope.

---

## Commit Discipline

### Good Commit Habits

- **Small, focused commits.** Each commit does one thing.
- **Commit often locally.** Squash at PR time.
- **Write meaningful messages** (see [commit-conventions.md](./commit-conventions.md)).
- **Never commit broken code** to a shared branch.
- **Commit tests with the feature**, not in a separate commit later.

### Example: Good Commit Sequence on a Feature Branch

```
feat(issues): add Issue model and migration
feat(issues): add IssueRepository with CRUD
feat(issues): add IssueService with validation
feat(issues): add POST /issues endpoint
test(issues): add integration tests for issue creation
```

After PR "Squash and merge", this becomes one commit on `staging`:
```
feat(issues): add issue creation end-to-end (#12)
```

---

## What NOT to Commit

Add to `.gitignore` and never commit:

- `.env` files (only `.env.example`)
- `node_modules/`, `.venv/`, `__pycache__/`
- `dist/`, `build/`, `.next/`
- IDE configs (`.idea/`, `.vscode/` — except shared settings)
- `*.log`, `*.tmp`
- Database dumps (`*.sql`, `*.db`)
- Credentials, API keys, certificates
- Personal notes, scratch files

### If you accidentally commit a secret

1. **Immediately rotate the secret** (it's already compromised once pushed)
2. Remove from git history with `git filter-repo` or BFG
3. Force-push (only if pre-shared; coordinate with team)
4. Notify the team

---

## Pulling Changes

### Always rebase on pull

Put this in your `~/.gitconfig`:

```ini
[pull]
    rebase = true
[rebase]
    autoStash = true
```

Now `git pull` rebases automatically. No more "Merge branch 'main' into 'main'" commits.

---

## Stashing

When you need to switch branches mid-work:

```bash
git stash push -m "WIP: issue form validation"
git checkout other-branch
# ... do stuff ...
git checkout feat/ISSUE-5-edit-form
git stash pop
```

List stashes: `git stash list`
Clear old stashes: `git stash drop stash@{N}`

---

## Tags and Releases

- **At end of Sprint 2:** tag `main` as `v1.0.0`
- **Format:** [Semantic versioning](https://semver.org): `MAJOR.MINOR.PATCH`
- **Bug fix release:** `v1.0.1`
- **Small feature:** `v1.1.0`
- **Breaking change:** `v2.0.0`

```bash
git tag -a v1.0.0 -m "Sprint 2 demo release"
git push origin v1.0.0
```

---

## Branch Protection Rules (GitHub)

Configured on both `main` and `staging`:

- Require PR before merging
- Require at least 1 approving review
- Require status checks to pass (CI: tests, lint, typecheck)
- Require branches to be up to date before merging
- Require linear history (on `staging`)
- Include administrators (yes, even the lead)
- Restrict force pushes
- Restrict deletions

---

## Who Owns What?

- **You own your branch.** Keep it tidy, rebased, passing CI.
- **Reviewer owns the merge.** If approved, they click merge.
- **Author cleans up.** Delete the branch after merge.
- **CI failures are author's problem.** Don't leave broken PRs open overnight.

---

## Emergency: Hotfix to Production

If main has a critical bug:

```bash
git checkout main
git pull
git checkout -b hotfix/TRACER-99-login-broken
# fix, test, commit
git push -u origin hotfix/TRACER-99-login-broken
# PR into main directly (bypass staging)
# also cherry-pick into staging to keep it in sync
```

Tag hotfixes as patch versions: `v1.0.1`.

---

## Cheat Sheet

| Situation | Command |
|-----------|---------|
| Start a new feature | `git checkout staging && git pull && git checkout -b feat/XXX` |
| Update feature branch | `git fetch && git rebase origin/staging` |
| Abort a bad rebase | `git rebase --abort` |
| Undo last commit (keep changes) | `git reset --soft HEAD~1` |
| Undo last commit (nuke changes) | `git reset --hard HEAD~1` ⚠️ |
| Amend last commit | `git commit --amend` |
| See what's changed | `git status`, `git diff`, `git diff --staged` |
| Show recent commits | `git log --oneline -20` |
| Delete local branch | `git branch -d feat/XXX` |
| Delete remote branch | `git push origin --delete feat/XXX` |
