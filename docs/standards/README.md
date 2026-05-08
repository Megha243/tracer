# Tracer - Team Standards

This folder contains all team-wide standards and conventions for the Tracer project. Every team member must read these before writing any code.

## Purpose

Consistency saves time. When every developer follows the same conventions:
- Code reviews are faster (no debates about style)
- Onboarding is smoother
- Fewer bugs from inconsistent patterns
- The codebase reads like one person wrote it

## Documents

### Getting Started
1. [**dev-environment.md**](./dev-environment.md) - Setting up your local dev environment
2. [**agile-workflow.md**](./agile-workflow.md) - How our team operates day-to-day

### Writing Code
3. [**coding-standards.md**](./coding-standards.md) - Core coding principles (SOLID, DRY, etc.)
4. [**naming-conventions.md**](./naming-conventions.md) - Variable, function, file, class naming
5. [**commenting-standards.md**](./commenting-standards.md) - When and how to write comments/docstrings
6. [**api-standards.md**](./api-standards.md) - REST API design conventions

### Quality
7. [**testing-standards.md**](./testing-standards.md) - Unit test format, coverage expectations
8. [**definition-of-done.md**](./definition-of-done.md) - What "done" means for a story
9. [**security-checklist.md**](./security-checklist.md) - Security checks before merging

### Collaboration
10. [**git-workflow.md**](./git-workflow.md) - Branching strategy, rebasing rules
11. [**branch-naming.md**](./branch-naming.md) - Branch naming conventions
12. [**commit-conventions.md**](./commit-conventions.md) - Commit message format
13. [**pr-guidelines.md**](./pr-guidelines.md) - How to create a good PR
14. [**code-review.md**](./code-review.md) - How to review and respond to reviews

## Enforcement

- **Pre-commit hooks** enforce most of these automatically (linting, formatting, type checking)
- **CI checks** block PRs that violate standards
- **Code review** catches what automation misses
- If a standard is missing or wrong, open a PR to update this folder

## Priority Order When in Doubt

1. Does it work? (correctness)
2. Is it tested? (reliability)
3. Is it readable? (maintainability)
4. Is it fast? (performance — only when measured)

Readability beats cleverness every time.
