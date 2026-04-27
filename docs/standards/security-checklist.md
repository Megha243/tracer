# Security Checklist

Quick security hygiene for every PR. Not exhaustive — just the stuff we cannot get wrong.

## On Every PR

### Secrets & Credentials

- [ ] No API keys, passwords, or tokens in code
- [ ] No `.env` files committed
- [ ] No secrets in commit messages or comments
- [ ] No secrets in logs or error messages
- [ ] Secrets loaded from env vars or secret manager only

### Authentication

- [ ] New endpoints require auth by default (use `Depends(get_current_user)`)
- [ ] Public endpoints explicitly marked and reviewed
- [ ] JWT expiry is enforced
- [ ] Refresh tokens are rotated (issued new on use, old invalidated) *[nice to have]*
- [ ] Passwords are hashed (bcrypt via passlib)
- [ ] Password requirements: min 8 chars (adjust per project)
- [ ] Login responses don't leak whether email exists (use generic "invalid credentials")

### Authorization

- [ ] Every protected endpoint checks permissions
- [ ] Object-level permissions (you can only edit YOUR issues, not anyone's)
- [ ] Project membership validated before accessing project resources
- [ ] Admin actions require admin role (not just authentication)

### Input Validation

- [ ] All request bodies validated via Pydantic schemas
- [ ] All query params validated
- [ ] String fields have `max_length` to prevent huge payloads
- [ ] Integer fields have `ge=` and `le=` where sensible
- [ ] File uploads (if any) validate size and MIME type

### SQL Injection

- [ ] Using SQLAlchemy ORM, not raw SQL (except for reviewed raw queries)
- [ ] If using raw SQL, using parameterized queries — **never f-strings**
  ```python
  # NEVER
  db.execute(f"SELECT * FROM users WHERE email = '{email}'")

  # Always
  db.execute(text("SELECT * FROM users WHERE email = :email"), {"email": email})
  ```

### XSS (Frontend)

- [ ] React's default escaping used (don't use `dangerouslySetInnerHTML`)
- [ ] If rendering markdown, use a sanitized library (e.g., `dompurify`)
- [ ] URLs validated before use in `href`/`src` (no `javascript:` URLs)

### CSRF

- [ ] JWT sent in `Authorization` header, not cookies (no CSRF risk)
- [ ] If using cookies later, add CSRF tokens

### CORS

- [ ] `CORS_ORIGINS` is specific (never `["*"]` with credentials)
- [ ] Only expected frontend origins allowed

### Rate Limiting *[nice to have for MVP]*

- [ ] Login endpoint rate-limited (5/min per IP)
- [ ] Register endpoint rate-limited
- [ ] General API has per-user throttle

### Logging

- [ ] Don't log passwords, tokens, or full request bodies
- [ ] Don't log PII in production (emails OK for debugging, but be aware)
- [ ] Log auth failures (for monitoring)
- [ ] Log 5xx errors with stack traces

### Error Messages

- [ ] User-facing errors don't leak internal details
  ```
  BAD:  "AttributeError: 'NoneType' object has no attribute 'email'"
  GOOD: "Something went wrong. Please try again."
  ```
- [ ] Stack traces only visible in development
- [ ] 500 errors return generic message in production

### Dependencies

- [ ] New dependencies reviewed — only add what you need
- [ ] Run `pip-audit` / `npm audit` before merging major dep changes
- [ ] No deprecated or unmaintained packages
- [ ] Prefer official, well-maintained libraries

---

## Environment-Specific

### Development

- [ ] `DEBUG=True` OK
- [ ] Default/weak SECRET_KEY OK (but flagged)
- [ ] Dummy data fine

### Staging

- [ ] `DEBUG=False`
- [ ] Real SECRET_KEY from env
- [ ] Separate database from prod
- [ ] Separate S3 bucket
- [ ] HTTPS enforced

### Production

- [ ] `DEBUG=False` (verify)
- [ ] Strong `SECRET_KEY` (32+ random bytes, from AWS Secrets Manager or similar)
- [ ] HTTPS-only (no HTTP allowed)
- [ ] Secure cookie flags (if cookies used)
- [ ] Rate limits enabled
- [ ] Monitoring active (CloudWatch or similar)
- [ ] Error tracking active (Sentry recommended)
- [ ] RDS not publicly accessible
- [ ] Database backups enabled

---

## Before Going to Production (Final Checklist)

### Credentials Rotation

- [ ] All dev/staging secrets rotated for prod (never reuse)
- [ ] Default admin password changed
- [ ] Database password is strong and rotated
- [ ] JWT SECRET_KEY is freshly generated

### Infrastructure

- [ ] RDS in private subnet
- [ ] Security groups restrict DB access to API only
- [ ] S3 bucket policies reviewed (no public write)
- [ ] CloudFront uses HTTPS
- [ ] API behind HTTPS (ALB + ACM cert or equivalent)

### Monitoring

- [ ] Health check endpoint exists and monitored
- [ ] Alerts set up for high error rates
- [ ] Log aggregation in place (CloudWatch)

### Backup & Recovery

- [ ] RDS automated backups enabled (7+ days retention)
- [ ] Restoration procedure documented
- [ ] Rollback plan for failed deploys documented

---

## Common Mistakes to Avoid

| Mistake | Consequence | Fix |
|---------|-------------|-----|
| Committing `.env` | Secrets leaked on GitHub | Rotate immediately, `.gitignore` |
| `allow_origins=["*"]` with credentials | CORS wide open | Whitelist origins |
| Using `eval()` on user input | Remote code execution | Never. Parse instead. |
| Trusting frontend validation only | Bypass via curl | Always validate on backend |
| Returning internal IDs in public URLs | Enumerable | Use UUIDs or signed tokens |
| Logging full request body | Passwords in logs | Redact sensitive fields |
| SELECT * for auth check | Timing attacks / info leak | Fetch specific fields only |
| Weak password hashing (md5, sha1, plain bcrypt rounds=4) | Cracked fast | Use bcrypt default rounds (12+) |
| Returning "User not found" vs "Wrong password" | Email enumeration | Generic "invalid credentials" |

---

## Reporting a Vulnerability

If you discover a security issue (in our code or a dep):

1. **Don't open a public issue.** DM the lead.
2. **Don't commit a "fix" in a public PR without context** (tips off attackers)
3. For disclosed vulns in deps, fix in a dedicated PR titled `fix(security): ...`
4. Document the fix in the PR without full exploit details

---

## Tooling

| Tool | What it catches | Frequency |
|------|-----------------|-----------|
| `ruff` (with security rules) | Python security smells | Pre-commit |
| `eslint-plugin-security` | JS/TS security smells | Pre-commit |
| `pip-audit` | Known vulns in Python deps | Weekly in CI |
| `npm audit` | Known vulns in npm deps | Weekly in CI |
| `gitleaks` | Secrets in history | On every PR |
| `bandit` (optional) | Python security scanner | Weekly in CI |

---

## Quick Reference: Do NOT

- Log passwords or tokens
- Store passwords in plaintext
- Commit secrets to git
- Trust user input
- Use `*` in CORS with credentials
- Expose stack traces in prod
- Return different errors for "user doesn't exist" vs "wrong password"
- Roll your own crypto
- Disable SSL/TLS verification
- Use `eval()`, `exec()`, or `pickle.loads()` on untrusted data
