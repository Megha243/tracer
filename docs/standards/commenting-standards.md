# Commenting Standards

Good code explains *what* through names. Comments explain *why*.

## Golden Rule

> If you need a comment to explain what the code does, the code probably needs to be rewritten.

Comments should describe intent, constraints, and context — things the code itself cannot show.

---

## When to Comment

### YES — Write a comment

1. **Why a non-obvious decision was made**
   ```python
   # We sleep 100ms here because the external API rate-limits to 10 req/s
   time.sleep(0.1)
   ```

2. **Why something looks weird but is correct**
   ```python
   # Looks like a bug but isn't: Postgres returns NULL for empty arrays,
   # so we coalesce to '[]' before JSON parsing
   tags = json.loads(row.tags or "[]")
   ```

3. **Warnings about gotchas**
   ```python
   # WARNING: do not reorder — issue must be saved before tags can be attached
   ```

4. **TODOs with context**
   ```python
   # TODO(@alice, TRACER-123): add rate limiting once we move to Redis
   ```

5. **Regex explanations**
   ```python
   # Matches issue keys like TRACER-42, BUG-999
   ISSUE_KEY_RE = re.compile(r"^[A-Z]{2,10}-\d+$")
   ```

6. **Links to external references**
   ```python
   # JWT spec: https://datatracker.ietf.org/doc/html/rfc7519#section-4.1.4
   ```

### NO — Don't write a comment

1. **Restating what the code does**
   ```python
   # Bad
   # Increment counter by 1
   counter += 1
   ```

2. **Commenting obvious parameter types** (use type hints instead)

3. **Leaving commented-out code** — git remembers. Delete it.

4. **Attribution comments** — use git blame.
   ```python
   # Bad
   # Written by Alice on 2024-01-15
   ```

5. **Divider/banner comments**
   ```python
   # Bad
   # ============== HELPERS ==============
   ```
   If you need dividers, the file is too big. Split it.

---

## Backend (Python) — Docstrings

### Style: Google-style

```python
def create_issue(
    project_id: int,
    data: IssueCreate,
    current_user: User,
) -> Issue:
    """Create a new issue within a project.

    Validates that the current user is a member of the project and that the
    assignee (if specified) is also a member. Auto-generates a display key
    like "TRACER-42".

    Args:
        project_id: ID of the project to create the issue in.
        data: Validated issue payload.
        current_user: The authenticated user creating the issue.

    Returns:
        The newly created Issue instance with relations loaded.

    Raises:
        NotFound: If the project does not exist.
        Forbidden: If the user is not a project member.
        BadRequest: If the assignee is not a project member.
    """
```

### When docstrings are required

| Target | Required? |
|--------|-----------|
| Public service methods | **Yes** |
| Repository methods with non-trivial logic | **Yes** |
| Route handlers | **No** — FastAPI generates OpenAPI from schemas |
| Pydantic schemas | **No** — field descriptions go in `Field(..., description="...")` |
| Private methods (`_foo`) | Only if non-obvious |
| Models | **Yes** — one-line describing the entity |
| Enums | Only if values need explanation |

### Short form (one-liner)

Acceptable for simple, obvious functions:

```python
def hash_password(plain: str) -> str:
    """Hash a plaintext password using bcrypt."""
    return pwd_context.hash(plain)
```

### Pydantic field descriptions

```python
class IssueCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255, description="Issue title")
    priority: Priority = Field(Priority.MEDIUM, description="Issue priority level")
    assignee_id: int | None = Field(None, description="User ID to assign; must be project member")
```

These descriptions appear in the auto-generated `/docs` Swagger UI.

---

## Frontend (TypeScript) — JSDoc

### When JSDoc is required

- **Exported utility functions** with non-obvious behavior
- **Custom hooks** — document parameters and return shape if it's not trivial
- **Complex types** that represent real-world concepts

### Example

```typescript
/**
 * Formats a date relative to now (e.g., "2 hours ago", "yesterday").
 *
 * @param date - ISO string or Date object
 * @returns Human-readable relative time, or "just now" if < 60 seconds
 */
export function formatRelativeTime(date: string | Date): string {
  // ...
}

/**
 * Fetches issues for a project with filters.
 * Automatically refetches when filters change.
 */
export function useIssues(projectId: number, filters: IssueFilters) {
  // ...
}
```

### Component props — let TypeScript do the work

Don't JSDoc every prop. The type itself is documentation:

```tsx
interface IssueCardProps {
  issue: Issue;
  /** Called when user clicks anywhere on the card */
  onClick?: () => void;
  /** Hides the priority badge (used in dense list views) */
  compact?: boolean;
}
```

Only JSDoc the props whose purpose isn't obvious from the name.

---

## Inline Comment Format

### Python

```python
# Single line: capital letter, no period needed for short notes
# Block comments: full sentences with periods.
```

### TypeScript

```typescript
// Single-line comments for quick notes
/* Multi-line block comments for longer explanations
   that span several lines and need more context. */
```

### Placement

- **Above** the code it describes (not to the right, except for tiny notes)
- **One blank line above** the comment if it's mid-function
- **No blank line between** comment and the code it describes

```python
# Good
user = get_user(user_id)

# Hash before saving — never store plaintext
user.password = hash_password(raw_password)
save(user)
```

---

## Special Comment Tags

Use these consistently — they're greppable.

| Tag | Meaning | Example |
|-----|---------|---------|
| `TODO` | Work that needs to be done | `# TODO(@alice): add retry logic` |
| `FIXME` | Known bug, needs fixing | `# FIXME: race condition when two users comment simultaneously` |
| `HACK` | Workaround for external issue | `# HACK: asyncpg drops timezone info, re-attaching manually` |
| `NOTE` | Important context for future readers | `# NOTE: this must run before migrations` |
| `WARNING` | Danger zone, read carefully | `# WARNING: modifying this will invalidate all existing JWTs` |
| `XXX` | Something is wrong/suspicious | `# XXX: why does this work? investigate` |

**Always tag with an owner and/or ticket number for TODOs:**

```python
# TODO(@alice, TRACER-45): implement rate limiting before launch
```

---

## Commit Messages ≠ Comments

Don't explain the change in code comments. That's what commit messages and PRs are for.

```python
# Bad
# Changed from sync to async on 2024-02-01 because we migrated to asyncpg
async def get_user(...):
    ...

# Good — just write the code. History lives in git.
async def get_user(...):
    ...
```

---

## File-Level Comments

Avoid. If a file needs a header comment explaining what it does, either:
1. Rename the file more clearly, or
2. The file is doing too much — split it.

Only exception: generated files or files with unusual licensing.

---

## Summary

| Do | Don't |
|----|-------|
| Explain *why* | Explain *what* (code shows that) |
| Write docstrings for public service methods | Docstring every tiny helper |
| Use TODO/FIXME with an owner | Leave anonymous TODOs |
| Link to tickets/docs/RFCs | Write essays in comments |
| Delete outdated comments | Let comments rot |
| Use type hints instead of type comments | Add `# this is a string` |
