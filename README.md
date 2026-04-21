# CryptoGrow — Daily Compounding Tracker

## 🚀 Deploy to Vercel + Supabase

### 1. Fix Supabase Table (Required!)

The 400 errors were caused by:
- `.single()` throwing when the table has 0 rows
- Possible schema mismatch (UUID vs integer `id`)

**Run `SUPABASE_SETUP.sql` in your Supabase SQL Editor:**
Dashboard → SQL Editor → New Query → paste the file → Run

### 2. Environment Variables in Vercel

Add these in Vercel → Project → Settings → Environment Variables:

```
NEXT_PUBLIC_SUPABASE_URL=https://sxrwuvwwrtywvrzbiblx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...
```

### 3. Deploy to Vercel

```bash
npm install
npx vercel --prod
```

Or connect your GitHub repo in the Vercel dashboard.

## 🐛 Bugs Fixed

| Bug | Fix |
|-----|-----|
| `400` on empty table | Changed `.limit(1).single()` → `.eq("id", 1).maybeSingle()` |
| UUID vs int id mismatch | Changed `id: "global"` (string) → `id: 1` (integer) |
| No error UI | Added error banner with retry button |
| No save feedback | Added toast notifications |
| No empty-table handling | App works fine with 0 rows; creates row on first save |

## Features
- 📈 Daily compounding check-in (4 years)
- 📊 Area chart of growth history
- 🎯 Progress bar to $1M goal
- 🔥 Streak counter
- 💹 Compound estimates (30d / 90d / 1yr)
- 🌙 Dark mode UI
