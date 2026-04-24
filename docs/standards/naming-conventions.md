# Naming Conventions

Names are documentation. A well-named variable makes a comment unnecessary.

## General Rules

1. **Descriptive over short.** `userEmail` beats `ue`.
2. **Full words.** `calculateTotal` beats `calcTot`. Exception: universally known (`id`, `url`, `api`).
3. **No type prefixes.** `userList` not `arrUsers`. TypeScript knows the type.
4. **Boolean names read as yes/no questions.** `isActive`, `hasPermission`, `canEdit`.
5. **No abbreviations unless they're standard.** OK: `id`, `url`, `api`, `db`. Not OK: `usr`, `mgr`, `prj`.
6. **Avoid negation.** `isEnabled` beats `isNotDisabled`.

---

## Backend (Python)

| Item | Convention | Example |
|------|-----------|---------|
| Module/file | `snake_case.py` | `issue_service.py` |
| Package/folder | `lowercase` or `snake_case` | `repositories/`, `user_service/` |
| Class | `PascalCase` | `IssueService`, `UserRepository` |
| Function/method | `snake_case` | `create_issue`, `get_by_email` |
| Variable | `snake_case` | `current_user`, `issue_count` |
| Constant | `UPPER_SNAKE_CASE` | `MAX_PAGE_SIZE`, `DEFAULT_STATUS` |
| Private attribute/method | `_leading_underscore` | `_hash_password`, `_db_session` |
| Type variable | `PascalCase`, single letter or short | `T`, `UserT` |
| Pydantic schema | `PascalCase` with purpose suffix | `IssueCreate`, `IssueRead`, `IssueUpdate` |
| Enum class | `PascalCase` (singular) | `Priority`, `Status` |
| Enum member | `UPPER_SNAKE_CASE` | `Priority.HIGH`, `Status.IN_PROGRESS` |

### Function Prefixes (Semantic)

| Prefix | Use for | Example |
|--------|---------|---------|
| `get_` | Fetch one or return None | `get_user_by_email` |
| `list_` | Fetch many (collections) | `list_issues` |
| `create_` | Create new record | `create_project` |
| `update_` | Modify existing | `update_issue` |
| `delete_` | Remove record | `delete_comment` |
| `is_` / `has_` / `can_` | Boolean check | `is_member`, `has_permission` |
| `assert_` | Raise if false (no return) | `assert_project_member` |
| `validate_` | Check and raise if invalid | `validate_assignee` |

### File Naming Patterns

```
models/user.py             # singular noun
schemas/issue.py           # singular noun
repositories/issue_repo.py # singular + _repo suffix
services/auth_service.py   # purpose + _service suffix
api/v1/issues.py           # plural (URL resource)
tests/test_issue_service.py # test_ prefix + module being tested
```

---

## Frontend (TypeScript / React)

| Item | Convention | Example |
|------|-----------|---------|
| Component file | `PascalCase.tsx` | `IssueCard.tsx` |
| Hook file | `camelCase.ts` starting with `use` | `useIssues.ts` |
| Utility file | `camelCase.ts` | `formatDate.ts` |
| Type/interface file | `camelCase.ts` or `types.ts` | `api/types.ts` |
| Component | `PascalCase` | `IssueCard`, `LoginForm` |
| Hook | `camelCase` starting with `use` | `useAuth`, `useIssues` |
| Function/method | `camelCase` | `formatDate`, `handleSubmit` |
| Variable | `camelCase` | `currentUser`, `issueList` |
| Constant (module-level) | `UPPER_SNAKE_CASE` | `API_URL`, `DEFAULT_PAGE_SIZE` |
| Type/Interface | `PascalCase` | `Issue`, `UserProfile` |
| Enum | `PascalCase` | `Priority`, `Status` |
| Enum member | `PascalCase` | `Priority.High` |
| Event handlers | `handle` + what | `handleSubmit`, `handleIssueClick` |
| Event prop | `on` + what | `onClick`, `onSubmit` |
| Boolean variable | `is` / `has` / `can` | `isLoading`, `hasError` |

### TypeScript: Interface vs Type

- **Use `interface`** for object shapes you extend or implement (e.g., component props)
- **Use `type`** for unions, intersections, primitives, tuples

```typescript
interface IssueCardProps {
  issue: Issue;
  onClick?: () => void;
}

type Priority = "low" | "medium" | "high" | "critical";
type ApiResult<T> = { data: T } | { error: string };
```

### React Component Naming

- **Components:** `PascalCase`, match filename exactly
- **Page components:** suffix with `Page` → `IssueListPage`, `LoginPage`
- **Layout components:** suffix with `Layout` → `AppLayout`, `AuthLayout`
- **Provider components:** suffix with `Provider` → `AuthProvider`
- **Don't** suffix with `Component` (it's redundant)

### Props Destructuring

```tsx
// Good
export function IssueCard({ issue, onClick }: IssueCardProps) {
  return <div onClick={onClick}>{issue.title}</div>;
}

// Bad
export function IssueCard(props: IssueCardProps) {
  return <div onClick={props.onClick}>{props.issue.title}</div>;
}
```

---

## Database

| Item | Convention | Example |
|------|-----------|---------|
| Table name | `snake_case`, plural | `users`, `issues`, `project_members` |
| Column name | `snake_case` | `created_at`, `assignee_id` |
| Primary key | `id` | |
| Foreign key | `<referenced_table_singular>_id` | `user_id`, `project_id` |
| Boolean column | `is_` / `has_` prefix | `is_active`, `has_attachments` |
| Timestamp | `_at` suffix | `created_at`, `updated_at`, `deleted_at` |
| Index | `ix_<table>_<column>` | `ix_issues_status` |
| Association/join table | `<a>_<b>` alphabetical | `issue_tags`, `project_members` |

---

## URL / API Routes

- **Plural nouns** for resources: `/api/issues`, `/api/projects`
- **Lowercase, hyphenated** (but we only use single words here): `/api/issues`
- **Nested for ownership:** `/api/projects/{id}/issues`
- **Don't nest deeper than 2 levels.** Ugly: `/api/projects/1/issues/5/comments/3`. Better: `/api/comments/3`.
- **Query params for filters:** `?status=open&priority=high`
- **Actions (non-CRUD) use verbs only as last resort:** `/api/issues/5/assign` — usually PATCH is better.

---

## Git Branches

See [branch-naming.md](./branch-naming.md).

---

## Environment Variables

- **UPPER_SNAKE_CASE**
- **Prefix frontend vars** with `VITE_` (required by Vite)
- **Group with underscores:** `DATABASE_URL`, `AWS_S3_BUCKET`, `JWT_SECRET_KEY`

---

## What to Avoid

| Bad | Why | Good |
|-----|-----|------|
| `data`, `info`, `temp` | Meaningless | `userProfile`, `issueDetails` |
| `manager`, `handler`, `helper` | Vague noise words | `AuthService`, `IssueFormatter` |
| `arr`, `lst`, `dict` prefixes | Redundant | `users`, `userMap` |
| `getData()` | What data? | `getUserProfile()`, `listOpenIssues()` |
| `x`, `y`, `z` (outside loops/math) | Unreadable | Specific name |
| `myXxx`, `theXxx` | Personal filler | Just the noun |
| Inconsistent casing | `userID` vs `userId` | Pick one per language (TS = `userId`, Py = `user_id`) |
