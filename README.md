# JanSaathi 🇮🇳
### AI-Powered Multilingual Civic Helpdesk & Grievance Portal

**Live Demo:** https://jan-saathi-one.vercel.app · **API Health:** https://jansaathi-backend-mcs0.onrender.com/api/health · **AI Evaluation Report:** [EVALUATION_REPORT.md](backend/evaluations/EVALUATION_REPORT.md)

JanSaathi is an AI-powered civic grievance management platform that helps citizens report public issues and track their complaints in their preferred language. It uses Google Gemini AI to analyze complaints, identify their category and urgency, recommend the appropriate government department, and generate helpful responses.

The platform provides a citizen portal for guest or registered grievance submission and tracking, along with a role-protected officer dashboard for managing complaints and monitoring grievance statistics.

## ✨ Features

### 👥 Citizen Portal
- Submit civic complaints using text input or browser voice recognition (Web Speech API).
- Guest submission OR real citizen accounts (register/sign in) with saved complaint history ("My Submitted Grievances").
- Select from six complaint categories: Water, Electricity, Roads, Sanitation, Health, and Other.
- Access the interface in nine Indian languages.
- Receive AI-generated complaint analysis and responses in the selected language.
- Copyable unique tracking code (`JS-XXXXXXXX`) for real-time status lookup.
- Inline error/success banners (no disruptive browser popups).

### 🤖 AI-Powered Complaint Analysis
- Google Gemini API integration with structured JSON output (`@google/genai`).
- Uses citizen-selected category as a hint alongside complaint text analysis.
- Enum-validated category (`water`, `roads`, `electricity`, `health`, `sanitation`, `other`) and urgency (`low`, `medium`, `high`).
- Localized fallback responses if Gemini is temporarily unavailable.
- Prompt-delimiting safeguards and input length capping.

### 🔐 Authentication & Security
- **Separate Citizen & Officer Authentication UIs**:
  - **Citizen Portal (`/login`)**: Clean, bright civic card with strictly two tabs — **Login** and **Register**. Citizens register with Name, Email, Mobile Number, and Password (no OTP step). Accounts are permanently stored in MongoDB `users` with `bcryptjs` (cost 12) hashing and duplicate prevention on both email and mobile number.
  - **Officer Portal (`/officer/login`)**: Visually distinct dark executive split-panel console offering **Sign In** and **Register Officer**. Officer accounts are permanently stored in MongoDB `officers` (separate from citizens) with `name`, `email`, `phone`, `employeeId`, `department`, and hashed password. Duplicate prevention on both `email` and `employeeId`. *(Optional `OFFICER_REGISTRATION_CODE` in `.env` restricts officer signup in production; legacy `OFFICER_USERNAME`/`OFFICER_PASSWORD_HASH` env login remains supported as a fallback.)*
- **Role-based JWT authentication** (`citizen` and `officer` roles) with issuer/audience verification and live MongoDB lookup on `GET /api/auth/me`.
- Blocks gibberish complaints (local filter + Gemini `isValidComplaint` check), random emails (`jdfbjvn@gmail.com`), typo domains, disposable domains, and dead DNS MX domains.
- Protected complaint submission (`POST /api/complaints`), personal history (`GET /api/complaints/my`), tracking (`GET /api/complaints/track/:code`), and officer dashboard APIs (`GET /api/complaints`, `/stats`, `PATCH /:id/status`).
- Per-IP rate limiting, security response headers, strict CORS allowlist, `64kb` body limit, and MongoDB partial unique indexes.

### 📊 Officer Dashboard
- Server-side aggregated KPI cards (Total, New, In Progress, Resolved) and category Pie Chart (unaffected by table filters).
- Server-side search (debounced) and filtering by status, category, and urgency.
- Accessible confirmation modal (`role="dialog"`, Escape-key support) to move complaints between statuses (including reopening resolved complaints).

### 🌐 Multilingual Support

| Language | Code |
|---|---|
| English | en |
| Hindi | hi |
| Telugu | te |
| Tamil | ta |
| Kannada | kn |
| Marathi | mr |
| Bengali | bn |
| Gujarati | gu |
| Malayalam | ml |

## 🛠️ Tech Stack

| Component | Technology |
|---|---|
| Frontend | React 19, Vite 8, React Router 7, Recharts, Axios |
| Styling | CSS custom properties |
| Backend | Node.js, Express 5 |
| Database | MongoDB Atlas (native driver) |
| AI Integration | Google Gemini API (`@google/genai`) |
| Authentication | JWT (`jsonwebtoken`), `bcryptjs` |
| Voice Input | Web Speech API |

## ⚙️ Installation and Setup

### Prerequisites
- Node.js (18+ recommended) and npm
- MongoDB Atlas cluster (or local MongoDB)
- Google Gemini API key

### 1. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
```

Fill in `backend/.env` (see [backend/.env.example](backend/.env.example)):

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
MONGODB_DB_NAME=JanSaathi
GEMINI_API_KEY=your_gemini_api_key
JWT_SECRET=a_long_random_secret_at_least_32_characters
OFFICER_USERNAME=officer
OFFICER_PASSWORD_HASH=bcrypt_hash_generated_with_bcryptjs
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

Generate a strong `JWT_SECRET` and `OFFICER_PASSWORD_HASH`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
node -e "console.log(require('bcryptjs').hashSync('YourStrongPassword123', 12))"
```

Start the backend:

```bash
npm run dev   # development with nodemon
# or
npm start     # production
```

Run backend unit tests:

```bash
npm test
```

### 2. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
cp .env.example .env
```

Configure `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000
```

Start the frontend:

```bash
npm run dev
```

Open `http://localhost:5173`.

## 🧪 AI Evaluation (Measured Live)

Full report: [backend/evaluations/EVALUATION_REPORT.md](backend/evaluations/EVALUATION_REPORT.md) · Raw JSON: [latest-report.json](backend/evaluations/latest-report.json)

Dataset: **58 cases** (30 English valid + 16 multilingual across 8 Indian languages + 12 invalid/gibberish/non-civic inputs).

| Metric | Result | Detail |
| --- | :---: | --- |
| **Category Classification Accuracy** | **94.59%** | 35 / 37 valid AI-evaluated cases (100% on water, roads, electricity, health, sanitation) |
| **Urgency Classification Accuracy** | **81.08%** | 30 / 37 cases |
| **Invalid-Input Rejection Rate** | **100.00%** | 11 / 11 blocked (6 local in 0ms, 5 by Gemini) |
| **Valid Complaint Acceptance Rate** | **100.00%** | 37 / 37 accepted (0 false rejects) |
| **AI Latency — Median (p50)** | **1303 ms** | min 745 ms · mean 2509 ms · p95 7493 ms |

Run the evaluation yourself from `backend/`:

```bash
npm run eval
```

Fallback responses (e.g., transient `503`/timeout) are tracked separately (10 in the latest run) so they never inflate accuracy.

## 🌐 Real-World Deployment

Turnkey configs are included for **Render** (`render.yaml`), **Vercel** (`frontend/vercel.json`), and **Docker** (`backend/Dockerfile`). Follow the 5-minute guide in [DEPLOY.md](DEPLOY.md).

## 🎯 Objective

To make civic grievance reporting more accessible, inclusive, and efficient by combining artificial intelligence with multilingual technology.

**JanSaathi – Your Voice, Your Rights, Your Saathi. 🇮🇳**
