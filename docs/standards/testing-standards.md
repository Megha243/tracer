# Testing Standards

How we write, organize, and run tests.

## Testing Philosophy

- **Test behavior, not implementation.** Your tests shouldn't need to change when you refactor.
- **Tests are first-class code.** Apply the same quality bar as production code.
- **Fast tests get run, slow tests get skipped.** Keep unit tests under 100ms each.
- **One concept per test.** If you need "and" in the test name, split it.

---

## Coverage Target

| Area | Target |
|------|--------|
| Services | 90%+ |
| Repositories | 80%+ |
| API endpoints | 80%+ |
| Utilities | 90%+ |
| UI components | 70%+ |
| **Overall** | **80%+** |

Don't game the number. 100% coverage of bad tests is worse than 70% of good ones.

---

## Test Pyramid

```
        /\
       /  \   E2E tests (5-10 total)
      /----\
     /      \   Integration tests (dozens)
    /--------\
   /          \   Unit tests (hundreds)
  /____________\
```

| Layer | What | How many | Tooling |
|-------|------|----------|---------|
| Unit | Single function/class in isolation | Most | pytest, vitest |
| Integration | Multiple components together (e.g., API → service → repo → DB) | Many | pytest + test DB, React Testing Library |
| E2E | Full user flow in a real browser | Few | Playwright |

---

## Backend (Python / pytest)

### File Organization

```
backend/tests/
├── conftest.py              # Shared fixtures
├── factories.py             # factory-boy factories
│
├── unit/
│   ├── test_auth_service.py
│   ├── test_issue_service.py
│   └── test_security.py
│
└── integration/
    ├── test_auth_api.py
    ├── test_issues_api.py
    └── test_filters_api.py
```

### Naming

| Thing | Convention |
|-------|-----------|
| Test file | `test_<module>.py` |
| Test function | `test_<what>_<condition>_<expected>` |
| Test class (optional, for grouping) | `class TestIssueCreation:` |

### Test Name Format

```
test_<subject>_<scenario>_<expected_result>
```

Examples:
```python
def test_create_issue_with_valid_data_returns_201():
def test_create_issue_without_auth_returns_401():
def test_create_issue_with_invalid_assignee_returns_400():
def test_hash_password_produces_different_hashes_for_same_input():
def test_list_issues_filtered_by_status_returns_only_matching():
```

### Test Structure — Arrange / Act / Assert

Every test follows this shape, with blank lines between sections:

```python
async def test_create_issue_assigns_display_key():
    # Arrange
    user = await UserFactory.create()
    project = await ProjectFactory.create(owner=user, key="TRACE")
    data = IssueCreate(title="Bug report", priority=Priority.HIGH)

    # Act
    issue = await issue_service.create_issue(project.id, data, user)

    # Assert
    assert issue.display_key == "TRACE-1"
    assert issue.title == "Bug report"
    assert issue.created_by_id == user.id
```

### Fixtures

Put shared fixtures in `conftest.py`. Keep them minimal.

```python
# conftest.py
import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.core.database import get_db

@pytest_asyncio.fixture
async def db_session():
    """Provides a rolled-back DB session per test."""
    async with TestingSessionLocal() as session:
        yield session
        await session.rollback()

@pytest_asyncio.fixture
async def client(db_session):
    """HTTP client with DB dependency overridden."""
    app.dependency_overrides[get_db] = lambda: db_session
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c
    app.dependency_overrides.clear()

@pytest_asyncio.fixture
async def authenticated_client(client, db_session):
    """Client with a valid JWT."""
    user = await UserFactory.create(session=db_session)
    token = create_access_token({"sub": str(user.id)})
    client.headers["Authorization"] = f"Bearer {token}"
    return client, user
```

### Factories (factory-boy)

Use factories for test data. Never create records manually in tests.

```python
# tests/factories.py
import factory
from app.models import User, Project, Issue

class UserFactory(factory.Factory):
    class Meta:
        model = User

    email = factory.Sequence(lambda n: f"user{n}@test.com")
    password = "hashed"
    is_active = True

class ProjectFactory(factory.Factory):
    class Meta:
        model = Project

    name = factory.Sequence(lambda n: f"Project {n}")
    key = factory.Sequence(lambda n: f"PRJ{n}")
    owner = factory.SubFactory(UserFactory)
```

### Unit Test Example — Service

```python
# tests/unit/test_issue_service.py
import pytest
from app.services.issue_service import IssueService
from app.core.exceptions import NotFound, Forbidden, BadRequest
from tests.factories import UserFactory, ProjectFactory

class TestCreateIssue:
    async def test_valid_data_creates_issue(self, db_session):
        owner = await UserFactory.create(session=db_session)
        project = await ProjectFactory.create(session=db_session, owner=owner)
        service = IssueService(db_session)

        issue = await service.create_issue(
            project.id,
            IssueCreate(title="Bug", priority=Priority.HIGH),
            owner,
        )

        assert issue.title == "Bug"
        assert issue.created_by_id == owner.id

    async def test_non_member_raises_forbidden(self, db_session):
        owner = await UserFactory.create(session=db_session)
        stranger = await UserFactory.create(session=db_session)
        project = await ProjectFactory.create(session=db_session, owner=owner)
        service = IssueService(db_session)

        with pytest.raises(Forbidden):
            await service.create_issue(
                project.id,
                IssueCreate(title="Bug"),
                stranger,
            )

    async def test_assignee_not_member_raises_bad_request(self, db_session):
        # ... similar pattern
```

### Integration Test Example — API

```python
# tests/integration/test_issues_api.py
async def test_create_issue_returns_201(authenticated_client, db_session):
    client, user = authenticated_client
    project = await ProjectFactory.create(session=db_session, owner=user)

    response = await client.post(
        f"/api/projects/{project.id}/issues",
        json={"title": "Bug report", "priority": "high"},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["title"] == "Bug report"
    assert data["display_key"].startswith(project.key)
```

### Running Tests

```bash
# All tests
pytest

# Specific file
pytest tests/unit/test_issue_service.py

# Specific test
pytest tests/unit/test_issue_service.py::TestCreateIssue::test_valid_data_creates_issue

# With coverage
pytest --cov=app --cov-report=term-missing

# Fail fast
pytest -x

# Verbose (see test names)
pytest -v
```

---

## Frontend (Vitest + React Testing Library)

### File Organization

Co-locate tests with the code:

```
components/
├── IssueCard.tsx
├── IssueCard.test.tsx
├── IssueForm.tsx
└── IssueForm.test.tsx

hooks/
├── useIssues.ts
└── useIssues.test.ts
```

### Test Name Format

```typescript
describe("IssueCard", () => {
  it("renders the issue title", () => { ... });
  it("shows priority badge for high priority", () => { ... });
  it("calls onClick when clicked", () => { ... });
  it("does not show edit button when user is not owner", () => { ... });
});
```

### Component Test Example

```typescript
// IssueCard.test.tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IssueCard } from "./IssueCard";

describe("IssueCard", () => {
  const mockIssue = {
    id: 1,
    displayKey: "TRACE-1",
    title: "Login broken",
    priority: "high",
    status: "open",
    assignee: null,
  };

  it("renders the issue title", () => {
    render(<IssueCard issue={mockIssue} />);
    expect(screen.getByText("Login broken")).toBeInTheDocument();
  });

  it("shows display key", () => {
    render(<IssueCard issue={mockIssue} />);
    expect(screen.getByText("TRACE-1")).toBeInTheDocument();
  });

  it("calls onClick when clicked", async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();

    render(<IssueCard issue={mockIssue} onClick={onClick} />);
    await user.click(screen.getByRole("article"));

    expect(onClick).toHaveBeenCalledOnce();
  });
});
```

### Hook Test Example

```typescript
// useIssues.test.ts
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useIssues } from "./useIssues";

function wrapper({ children }: { children: React.ReactNode }) {
  const queryClient = new QueryClient();
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

describe("useIssues", () => {
  it("fetches issues successfully", async () => {
    const { result } = renderHook(() => useIssues(1, {}), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.items).toBeDefined();
  });
});
```

### Query What the User Sees

Prefer `getByRole`, `getByLabelText`, `getByText` over `getByTestId`.

```typescript
// Good — tests what the user experiences
screen.getByRole("button", { name: /save/i });
screen.getByLabelText("Email");

// Bad — tests implementation details
screen.getByTestId("save-button");
```

Only use `data-testid` as a last resort.

### Mocking

```typescript
// Mock API calls with MSW (preferred) or vi.mock
vi.mock("../api/issues", () => ({
  issuesApi: {
    list: vi.fn().mockResolvedValue({ items: [], total: 0 }),
  },
}));
```

---

## E2E Tests (Playwright)

### Scope

**Only the critical user path.** Don't try to E2E test everything — it's slow and brittle.

For Tracer, the single smoke test:

```
register → login → create project → create issue → add comment → filter → logout
```

### Example

```typescript
// e2e/smoke.spec.ts
import { test, expect } from "@playwright/test";

test("critical user flow", async ({ page }) => {
  // Register
  await page.goto("/register");
  await page.fill("[name=email]", "e2e@test.com");
  await page.fill("[name=password]", "password123");
  await page.click("button[type=submit]");

  // Login redirect
  await expect(page).toHaveURL(/\/projects/);

  // Create project
  await page.click("text=New Project");
  await page.fill("[name=name]", "E2E Project");
  await page.fill("[name=key]", "E2E");
  await page.click("button[type=submit]");

  // Create issue
  await page.click("text=New Issue");
  await page.fill("[name=title]", "Test issue");
  await page.selectOption("[name=priority]", "high");
  await page.click("button[type=submit]");

  // Verify in list
  await expect(page.getByText("Test issue")).toBeVisible();

  // Filter
  await page.selectOption("[name=status-filter]", "open");
  await expect(page.getByText("Test issue")).toBeVisible();

  // Add comment
  await page.click("text=Test issue");
  await page.fill("[name=comment]", "First comment");
  await page.click("text=Post");
  await expect(page.getByText("First comment")).toBeVisible();
});
```

### Running

```bash
# Headless
npx playwright test

# With UI
npx playwright test --ui

# Specific browser
npx playwright test --project=chromium
```

---

## What to Test

### Always test:
- Happy path (valid inputs → expected output)
- Permission denials (403s)
- Invalid inputs (400s)
- Missing resources (404s)
- Authentication required (401s)
- Boundaries (empty lists, 1 item, many items)
- Edge cases you can think of (null, empty string, zero, negative)

### Don't test:
- Framework internals (that FastAPI parses JSON correctly)
- Third-party libs (that bcrypt hashes)
- Trivial getters/setters
- Generated code (Pydantic serialization)

### Example: What to cover for one endpoint

For `POST /api/projects/{id}/issues`:

- [ ] Valid data → 201 + returns issue with display_key
- [ ] No auth → 401
- [ ] Non-member user → 403
- [ ] Project doesn't exist → 404
- [ ] Missing required field → 422
- [ ] Assignee not in project → 400
- [ ] Tags attached correctly
- [ ] Display key increments per project

---

## Common Pitfalls

| Problem | Fix |
|---------|-----|
| Tests depend on order | Each test must work alone — use fresh fixtures |
| Tests depend on external services | Mock them |
| Flaky tests | Don't ignore — fix or delete. Flaky tests train devs to ignore failures |
| Slow tests | Use in-memory DB, avoid sleeps, parallelize with pytest-xdist |
| Huge setup | Smells like testing too much at once. Split. |
| Testing implementation | Test public behavior, not internal methods |

---

## CI

Tests run on every PR via GitHub Actions. PRs can't merge if:
- Any test fails
- Coverage drops below threshold
- Lint/typecheck fails

If CI is slow, first check: are we testing real things, or is there unnecessary setup?

---

## Summary

| Do | Don't |
|----|-------|
| Write tests with the feature | Promise to "add tests later" |
| Test behavior | Test implementation |
| Use factories and fixtures | Create records manually |
| Arrange / Act / Assert | Dump everything in one block |
| Keep unit tests fast | Let tests get slow |
| Cover edge cases | Only test the happy path |
| Delete flaky tests | Let flakes train devs to ignore CI |
