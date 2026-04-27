# Coding Standards

Principles that guide every line of code we write.

## Core Principles

### 1. KISS — Keep It Simple, Stupid
Clever code is a liability. If a teammate needs 10 minutes to understand what your function does, rewrite it.

### 2. DRY — Don't Repeat Yourself
If you copy-paste code a third time, extract it. Twice is a coincidence; three times is a pattern.

> But don't over-DRY. Two pieces of code that look similar but serve different purposes should stay separate. Premature abstraction is worse than duplication.

### 3. YAGNI — You Aren't Gonna Need It
Don't build for hypothetical future requirements. Build for what's in the current story. Delete code you don't use.

### 4. Single Responsibility
One function does one thing. One class has one reason to change. One module covers one concept.

### 5. Fail Fast, Fail Loud
If something is wrong, raise an exception immediately with a clear message. Silent failures hide bugs.

```python
# Bad
def get_user(user_id):
    try:
        return db.query(User).filter_by(id=user_id).first()
    except:
        return None  # now caller has no idea what happened

# Good
def get_user(user_id: int) -> User:
    user = db.query(User).filter_by(id=user_id).first()
    if not user:
        raise NotFound(f"User {user_id} not found")
    return user
```

---

## SOLID (Applied Pragmatically)

We're not writing Java. Don't force patterns, but keep these in mind:

- **S**ingle Responsibility — see above
- **O**pen/Closed — extend via new code, not by modifying existing code (matters most in repositories/services)
- **L**iskov Substitution — subclasses should work wherever parents do
- **I**nterface Segregation — don't make callers depend on methods they don't use
- **D**ependency Inversion — services depend on repo abstractions, not concrete DB queries

---

## Backend (Python / FastAPI)

### Must Do

- **Type hints on everything.** Functions, variables when non-obvious, class attributes.
- **Use `async def`** for route handlers, services, repositories. Don't mix sync and async.
- **One class per file** for models, services, repositories. Pydantic schemas can share a file per resource.
- **Raise domain exceptions** from services (e.g., `NotFound`, `Forbidden`), not `HTTPException`. Let the exception handler translate to HTTP.
- **Use dependency injection** via FastAPI's `Depends`. Never instantiate services with DB sessions manually in route handlers.
- **Pydantic for all I/O.** Every request body and response goes through a schema.
- **Enums over string literals.** Use `Status.OPEN`, not `"open"`.

### Don't

- **Don't put business logic in route handlers.** Route handlers parse, delegate, return.
- **Don't query the DB from the API layer.** Always go through a service → repository.
- **Don't use `**kwargs` to pass data between layers.** Use typed schemas or explicit args.
- **Don't catch `Exception` broadly.** Catch specific exceptions. Log and re-raise when uncertain.
- **Don't mutate function arguments.** Return new values.

### Example — Layered Correctly

```python
# api/v1/issues.py
@router.post("/{project_id}/issues", response_model=IssueRead, status_code=201)
async def create_issue(
    project_id: int,
    data: IssueCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    service = IssueService(db)
    return await service.create_issue(project_id, data, current_user)

# services/issue_service.py
async def create_issue(self, project_id: int, data: IssueCreate, user: User) -> Issue:
    await self._assert_project_member(project_id, user)
    if data.assignee_id:
        await self._validate_assignee(project_id, data.assignee_id)
    return await self.issue_repo.create(project_id=project_id, created_by_id=user.id, **data.dict())
```

---

## Frontend (React + TypeScript)

### Must Do

- **Functional components only.** No class components.
- **Named exports** over default exports (except pages/route components).
- **Strict TypeScript.** `strict: true` in tsconfig. No `any` without a comment explaining why.
- **One component per file.** File name matches component name.
- **Props destructured** in the function signature.
- **Custom hooks** for data fetching — wrap TanStack Query, don't use `useQuery` directly in components.
- **Handle all three states:** loading, error, empty, then success.

### Don't

- **Don't use `useEffect` for data fetching.** Use TanStack Query.
- **Don't store server state in `useState`.** Use TanStack Query.
- **Don't prop-drill more than 2 levels.** Use context or composition.
- **Don't use inline styles** unless truly dynamic. Use Tailwind classes.
- **Don't make components longer than ~150 lines.** Split them.

### Example — Custom Hook Pattern

```typescript
// hooks/useIssues.ts
export function useIssues(projectId: number, filters: IssueFilters) {
  return useQuery({
    queryKey: ["issues", projectId, filters],
    queryFn: () => issuesApi.list(projectId, filters),
  });
}

// pages/IssueListPage.tsx
export function IssueListPage() {
  const { projectId } = useParams();
  const [filters, setFilters] = useState<IssueFilters>({});
  const { data, isLoading, error } = useIssues(Number(projectId), filters);

  if (isLoading) return <Spinner />;
  if (error) return <ErrorState error={error} />;
  if (!data?.items.length) return <EmptyState />;

  return <IssueList issues={data.items} />;
}
```

---

## Code Organization

### File Length

- **Target:** Under 200 lines per file
- **Hard limit:** 400 lines — split it up

### Function Length

- **Target:** Under 20 lines
- **Hard limit:** 50 lines — if longer, extract helpers

### Nesting

- **Max 3 levels** of nesting (if/for/while combined)
- Use early returns ("guard clauses") to flatten logic

```python
# Bad — pyramid of doom
def process(issue):
    if issue:
        if issue.status == "open":
            if issue.assignee:
                # do stuff
                ...

# Good — guard clauses
def process(issue):
    if not issue:
        return
    if issue.status != "open":
        return
    if not issue.assignee:
        return
    # do stuff
```

---

## Error Handling

### Backend

- Services raise domain exceptions (`NotFound`, `Forbidden`, `BadRequest`, `Conflict`)
- Global exception handler maps them to HTTP responses
- Log errors with context (`logger.exception`) before re-raising

### Frontend

- TanStack Query's `error` state handled in every component
- Toast notifications for transient errors (failed save, network error)
- Error boundaries for rendering errors
- Never show raw error messages to users — translate to friendly copy

---

## Performance

Don't optimize prematurely. But these are free wins:

### Backend
- Use `select_related` / `selectinload` to avoid N+1 queries
- Paginate every list endpoint
- Index columns you filter/sort by

### Frontend
- Use `React.memo` only when profiler shows re-renders matter
- Lazy-load routes with `React.lazy`
- Don't put heavy computation in render — use `useMemo`

---

## What We DON'T Care About (for this project)

- Micro-optimizations
- 100% test coverage (aim for 80%)
- Supporting IE11 or old browsers
- Premature scalability (we're not Netflix)
- Design patterns for their own sake
