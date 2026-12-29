# Contributing to Bodh

Bodh is an evolving research-collaboration platform. Contributions should improve its reliability, accessibility, clarity or usefulness to research communities.

## Before making a change

- Read the project overview and setup instructions in the [README](README.md).
- Open an issue or discussion for larger changes so the scope can be agreed before implementation.
- Keep pull requests focused. Explain the problem, the approach and any trade-offs.
- Do not include real personal, academic or research data in screenshots, fixtures or sample records. Use clearly fictional examples.

## Local development

Use Node.js 22, npm and Docker. Follow the README to start the local Supabase stack and run the application.

Before opening a pull request, run the relevant checks:

```bash
npm run lint
npm run types
npm test
```

Tests use the local database and write test data to it. Run them only against the local test environment, never against a production database.

## Database and environment changes

- Add schema changes as Supabase migrations rather than editing an existing migration that may already have been applied.
- Regenerate database types with `npm run db:types` after schema changes.
- Update tests when a change affects permissions, ownership or visibility.
- Keep credentials and secret keys out of commits. Update `.env.example` when a new environment variable is required, using a placeholder rather than a real value.

## Pull request checklist

- [ ] The change has a clear purpose and stays within its stated scope.
- [ ] Relevant lint, type and test checks pass.
- [ ] Database migrations and generated types are included when needed.
- [ ] No secrets or real personal data are included.
- [ ] The pull request description explains how the change was checked.

Thanks for helping make research collaboration more thoughtful and dependable.
