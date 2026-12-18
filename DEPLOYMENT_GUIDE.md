# Deployment Guide (Vercel + Cloud Backend + Cloud MySQL)

## 1. Does Deploying Frontend + Backend Need a Database to Save Data?

**Yes.**
- On your local PC, your app saves data in your local **Windows MySQL (`MYSQL80`)** database (which you inspect via phpMyAdmin / MySQL Workbench).
- When you deploy the app online, cloud servers **cannot access `localhost` on your laptop**.
- Therefore, for user actions (books, members, issues, returns, fines) to save permanently 24/7, you must connect a **Cloud MySQL Database** alongside your Backend and Frontend:

```text
User Browser (HTTPS)
   │
   ▼
React Frontend (Vercel: Frontend/)
   │  VITE_API_BASE_URL=https://your-backend-url
   ▼
FastAPI Backend (Render / Railway: backend/)
   │  MYSQL_HOST, MYSQL_PORT, MYSQL_USER, MYSQL_PASSWORD, MYSQL_DATABASE
   ▼
Cloud MySQL Database (Aiven / Railway / AWS RDS)
```

---

## 2. Can You Deploy Safely on Vercel?

**Yes** — with the right architecture and security settings:

- **Deploy `Frontend/` on Vercel** *(Free/Hobby & Pro both work great; [Frontend/vercel.json](file:///d:/Library_Management/Frontend/vercel.json) is already included so page refreshes on `/books`, `/issues/new`, `/settings` work without 404 errors).*
- **Deploy `backend/` on Render or Railway** *(Recommended over Vercel Serverless Functions because FastAPI uses a persistent `MySQLConnectionPool`, whereas serverless cold starts create repeated pools).*
- **Host MySQL on Aiven, Railway, or AWS RDS** *(Always online, persistent storage, TLS encryption).*

---

## 3. Step-by-Step Safe Deployment

### Step 1: Create Cloud MySQL & Initialize Tables
1. Create a MySQL 8 database on **Railway** or **Aiven** and copy the connection details (`host`, `port`, `user`, `password`, `database`).
2. Run your schema and admin seed scripts once from your laptop pointing to the cloud MySQL (or from the host shell):
   ```powershell
   cd d:\Library_Management\backend
   # Temporarily point backend/.env (or env vars) to your cloud MySQL, then run:
   uv run python scripts/init_db.py
   uv run python scripts/seed_admin.py
   ```

### Step 2: Deploy `backend/` (Render or Railway)
- **Root Directory:** `backend`
- **Build Command:** `pip install uv && uv sync --frozen` (or `pip install .`)
- **Start Command:** `uv run uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Environment Variables (never commit `.env` to Git):**
  - `APP_ENV=production`
  - `CORS_ORIGINS=https://your-frontend.vercel.app` *(replace with your real Vercel URL)*
  - `COOKIE_SAMESITE=none` *(required because Frontend & Backend use different HTTPS domains)*
  - `JWT_SECRET_KEY=<generate a strong 64-char random secret>`
  - `MYSQL_HOST=<cloud-mysql-host>`
  - `MYSQL_PORT=<cloud-mysql-port>`
  - `MYSQL_USER=<cloud-mysql-user>`
  - `MYSQL_PASSWORD=<cloud-mysql-password>`
  - `MYSQL_DATABASE=library_management`
  - `MYSQL_POOL_SIZE=5`

### Step 3: Deploy `Frontend/` on Vercel
1. Go to [vercel.com](https://vercel.com) → **Add New Project** → import your GitHub repository (`swathi-webdev/Library-management-system`).
2. Set **Root Directory** to `Frontend`.
3. Verify Framework Preset is **Vite** (Build Command: `npm run build`, Output Directory: `dist`).
4. Add Environment Variable:
   - `VITE_API_BASE_URL=https://your-backend-url.onrender.com` *(no trailing slash)*
5. Click **Deploy**.
6. Copy your live `https://...vercel.app` URL and paste it into your backend's `CORS_ORIGINS` environment variable, then redeploy the backend if needed.

---

## 4. Production Security Checklist
- [x] `backend/.env` is ignored by **[.gitignore](file:///d:/Library_Management/.gitignore)** and never pushed to GitHub.
- [x] Passwords are stored exclusively as `bcrypt` hashes.
- [x] JWTs are stored in **`HttpOnly`**, **`Secure`** cookies (`APP_ENV=production` + `COOKIE_SAMESITE=none`).
- [x] `JWT_SECRET_KEY` is generated fresh (never reuse the local development key in production).
- [x] `CORS_ORIGINS` lists only your exact HTTPS Vercel domain (never `*`).
