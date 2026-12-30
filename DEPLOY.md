# JanSaathi Deployment Guide

Deploy JanSaathi as a stable live demo in ~5 minutes using **Render** (backend) + **Vercel** (frontend) + **MongoDB Atlas** (already set up).

---

## 1. Deploy the Backend on Render (Free Blueprint)

1. Sign in at https://render.com with your GitHub account.
2. Click **New → Blueprint** and select **`Jyothi2104/JanSaathi`**.
   - Render automatically detects [`render.yaml`](render.yaml) (`rootDir: backend`, `healthCheckPath: /api/health`).
3. Fill in the secret environment variables (do **not** commit these to GitHub):
   - `MONGODB_URI`: your MongoDB Atlas connection string (ensure **Network Access** allows `0.0.0.0/0` so Render can connect).
   - `GEMINI_API_KEY`: your Google Gemini API key.
   - `JWT_SECRET`: generate with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
   - `OFFICER_REGISTRATION_CODE`: optional secret code required to register new officers in production.
   - `CORS_ORIGINS`: temporarily set to `http://localhost:5173`, then update to your live Vercel URL (`https://your-app.vercel.app`) after Step 2.
4. Click **Apply** and wait for `https://<your-backend>.onrender.com/api/health` to return `{"status":"ok",...}`.

*(Alternative: deploy `backend/Dockerfile` to Railway, Fly.io, or Google Cloud Run using the same environment variables.)*

---

## 2. Deploy the Frontend on Vercel (Free)

1. Sign in at https://vercel.com with your GitHub account.
2. Click **Add New → Project** and import **`Jyothi2104/JanSaathi`**.
3. Configure:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite`
   - **Environment Variable:** `VITE_API_URL` = `https://<your-backend>.onrender.com` *(no trailing slash)*
4. Click **Deploy**.
   - [`frontend/vercel.json`](frontend/vercel.json) automatically handles SPA route rewrites so refreshing `/login`, `/officer`, or `/officer/login` works seamlessly.
5. Copy your live Vercel URL (e.g., `https://jansaathi.vercel.app`) and update **`CORS_ORIGINS`** on Render to match it, then redeploy Render once.

---

## 3. Post-Deploy Smoke Test

1. Visit `https://<your-backend>.onrender.com/api/health` → `200 OK`.
2. Open your live Vercel URL → register a Citizen account → submit a real civic complaint in English or any Indian language → verify AI analysis & progress timeline.
3. Try submitting `"hjkkkkkkijuh"` → verify it returns an inline validation error and is rejected.
4. Open `/officer/login` → sign in as officer → toggle **My Department / All Departments**, update a complaint status with a remark, and confirm the remark appears in the citizen's **Progress Timeline**.

> **Tip:** Render's free tier sleeps after ~15 minutes of inactivity. First request after sleep takes ~20–30 seconds to wake up; for instant demos, ping `/api/health` 1 minute before presenting or use a free uptime monitor.
