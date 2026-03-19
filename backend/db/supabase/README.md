# Supabase Migration Notes

## What This Adds

- `schema.sql`: initial Postgres schema for app-managed users, conversations, messages, emotion events, and memories.
- `match_memories(...)`: pgvector helper for semantic memory search.
- `config/supabase.js`: backend-only Supabase client factory.
- `repositories/supabase/userRepository.js`: first repository slice for user/auth migration.

## Required Environment Variables

Add these to `backend/.env` before using the Supabase backend:

```env
DATA_PROVIDER=supabase
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-or-secret-key
SUPABASE_ANON_KEY=your-supabase-anon-or-publishable-key
```

`SUPABASE_SERVICE_ROLE_KEY` is required for the backend. The anon/publishable key is not enough for server-side migration work.

## Apply The Schema

1. Open your Supabase dashboard.
2. Go to the SQL editor.
3. Run the contents of `backend/db/supabase/schema.sql`.
4. Enable the `vector` extension if your project prompts for it.

## Check Connectivity

Run:

```bash
npm run db:supabase:check
```

This will confirm the backend can reach the `app_users` table.

## Recommended Next Migration Step

Migrate backend auth from Mongo/Mongoose to `repositories/supabase/userRepository.js`, then move conversation persistence, then memory search/dashboard analytics.
