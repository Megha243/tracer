## What

Rewrites remaining frontend pages (CreateIssue, EditIssue, IssueList, IssueDetail, AcceptInvitation, Profile) and the ProjectMembers component to use the consolidated design system, and removes the username editing feature from the Profile page.

## Why

After merging the design system into `index.css`, several pages still referenced dead `issues-*` CSS classes that no longer exist, causing broken/unstyled UI. The username edit feature is being removed as it's no longer needed.

## How

- Replaced all `issues-*` class references with design system classes (`.page`, `.card`, `.btn`, `.input`, `.field`, `.alert`, etc.)
- Added sidebar summary panels to CreateIssue and EditIssue for better UX
- EditIssue now only sends changed fields (diff-based payload) and handles status transition errors
- Stripped username edit state/logic/UI from Profile.tsx — username now displays as read-only
- Updated `index.css` with missing `.table`, `.table-wrap`, `.pagination` styles

## Testing

- [x] Frontend builds successfully (`tsc -b && vite build`, 0 errors)
- [x] No references to old/dead CSS classes remain
- [x] All imports resolve (verified utilities, API modules, and types exist)
- [x] Tested locally with dev server

## Checklist

- [x] Rebased on latest `dev`
- [x] CI passes
- [x] No new warnings in console/logs
- [x] No secrets committed
- [x] No commented-out code or debug statements

## Notes for Reviewer

- The old per-page CSS files (`auth.css`, `issues.css`, `projects.css`) are empty stubs — all styles live in `index.css` now
- CreateIssue/EditIssue share the same layout pattern (form + sidebar summary) for consistency
- Profile page is simpler now — just displays account info without edit capability
