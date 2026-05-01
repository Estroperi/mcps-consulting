# How to share this project with your groupmates

Three options, ordered easiest → most professional. **GitHub is the standard** — it's how teams actually work, and your groupmates can run, edit, and contribute without sending zips back and forth.

---

## Option A · Push to GitHub (recommended)

Time: ~10 minutes the first time. After that, sharing updates is a `git push`.

### One-time setup

1. **Install Git** if you don't have it: <https://git-scm.com/download/win>. Verify in PowerShell:
   ```bash
   git --version
   ```

2. **Create a free GitHub account** at <https://github.com/signup> (use your school email if you want — gets you GitHub Student perks too).

3. **Create a new empty repository** at <https://github.com/new>:
   - **Name**: `mcps-consulting` (or whatever you like)
   - **Private** (recommended for school projects until you're ready to show it publicly)
   - **Do NOT** check "Add a README" — your folder already has one
   - Click **Create repository**

   GitHub shows you a page with commands. Use the **"…or push an existing repository from the command line"** block.

### Push your project

In the project folder (`C:\Users\Wesly\Documents\MCPS_Project`), open PowerShell here and run:

```bash
# 1. Initialize git
git init
git branch -M main

# 2. Set your identity (only needed once on this PC)
git config --global user.name "Wesly Owenz Dela Cruz"
git config --global user.email "you@example.com"

# 3. Stage and commit everything
git add .
git commit -m "Initial commit: MCPS Consulting platform"

# 4. Connect to your GitHub repo (use the URL GitHub showed you)
git remote add origin https://github.com/YOUR-USERNAME/mcps-consulting.git

# 5. Push it
git push -u origin main
```

That's it. Refresh the GitHub page — your code is online.

### Invite your groupmates

On the GitHub repo page → **Settings → Collaborators → Add people**. Type their GitHub usernames or emails. They'll get an invite. Once they accept:

```bash
# On their machine, after Node.js + Git are installed
git clone https://github.com/YOUR-USERNAME/mcps-consulting.git
cd mcps-consulting
npm install
npm run dev
```

Open <http://localhost:3000> — same site, same data layer, fully working.

### Future updates (the daily flow)

When you change something:

```bash
git add .
git commit -m "Short description of what you changed"
git push
```

When a groupmate pushed something and you want their changes:

```bash
git pull
```

---

## Option B · Share a live preview link with Vercel (great for showing professors)

Vercel is free for personal projects, hosts Next.js perfectly, and gives you a public URL like `mcps-consulting.vercel.app` you can paste into a chat or slide.

1. Push to GitHub first (Option A).
2. Go to <https://vercel.com/signup> and **sign in with GitHub**.
3. Click **Add New… → Project** → pick the `mcps-consulting` repo → **Deploy**.
4. Vercel auto-detects Next.js. After ~2 minutes you'll get a public URL.

Every `git push` to your `main` branch redeploys automatically.

### When you connect Supabase

In Vercel → your project → **Settings → Environment Variables**, paste the same three keys from your `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
```

Hit **Redeploy**. The live site now talks to the real database.

---

## Option C · Just zip and send (least good, but works in a pinch)

If a groupmate can't install Git right now and you need them to *see* the code:

1. **Important**: delete these heavy / private folders before zipping —
   - `node_modules` (huge, they regenerate it via `npm install`)
   - `.next` (build cache)
   - `.data/store.json` if it has real test data you don't want to share
   - `.env.local` if you've added Supabase keys (those are secret)
2. Right-click the project folder → **Send to → Compressed (zipped) folder**
3. Send the `.zip` over Drive / Discord / email

They unzip → run `npm install` → `npm run dev`. They miss out on collaboration, version history, and easy updates, but the code runs.

---

## Recommended workflow for a 4-person school group

1. **Wesly** pushes the project to GitHub (Option A).
2. **Argarin / Balbuena / Villarias** clone it and run it locally.
3. Each person creates a *branch* for their feature so you don't step on each other:
   ```bash
   git checkout -b feature/portfolio-tweaks
   # …make changes…
   git add .
   git commit -m "Polish portfolio cards"
   git push -u origin feature/portfolio-tweaks
   ```
4. On GitHub, open a **Pull Request** so the rest of the team can review before merging into `main`.
5. Connect the GitHub repo to **Vercel** so every push updates the live demo URL — perfect for your professor and for the project defense.

---

## What NOT to commit

The `.gitignore` file already excludes the right things, but as a sanity check:

- ❌ `node_modules/` — regenerable, huge
- ❌ `.next/` — build cache
- ❌ `.env.local` — your secrets
- ❌ `.data/` — local demo database (avoid leaking real bookings into the repo)
- ✅ Everything else (code, config, README, schema, etc.)

If you accidentally commit a secret, **rotate the key immediately** in Supabase — assume the world saw it.

---

## Questions you might hit

**"git push asks for a password and rejects it"** — GitHub stopped accepting passwords on the command line. Either install [GitHub Desktop](https://desktop.github.com/) (which handles auth for you), or create a [Personal Access Token](https://github.com/settings/tokens) and use it as the password.

**"npm install fails on a groupmate's PC"** — make sure they have Node.js 18+ from <https://nodejs.org/>. Run `node -v` to check.

**"They get errors I don't get"** — usually a Node version mismatch or a stale `node_modules`. Tell them to delete `node_modules` and `package-lock.json`, then run `npm install` again.

**"Should we make the repo public?"** — keep it private until your project is graded. Once you're ready to show it as portfolio work (it's strong enough), flip it public. The README is already written for public consumption.
