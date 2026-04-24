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

- [ ] Business logic is in services, not route handlers
- [ ] DB queries are in repositories, not services
- [ ] Proper type hints everywhere
- [ ] Async used correctly (no sync DB calls in async context)
- [ ] Permissions checked (who can do what?)
- [ ] Validation on inputs (Pydantic schemas)
- [ ] Errors raised as domain exceptions, not raw `HTTPException`
- [ ] N+1 queries avoided (`selectinload` / `joinedload` where needed)
- [ ] Tests cover happy path + edge cases + permission failures

### Frontend (React/TS)

- [ ] No `any` types without justification
- [ ] Loading, error, empty states handled
- [ ] Form validation uses Zod schemas
- [ ] API calls go through the `api/` layer, not inline fetches
- [ ] No useEffect misuse (e.g., fetching data)
- [ ] Accessibility: alt text, aria labels, keyboard nav
- [ ] Responsive (works on mobile)
- [ ] No memory leaks (cleanup in useEffect)

### Universal

- [ ] PR size is reasonable
- [ ] Tests are meaningful (not just coverage padding)
- [ ] Naming is clear
- [ ] No commented-out code
- [ ] No console.log / print statements
- [ ] Error messages help the user (not just the dev)
- [ ] Docs updated if behavior changed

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
