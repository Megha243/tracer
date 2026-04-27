# Agile Workflow

How we operate as a team day-to-day.

## Team Structure

4 developers, 2-week project, 2 one-week sprints.

| Role | Who | Responsibilities |
|------|-----|-----------------|
| **Scrum Master / Lead** | (assign one) | Runs ceremonies, unblocks, tracks progress |
| **Backend Lead** | Dev A | Owns architectural decisions on backend |
| **Frontend Lead** | Dev C | Owns UI/UX consistency |
| **DevOps Lead** | Dev D | Owns CI/CD and AWS |

Roles are flexible — everyone pitches in where needed.

---

## Sprint Cadence

Each sprint = 5 working days.

```
Day 1 (Mon):  Sprint Planning (1 hr)
Day 1-5:      Daily Standup (15 min, same time each day)
Day 5 (Fri):  Sprint Review + Demo (45 min)
              Retrospective (30 min)
              Sprint Planning for next sprint (30 min)
```

---

## Ceremonies

### 1. Sprint Planning (Day 1, 1 hour)

**Purpose:** Decide what we commit to this sprint.

**Agenda:**
1. Review the sprint goal (5 min)
2. Walk through the backlog, confirm story priorities (15 min)
3. Assign stories to developers (20 min)
4. Confirm capacity — anyone on leave? appointments? (5 min)
5. Identify risks and dependencies (10 min)
6. Commit to the sprint (5 min)

**Output:** Sprint backlog with owners assigned. Posted in team channel.

### 2. Daily Standup (every day, 15 min max)

**Same time every day.** Video on. Be punctual.

Each person answers:
1. **What did I finish yesterday?**
2. **What am I working on today?**
3. **Am I blocked on anything?**

**Not the time for:**
- Technical deep-dives (schedule a separate sync)
- Full design discussions
- Monologues — keep it under 2 min per person

If something needs more time: "Parking lot — let's sync after standup."

### 3. Backlog Refinement (midweek, 30 min)

**Purpose:** Keep the backlog healthy.

Held Wednesday-ish each sprint:
- Break down upcoming stories
- Estimate fuzzy stories
- Add acceptance criteria to things that lack them
- Remove stories that are no longer needed

### 4. Sprint Review / Demo (end of sprint, 45 min)

**Purpose:** Show what we built.

- Demo each completed story (live, not screenshots)
- Capture feedback in the ticket
- Celebrate wins

Optionally invite stakeholders/faculty.

### 5. Retrospective (end of sprint, 30 min)

**Purpose:** Improve how we work.

Format: **Start / Stop / Continue**

Each person contributes to each column:
- **Start** — something we should begin doing
- **Stop** — something we should stop doing
- **Continue** — something we're doing well

Vote on top 2-3 items, assign owners, make them concrete action items with deadlines. Review action items at the next retro.

**No blame.** Focus on systems, not people.

---

## Planning Tools

### Issue Tracker (we recommend GitHub Projects)

Board columns:

```
Backlog → Ready → In Progress → In Review → QA → Done
```

### Column Definitions

| Column | Meaning |
|--------|---------|
| **Backlog** | Ideas and stories we haven't prioritized |
| **Ready** | Refined stories, acceptance criteria clear, ready to pick up |
| **In Progress** | Someone is actively working on it |
| **In Review** | PR open, awaiting review |
| **QA** | Merged to staging, being tested |
| **Done** | Verified on staging, acceptance criteria met |

**Rules:**
- A story moves only one column at a time (except Done which is final)
- Only the owner moves their story (or the reviewer)
- No more than **2 stories per person in "In Progress"** — focus matters

### Story Points (optional, but recommended)

We use Fibonacci: **1, 2, 3, 5, 8, 13**

| Points | Rough meaning |
|--------|--------------|
| 1 | Trivial, under 2 hours |
| 2 | Half a day |
| 3 | A day |
| 5 | Half a sprint |
| 8 | Most of a sprint (consider splitting) |
| 13 | Too big — split before committing |

Points are about **relative complexity**, not time. Don't over-engineer estimates.

---

## Story Format

### Title
Short, imperative, user-facing when possible.

### Body Template

```markdown
## User Story
As a [role], I want to [action], so that [benefit].

## Acceptance Criteria
- [ ] Given X, when Y, then Z
- [ ] Given X, when Y, then Z
- [ ] Error case: ...

## Technical Notes
- Relevant models/services
- Dependencies on other stories
- Gotchas

## Out of Scope
- Things we're NOT doing in this story
```

### Example

**Title:** `AUTH-2: User can login and receive JWT tokens`

```markdown
## User Story
As a registered user, I want to log in with my email and password so that I can access my projects.

## Acceptance Criteria
- [ ] POST /api/auth/login with valid credentials returns 200 + {access, refresh} tokens
- [ ] Invalid credentials return 401 with a generic error
- [ ] Non-existent email returns 401 (not 404, to prevent enumeration)
- [ ] Tokens are signed with our SECRET_KEY and contain user_id
- [ ] Access token expires in 30 minutes
- [ ] Refresh token expires in 7 days

## Technical Notes
- Use python-jose for JWT
- Password verification via passlib (bcrypt)
- Depends on AUTH-1 (User model must exist)

## Out of Scope
- Password reset (separate story)
- 2FA (not in MVP)
- Remember me checkbox
```

---

## Capacity Planning

Rough guide for 4 devs × 5 working days:

- **6 productive hours/day per dev** (rest is meetings, context-switching, code review)
- 4 devs × 5 days × 6 hours = **120 dev-hours per sprint**
- Historically, 1 story point ≈ 2-3 hours of work
- Target: **~40-50 story points per sprint** for 4 devs

Don't overcommit. **Better to finish 5 stories than start 10.**

---

## Definition of Ready (for a story to enter the sprint)

A story is "Ready" when:
- [ ] Title is clear
- [ ] Acceptance criteria are written and specific
- [ ] Dependencies are identified
- [ ] Rough effort is estimated (points or T-shirt size)
- [ ] No major open questions

If a story isn't ready, it stays in Backlog until refined.

---

## Definition of Done

See [definition-of-done.md](./definition-of-done.md).

---

## Blocked Stories

If you're blocked:

1. **Call it out in standup immediately** — don't wait until end of day
2. **Post in team channel** with details and who you need help from
3. **Move to another story** while unblocking
4. **Lead helps resolve** the blocker

Stories blocked more than a day get flagged on the board.

---

## Communication

### Channels

| Channel | Use |
|---------|-----|
| `#tracer-dev` | Day-to-day work, PR requests, questions |
| `#tracer-infra` | DevOps, deploy issues |
| `#tracer-random` | Non-work chatter |
| DMs | Private 1:1 only — don't have team discussions in DMs |

### Response Time Expectations

- **Standup questions:** instant
- **PR reviews:** within 4 hours (business hours)
- **Direct messages:** within 1 hour (business hours)
- **Non-urgent questions in channels:** within a day

### Async Communication

- **Default to writing** — async beats meetings for most things
- **Long decisions:** write them up so the team can read and react
- **Meetings only when writing fails** — and always have an agenda

---

## Code Ownership

**Collective ownership** — anyone can edit anything. But:

- **For non-trivial changes** in someone else's area, give them a heads up
- **For architectural changes**, get the area lead's buy-in first
- **If you break someone's code**, fixing it is your responsibility

---

## Escalation Path

When stuck:

1. Try to resolve with your team (channel, DM)
2. Ask the area lead (Backend/Frontend/DevOps)
3. Ask the Scrum Master / Project Lead
4. Raise in standup

Don't stay stuck alone for more than 30 minutes. Someone on the team has probably seen it before.

---

## Working Hours

- Respect each other's focus time
- Default working hours: 9am-6pm local, core hours 11am-4pm (when everyone is expected online)
- Don't expect responses outside core hours
- No weekend work unless there's a prod emergency (or the sprint is on fire)

---

## Celebrating Wins

- Shoutouts in retro or team channel for great work
- Deployment wins get a rocket reaction
- First PR merged gets a celebration emoji
- Demo day is celebration, not just process
