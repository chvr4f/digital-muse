# Supabase

- `config.jsonc`: how the local stack runs (`npx supabase start`). It says nothing about the hosted project.
- `migrations/`: the database, in order. Never edit one that has been pushed; add a new one.
- `seed.sql`: two local members to try things with. Local only: its passwords are public.
- `templates/`: the emails. For a hosted project, paste them into Authentication > Email Templates
  (`confirmation`: Confirm signup, `recovery`: Reset password, `email_change`: Change email address).
- `.env` (not in git): the Google client for local sign-in.

The [main README](../README.md) explains how to run it and how to put it online.
