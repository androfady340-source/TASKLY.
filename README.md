# TASKLY

A personal task manager built with React, TypeScript, Vite and Supabase.

## Run locally

```bash
npm install
npm run dev
```

## Features

- Email/password registration and sign in
- Persistent Supabase sessions
- Private tasks protected by PostgreSQL Row Level Security
- Create, edit, complete and delete tasks
- Due dates, priorities, search and task filters
- Dark and light themes

The Supabase project URL and publishable key are configured in `src/lib/supabase.ts`. The publishable key is designed for browser use; never put a Supabase secret or service-role key in frontend code.
