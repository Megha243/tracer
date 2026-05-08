# Code Review

How to review someone else's code, and how to receive reviews on your own.

## Core Principles

1. **Review the code, not the person.** "This function is confusing" not "you wrote confusing code".
2. **Assume good intent.** Your teammate tried their best with the info they had.
3. **Be specific.** "Extract this into a helper" beats "clean this up".
4. **Be timely.** Reviews blocked for days kill momentum.
5. **Teach, don't gatekeep.** Reviews are learning opportunities, not gatekeeping rituals.

---

## As a Reviewer

### Turnaround

- **First review within 4 hours** of being requested (during work hours)
- **Re-review within 2 hours** after changes are pushed
- **If you can't review within 4 hours**, comment or reassign

### Your Job as a Reviewer

You are checking:

1. **Correctness** — does it do what it claims?
2. **Tests** — are the right things tested?
3. **Security** — any injection, auth bypass, secret leaks?
4. **Readability** — will someone understand this in 6 months?
5. **Design** — does it fit the architecture? Right layer?
6. **Edge cases** — empty inputs, errors, concurrent access?

You are NOT checking:

1. **Style/formatting** — the linter does that
2. **Personal preferences** — unless our standards say otherwise

### Before Leaving Comments

- **Read the full PR first.** Don't comment line-by-line on your first pass.
- **Understand the goal.** Read the ticket and PR description.
- **Run the code locally** for non-trivial changes.

---

## Comment Types

Prefix each comment with a tag so the author knows its weight:

| Prefix | Meaning | Author must address? |
|--------|---------|---------------------|
| `blocker:` | Must fix before merge | Yes |
| `issue:` | Bug or serious concern | Yes |
| `question:` | Clarification needed | Yes (at least reply) |
| `suggestion:` | Consider this alternative | Maybe (discuss) |
| `nit:` | Minor preference, not blocking | No (author's call) |
| `praise:` | Good stuff worth calling out | No |
| `note:` | Context, not a change request | No |

### Examples

```
blocker: this opens a SQL injection — use parameterized query
```

```
issue: if the user has no projects this throws a KeyError
```

```
question: why switch from `select_related` to `prefetch_related` here?
```

```
suggestion: could extract the validation into a helper; up to you
```

```
nit: inconsistent spacing, but whatever
```

```
praise: clean use of the service layer here — thanks for not short-circuiting
```

### Be Specific

```
BAD:  "This is confusing"
GOOD: "This function does 3 different things (fetch, validate, save).
       Consider splitting into _fetch_user, _validate_permissions, _save_profile."
```

```
BAD:  "Bad naming"
GOOD: "The variable `data` doesn't tell me what it contains. How about `user_profile`?"
```

### Suggest Code, Don't Just Criticize

Use GitHub's suggestion feature for small fixes:

````markdown
```suggestion
if not user:
    raise NotFound("User not found")
```
````

The author can apply with one click.

---

## What to Look For

### Backend (Python/FastAPI)

- [x] Business logic is in services, not route handlers — **mostly fixed, see open issues**
- [x] DB queries are in repositories, not services — **mostly fixed, see open issues**
- [ ] Proper type hints everywhere — **not fixed, see open issues**
- [x] Async used correctly (no sync DB calls in async context)
- [x] Permissions checked (who can do what?)
- [x] Validation on inputs (Pydantic schemas)
- [x] Errors raised as domain exceptions, not raw `HTTPException` — **mostly fixed, see open issues**
- [x] N+1 queries avoided (`selectinload` / `joinedload` where needed) — **mostly fixed, see open issues**
- [x] Tests cover happy path + edge cases + permission failures

### Frontend (React/TS)

- [x] No `any` types without justification
- [x] Loading, error, empty states handled
- [ ] Form validation uses Zod schemas — **not fixed, see open issues**
- [x] API calls go through the `api/` layer, not inline fetches
- [x] No useEffect misuse (e.g., fetching data) — **mostly fixed, see open issues**
- [x] Accessibility: alt text, aria labels, keyboard nav
- [ ] Responsive (works on mobile) — **not fixed, see open issues**
- [x] No memory leaks (cleanup in useEffect)

### Universal

- [ ] PR size is reasonable
- [x] Tests are meaningful (not just coverage padding)
- [x] Naming is clear
- [x] No commented-out code
- [x] No console.log / print statements
- [x] Error messages help the user (not just the dev)
- [ ] Docs updated if behavior changed — **not fixed, see open issues**

---

## Open Issues (last audited 2026-05-04)

Issues found during the codebase audit that still need to be addressed. Grouped by severity.

### Not Fixed

These items are not addressed at all and need full implementation.

#### 1. Missing type hints (Backend)

All four route handlers in `app/api/v1/comments.py` (lines 27, 37, 55, 78) have no return type annotations. The `_apply_filters` method in `app/repositories/issue.py:39` has an untyped `stmt` parameter and no return type.

**Fix:** Add return type annotations to every function missing them.

#### 2. No Zod validation on forms (Frontend)

Zod is not installed. All form validation is done with imperative inline logic (manual `validate()` functions in `Login.tsx`, `Register.tsx`, `CreateIssue.tsx`, `EditIssue.tsx`, `ForgotPassword.tsx`, `ResetPassword.tsx`).

**Fix:** Install `zod`, define schemas for each form, and replace the manual `validate()` functions with Zod `.parse()` / `.safeParse()`.

#### 3. Responsive design is minimal (Frontend)

The entire app (`index.css`, 989 lines) has only 3 `@media` queries, all at a single 768px breakpoint. No responsive treatment for auth pages, profile, issue detail, create/edit forms, or the project board on tablets or small mobile screens.

**Fix:** Add breakpoints for tablet (1024px) and small mobile (480px). Ensure forms, the project board, and detail views adapt to narrow viewports.

#### 4. Documentation is stale (Universal)

- `docs/HLD.md` and `docs/LLD.md` are empty (0 lines each).
- No root `README.md` exists.
- The API surface in `CLAUDE.md` does not include projects, invitations, email verification, password reset, or user listing endpoints that are already implemented.

**Fix:** Populate HLD/LLD with current architecture, write a project README with setup/env/deploy/demo instructions, and update CLAUDE.md's API surface to match reality.

### Mostly Fixed

These items are largely addressed but have specific remaining violations.

#### 5. Business logic leaking into route handlers (Backend)

- `app/api/v1/comments.py:56-57, 79-80` — `update_comment` and `delete_comment` handlers call `IssueRepository(db).get_by_id()` directly to get `project_owner_id`. This ownership-check logic belongs in the service.
- `app/api/v1/users.py:57` — `list_users` calls `UserRepository(db).list_all()` directly, bypassing the service layer. There is no `UserService` for this operation.

**Fix:** Move the project-owner lookup into `CommentService`. Create a `UserService.list_all()` and call it from the handler.

#### 6. Direct DB call in service layer (Backend)

- `app/services/projects.py:192-195` — `ProjectService._to_read()` calls `await self.db.refresh(project, ...)` directly on the SQLAlchemy session instead of going through the repository.

**Fix:** Add a `refresh` or `load_relations` method to `ProjectRepository` and call that instead.

#### 7. Raw HTTPException in non-service code (Backend)

- `app/api/v1/auth.py:161-163` — The `refresh` handler raises `HTTPException` directly for the missing-token case instead of using `AuthenticationError`.
- `app/core/deps.py:31-35, 46, 49, 54, 63` — `get_current_user` and `require_role` raise `HTTPException` directly.

**Fix:** Replace with the domain exceptions from `app/core/exceptions.py` (`AuthenticationError`, `ForbiddenError`) for consistency.

#### 8. N+1 query in project members (Backend)

- `app/services/projects.py:122` — `list_members` loops through members and calls `await self.users.get_by_id(m.user_id)` for each one. With N members this fires N separate queries.
- `app/repositories/invitation.py:24-26` — `get_by_token` and `get_by_id` do not eagerly load `inviter` or `project` relationships, causing `InvitationService._to_read` to produce `None` values.

**Fix:** Use a single query with `selectinload(ProjectMember.user)` in the repository. Add `joinedload` for invitation relationships.

#### 9. useEffect data fetching (Frontend)

Three components fetch data directly in `useEffect` instead of using React Query mutations:
- `src/pages/AcceptInvitation.tsx:15-33`
- `src/pages/VerifyEmail.tsx:25-44`
- `src/components/ProjectMembers.tsx:45-47`

**Fix:** Convert these to `useMutation` hooks from React Query for consistency and proper loading/error state management.

---

## Approving

Approve when:
- All blockers resolved
- You'd be OK being paged at 3am if this breaks
- You understand what the code does

### Approval vs Comment vs Request Changes

| Action | When |
|--------|------|
| **Approve** | Good to merge (maybe with optional nits) |
| **Comment** | Feedback, but not strongly for/against merge |
| **Request Changes** | Has blockers/issues that must be addressed |

Don't use "Request Changes" for nits or suggestions — that's passive-aggressive. Use comments.

---

## As the Author

### Receiving Feedback

- **Don't take it personally.** Code critique ≠ personal critique.
- **Read everything before responding.** Don't debate comment-by-comment.
- **Thank reviewers for blockers.** They just saved you from a production bug.
- **Disagree respectfully** with evidence, not ego:
  > "I considered that but went with this approach because X. Happy to change if you think Y outweighs it."

### Responding to Comments

| Situation | Response |
|-----------|----------|
| You agree and fixed it | Push commit, comment "Done" |
| You agree but won't fix this PR | "Good point — filed TRACER-99 to handle it separately" |
| You disagree | Explain why, link docs/data if possible |
| You don't understand | Ask for clarification — don't guess |

**Resolve conversations** only when addressed. Leave open if you want the reviewer to confirm.

### Pushing Changes

- **Push new commits**, don't force-push after review started
- Once reviewer re-approves, you can squash at merge time
- If you MUST force-push (e.g., after rebasing on main), leave a comment: "Rebased on latest staging, diff unchanged"

---

## Review Dynamics

### When Reviews Stall

- Comment ping after 24 hours: "Any further changes needed?"
- If blocked >48 hours, escalate in team channel
- Reviewer vacationing? Reassign.

### When There's Disagreement

1. Discuss in the PR comments
2. If unresolved after a few exchanges, jump to a 10-min voice/video chat
3. If still unresolved, bring to the team (standup or sync)
4. **Lead dev has final call** if consensus can't be reached
5. Document the decision in the PR so future readers understand

### Never

- **Never merge your own PR** without approval
- **Never bypass review** for "urgent" work (except declared hotfixes)
- **Never approve without reading**
- **Never rubber-stamp** a teammate's PR to get it merged faster

---

## Pair Reviewing

For complex PRs, schedule a 15-min screen share instead of async review. Faster for:
- Large refactors
- Unfamiliar areas
- Junior devs learning the codebase
- Contentious design decisions

Document the outcome in the PR so there's a trail.

---

## Good Review Examples

### A thorough review

```
Overall looks good, just a few things:

blocker: `create_issue` doesn't check project membership before creating.
This lets anyone add issues to any project. Add the `assert_project_member`
call before the repo call.

issue: you're fetching the assignee user twice — once to validate,
once when returning the issue. Load it once.

suggestion: the filter parsing logic in the route could be extracted
into a Pydantic `IssueFilterParams` schema for cleaner validation.

nit: `lst` → `issues` would be clearer.

praise: love the test coverage here, especially the edge case where
an assignee leaves the project mid-issue-creation.
```

### A responsive author

```
> blocker: project membership check missing

Fixed in 9a8b7c6. Also added a test for it.

> issue: fetching assignee twice

Good catch. Now using `selectinload(Issue.assignee)` — single query.

> suggestion: extract filter params

I'll do this in a follow-up PR (TRACER-55) since it touches 3 endpoints.

> nit: lst → issues

Done.

Ready for re-review.
```

---

## Summary

| Do | Don't |
|----|-------|
| Review within 4 hours | Sit on PRs for days |
| Tag comments (blocker/nit/etc.) | Leave vague criticism |
| Suggest code, not just problems | Demand changes without explanation |
| Approve when good | Withhold approval for nits |
| Respond to all comments | Silently force-push and disappear |
| Thank blockers | Take feedback personally |
