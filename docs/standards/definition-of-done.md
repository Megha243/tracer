# Definition of Done

A story isn't "Done" when the code is written. It's done when it's **shipped, tested, documented, and verified.**

## Every Story Must Meet ALL of These

### Code

- [ ] Code is written and follows [coding-standards.md](./coding-standards.md)
- [ ] Follows [naming-conventions.md](./naming-conventions.md)
- [ ] All new code is type-annotated (Python type hints, TS strict)
- [ ] No commented-out code
- [ ] No `TODO`/`FIXME` without a linked ticket
- [ ] No debug statements (`print`, `console.log`, `debugger`)
- [ ] No hardcoded secrets or env-specific values

### Testing

- [ ] Unit tests written for new logic
- [ ] Integration tests written for new endpoints
- [ ] All tests pass locally
- [ ] All tests pass in CI
- [ ] Coverage didn't drop
- [ ] Manual test done on local environment

### Quality Gates

- [ ] Linter passes (ruff / eslint)
- [ ] Type checker passes (mypy / tsc)
- [ ] Pre-commit hooks pass
- [ ] No new security warnings from tools

### Documentation

- [ ] API changes reflected in OpenAPI (auto via Pydantic)
- [ ] README updated if setup/deploy changed
- [ ] New env vars added to `.env.example`
- [ ] Complex logic has docstrings or comments explaining *why*

### Code Review

- [ ] PR opened with clear title and description
- [ ] At least 1 reviewer approved
- [ ] All review comments resolved
- [ ] CI green
- [ ] Branch rebased on latest `staging`

### Acceptance Criteria

- [ ] Every item in the story's acceptance criteria is verifiably met
- [ ] Edge cases from AC are tested
- [ ] Reviewer/PM confirmed AC satisfied (if applicable)

### Deployment

- [ ] Merged to `staging`
- [ ] Staging deploy succeeded
- [ ] Feature verified on staging environment
- [ ] No regressions introduced

### Housekeeping

- [ ] Ticket moved to "Done" on the board
- [ ] Branch deleted
- [ ] Team notified if the change affects others (in #tracer-dev)

---

## Additional Criteria by Story Type

### For UI Stories

- [ ] Loading state handled
- [ ] Error state handled
- [ ] Empty state handled
- [ ] Form validation works (inline errors, not just alerts)
- [ ] Responsive on mobile (375px width minimum)
- [ ] Accessible (keyboard nav, alt text, ARIA where needed)
- [ ] Matches design (if designs exist)
- [ ] Screenshots in PR

### For API Stories

- [ ] Request schema validated (Pydantic)
- [ ] Response schema defined (`response_model`)
- [ ] Error responses documented (`responses={403: ...}`)
- [ ] Permissions enforced
- [ ] Authentication required (unless explicitly public)
- [ ] Visible in `/docs` Swagger UI
- [ ] Follows [api-standards.md](./api-standards.md)

### For Database Stories

- [ ] Migration generated (`alembic revision --autogenerate`)
- [ ] Migration reviewed — no unintended column drops
- [ ] Migration tested: `upgrade` then `downgrade` works
- [ ] Indexes added for new filter/sort columns
- [ ] Backfill script if needed for existing data

### For Infra / Deploy Stories

- [ ] Works on staging
- [ ] Rollback plan documented
- [ ] Secrets stored in GitHub Actions / AWS, never in code
- [ ] Monitoring/logging in place
- [ ] Cost implications noted (is this expensive?)

### For Security Stories

See [security-checklist.md](./security-checklist.md).

---

## Definition of "Ready for Demo"

Before Sprint Review:

- [ ] Feature works end-to-end on staging
- [ ] Demo script written (2-3 bullet points)
- [ ] Demo data seeded if needed
- [ ] Browser tab / environment ready to go
- [ ] No open blocker bugs for the demo path

---

## What "Done" Is NOT

- "It works on my machine"
- "Tests pass locally" (without CI)
- "Will add tests later"
- "Will document it after the sprint"
- "Works mostly, edge case is a follow-up"
- "Merged but not verified on staging"

If any of these apply, the story is still "In Progress" or "In Review" — not Done.

---

## Follow-up Work

If you discover work that SHOULD be in scope but isn't:

1. **Don't silently add it.** Tell the team.
2. **Create a new ticket** and link it as "Blocks" or "Follow-up"
3. **Prioritize in next planning**

This protects the sprint commitment.

---

## Incomplete Stories at Sprint End

If a story isn't done by end of sprint:

1. **Don't mark it Done.** Be honest.
2. **Move to next sprint** or split into what's done + remaining
3. **Discuss in retro** — was it estimated wrong? Blocked?

Pattern of stories carrying over = something is wrong with how we estimate or break down work.

---

## Accountability

- **Author** owns the story until Done
- **Reviewer** confirms Done criteria are met at review time
- **Scrum Master** reviews the board daily — flags stale "In Progress"

---

## Quick Check

Before clicking "Done", ask yourself:

1. Would I be comfortable if the CTO audited this PR?
2. Would a new team member understand this code in 6 months?
3. If this breaks in production at 2am, will there be enough info to debug it?
4. Have I told the team what I changed?

If any answer is "no" — it's not done yet.
