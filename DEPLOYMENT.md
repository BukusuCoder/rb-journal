# RB Journal — Deployment Guide

Stack: React (Vercel) → Express + PostgreSQL (Render) → domain `rbjournal.com`

---

## 1. Backend on Render

### 1.1 Create the Postgres database
1. Render dashboard → **New → PostgreSQL**.
2. Name it (e.g. `rb-journal-db`), pick a region close to you, free or paid tier.
3. Once created, open it and copy the **Internal Database URL** (for the backend service) and the **External Database URL** (for running the schema from your own machine).

### 1.2 Load the schema
From your machine, with `psql` installed:
```bash
psql "<External Database URL>" -f backend/schema.sql
```
This creates the `trades` table and indexes.

### 1.3 Create the web service
1. Push this project to a GitHub repo.
2. Render dashboard → **New → Web Service** → connect the repo.
3. Settings:
   - **Root directory:** `backend`
   - **Build command:** `npm install`
   - **Start command:** `npm start`
   - **Instance type:** Free is fine to start.
4. Environment variables (Render → your service → Environment):
   | Key | Value |
   |---|---|
   | `DATABASE_URL` | the **Internal Database URL** from step 1.1 |
   | `NODE_ENV` | `production` |
   | `PORT` | `4000` (Render auto-injects `PORT` too, code already reads `process.env.PORT`) |
5. Deploy. Confirm it's alive: `https://your-backend.onrender.com/health` → `{"status":"ok"}`.

Note: Render free-tier services spin down when idle and take ~30–60s to wake on the first request — expect a cold-start delay on your first API call after inactivity.

---

## 2. Frontend on Vercel

1. Vercel dashboard → **Add New → Project** → import the same repo.
2. Settings:
   - **Root directory:** `frontend`
   - **Framework preset:** Create React App
   - **Build command:** `npm run build`
   - **Output directory:** `build`
3. Environment variables (Vercel → Project → Settings → Environment Variables):
   | Key | Value |
   |---|---|
   | `REACT_APP_API_URL` | `https://your-backend.onrender.com` |
4. Deploy. Vercel gives you a `*.vercel.app` URL to confirm it works end-to-end before wiring the domain.

---

## 3. Domain: rbjournal.com

Goal: `rbjournal.com` (and `www`) → Vercel frontend. The backend stays on its Render subdomain (e.g. `api.rbjournal.com` if you want a branded API URL too — optional).

### 3.1 Point the frontend at Vercel
1. Vercel → Project → Settings → Domains → add `rbjournal.com` and `www.rbjournal.com`.
2. Vercel will show you the DNS records it needs. Typically:
   | Type | Host | Value |
   |---|---|---|
   | A | `@` | `76.76.21.21` |
   | CNAME | `www` | `cname.vercel-dns.com` |
   (Vercel shows the exact current values on the Domains page — use those, they can change.)
3. Add these records at your domain registrar's DNS settings for `rbjournal.com`.
4. Wait for DNS propagation (minutes to a few hours), then Vercel auto-issues an SSL certificate.

### 3.2 (Optional) Branded API subdomain on Render
1. Render → your web service → Settings → Custom Domain → add `api.rbjournal.com`.
2. Render gives you a CNAME target, e.g.:
   | Type | Host | Value |
   |---|---|---|
   | CNAME | `api` | `your-backend.onrender.com` |
3. Add that record at your registrar.
4. Update the Vercel env var `REACT_APP_API_URL` to `https://api.rbjournal.com` and redeploy the frontend.

---

## 4. CORS check
The backend already has `cors()` enabled with no origin restriction, so it will accept requests from `rbjournal.com` out of the box. If you later want to lock it down to just your domain:
```js
app.use(cors({ origin: ['https://rbjournal.com', 'https://www.rbjournal.com'] }));
```

---

## 5. Local development

Backend:
```bash
cd backend
cp .env.example .env      # fill in a local or Render External Database URL
npm install
npm run dev                # nodemon, http://localhost:4000
```

Frontend:
```bash
cd frontend
cp .env.example .env       # REACT_APP_API_URL=http://localhost:4000
npm install
npm start                  # http://localhost:3000
```

---

## 6. Post-deploy checklist
- [ ] `GET /health` on Render returns `{"status":"ok"}`
- [ ] `psql` confirms `trades` table exists (`\dt` in psql)
- [ ] Vercel build succeeds and loads the dashboard
- [ ] Logging a trade in the UI shows up in `GET /trades` and updates `/stats`
- [ ] `rbjournal.com` resolves over HTTPS to the Vercel deployment
