# Bodh · बोध

A research network rooted in Nepal, for the part of research that usually stays in notebooks: early ideas, unfinished work, open questions and the people who can help with them. Public work can be read without an account.

> विद्याधनं सर्वधनप्रधानम्

![Homepage: "Knowledge grows when shared", with बोध woven beside it](docs/screenshots/home.webp)

## Screenshots

All names and research shown are made-up sample data.

| Explore | Contribution |
| --- | --- |
| ![Search with type and field filters](docs/screenshots/explore.webp) | ![An idea page with its woven cover](docs/screenshots/contribution.webp) |

| Dashboard | Project |
| --- | --- |
| ![A member's dashboard](docs/screenshots/dashboard.webp) | ![A research project overview](docs/screenshots/project.webp) |

<p>
  <img src="docs/screenshots/mobile-dashboard.webp" alt="Dashboard on a phone" width="260">
  <img src="docs/screenshots/mobile-explore.webp" alt="Explore on a phone" width="260">
</p>

## What it does

- **Share work** as an idea, research proposal, resource or research project, with drafts, version history and file attachments.
- **Choose who sees it:** private, collaborators or public. Drafts are only ever visible to their creator.
- **Get feedback** through threaded comments, mentions and reactions. Comments are community feedback, not peer review.
- **Find people and work** with full-text search (including Devanagari), filters, saves and follows.
- **Collaborate** by asking to join or inviting others, with project roles, tasks, milestones, documents, references, results and a contribution record.
- **Stay informed** through in-app notifications and a personal dashboard.
- **Moderate** reports: review them, and hide or unhide content.

Ownership, project role and authorship are recorded separately. Owning a project never makes someone its author.

## Built with

| Area | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Cache Components), React 19, TypeScript |
| Styling | Tailwind CSS 4, shadcn/ui on Base UI, a few adapted React Bits effects |
| Data | Supabase: Postgres with row level security, Auth, Storage |
| Tests and CI | Vitest, GitHub Actions |
| Hosting | Netlify (configured, not yet deployed) |

## Run it locally

You need Node 22, npm and a running Docker.

```bash
npm ci
npm run db:start   # starts the local Supabase stack
npm run db:reset   # applies migrations and loads sample data
npm run db:env     # writes .env.local
npm run dev        # http://localhost:3000
```

For a production build, use `npm run build && npm start`. Stop the database with `npm run db:stop`.

### Sample accounts

These exist only in the local seed data. The password for all of them is `sample-password`.

| Email | Good for |
| --- | --- |
| `sample-a@example.com` | Publishing ideas, starting projects |
| `sample-b@example.com` | Commenting, approving join requests |
| `sample-c@example.com` | Resources and proposals in Nepali and English |
| `sample-d@example.com` | A mentor: can read and comment, not edit |
| `sample-e@example.com` | A new member asking to join |
| `sample-moderator@example.com` | The moderation screen |

## Scripts

| Command | Does |
| --- | --- |
| `npm run lint` | ESLint, with no warnings allowed |
| `npm run types` | Route type generation and TypeScript check |
| `npm test` | Permission and behaviour tests against the local database (writes test data to it) |
| `npm run db:types` | Regenerates `src/lib/database.types.ts` after a schema change |

## Project layout

```
src/app/(public)/     homepage, sign-in, sign-up
src/app/(member)/     application screens
src/modules/          one folder per feature: auth, members, contributions, workspace,
                      projects, discovery, comments, notifications, moderation
src/components/       shared interface pieces and the woven pattern artwork
src/config/site.ts    fields, types, roles and other editable lists
supabase/migrations/  schema and row level security
supabase/tests/       permission tests
```

Fields of study, account types, roles, resource kinds, report reasons and upload limits are plain lists in `src/config/site.ts`.

## Permissions

Access is enforced in the database by row level security, not only in the interface. Attachments, versions, comments, search results, activity and notifications follow the access of the work they belong to. The secret key is used by tests only and must never be set on the host.

### Making someone a moderator

The app and API cannot set this flag. Run it directly against the database (the address below is the local one):

```bash
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres \
  -c "update public.profiles set is_moderator = true where handle = 'the-handle'"
```

## Deploying

Not yet tried. The expected steps:

1. Create a Supabase project, then apply the schema with `npx supabase link --project-ref <ref>` and `npx supabase db push`. Do not load the sample seed.
2. In Supabase Auth, set the site URL and choose your email confirmation settings.
3. Connect the repository to Netlify and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. The build reads public pages, so the Supabase project must be reachable.

## Before real users

- No security review or browser tests of the main flows have been done.
- There is no backup and restore routine.
- Password reset, comment editing and task reordering are not built.

## Credits

Some effects are adapted from [React Bits](https://reactbits.dev) (MIT with Commons Clause). Components from [shadcn/ui](https://ui.shadcn.com) are MIT licensed.
