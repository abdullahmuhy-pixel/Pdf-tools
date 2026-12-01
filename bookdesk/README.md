# Penwise Books backend

The Penwise Books page (`../books.html`) uses the **Ace Education Platform** Supabase project. Every BookDesk object there is prefixed `bd_` and is separate from Ace's own tables.

- `schema.sql`: the tables (`bd_orgs`, `bd_members`, `bd_invites`, `bd_records`, `bd_ai_usage`), role functions and row-level security. It is already applied. It was run as plain SQL rather than a migration, so it doesn't interfere with Ace's GitHub-linked migrations.
- `functions/bookdesk-ai/index.ts`: the AI edge function. It is deployed with JWT verification on.

## Edge function secrets (Supabase → Edge Functions → Secrets)

| Secret | Purpose |
| --- | --- |
| `BOOKDESK_ANTHROPIC_API_KEY` | Claude key for Penwise Books. If not set, the function uses Ace's `ANTHROPIC_API_KEY` |
| `BOOKDESK_AI_MONTHLY_LIMIT` | AI requests per workspace per month (default 1000) |
| `BOOKDESK_MODEL` | Model (default `claude-sonnet-5-5`) |

## Auth settings (Supabase → Authentication → URL Configuration)

Add `https://abdullahmuhy-pixel.github.io/Pdf-tools/books.html` under **Redirect URLs**, so confirmation and password-reset emails bring people back to Penwise Books.

## Moving to its own project later

Create a new project, run `schema.sql` with the `bd_` prefixes (or without them), deploy the function, then change `SUPABASE_URL` and `SUPABASE_KEY` at the top of `books.html`.
