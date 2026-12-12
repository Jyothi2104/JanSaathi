# JanSaathi 🇮🇳
### AI-Powered Multilingual Civic Helpdesk & Grievance Portal

JanSaathi is an AI-powered civic grievance management platform that helps citizens report public issues and track their complaints in their preferred language. It uses Google Gemini AI to analyze complaints, identify their category and urgency, recommend the appropriate government department, and generate helpful responses.

The platform provides a citizen portal for grievance submission and tracking, along with an officer dashboard for managing complaints and monitoring grievance statistics.

## ✨ Features

### 👥 Citizen Portal
- Submit civic complaints using text input.
- Voice-based complaint submission using browser speech recognition.
- Select from six complaint categories: Water, Electricity, Roads, Sanitation, Health, and Other.
- Access the interface in nine Indian languages.
- Receive AI-generated complaint analysis and responses.
- Get a unique complaint tracking code.
- Track complaint status using the tracking code.

### 🤖 AI-Powered Complaint Analysis
- Google Gemini API integration.
- Automatic complaint categorization.
- Urgency classification: Low, Medium, and High.
- Relevant government department identification.
- AI-generated responses in the citizen's selected complaint language.
- Fallback response when AI services are unavailable.

### 📊 Officer Dashboard
- Overview of total complaints.
- Summary of New, In Progress, and Resolved complaints.
- Complaint category distribution using a Pie Chart.
- Search complaints using keywords or tracking codes.
- Filter complaints by status, category, and urgency.
- Update complaint status.
- Refresh complaint records.

### 🌐 Multilingual Support

The application supports nine languages:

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

### 🔐 Officer Access
- Officer login using backend authentication.
- JWT-based token generation.
- Protected officer dashboard route.
- Session-based access through stored authentication tokens.

## 🛠️ Tech Stack

| Component | Technology |
|---|---|
| Frontend | React.js, Vite |
| Styling | CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas |
| AI Integration | Google Gemini API |
| Authentication | JWT, bcryptjs dependency |
| Charts | Recharts |
| HTTP Requests | Axios |
| Voice Input | Web Speech API |
| Routing | React Router |

## 🏗️ Project Structure

```text
JanSaathi/
│
├── backend/
│   ├── evaluations/
│   │   ├── evaluate.js
│   │   └── testCases.js
│   │
│   ├── routes/
│   │   ├── authRoutes.js
│   │   └── complaintRoutes.js
│   │
│   ├── database.js
│   ├── gemini.js
│   ├── server.js
│   └── package.json
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── App.jsx
│   │   ├── CitizenPage.jsx
│   │   ├── OfficerDashboard.jsx
│   │   ├── OfficerLogin.jsx
│   │   ├── LanguageContext.jsx
│   │   ├── translations.js
│   │   ├── App.css
│   │   └── index.css
│   │
│   ├── package.json
│   └── vite.config.js
│
└── package.json
```

## ⚙️ Installation and Setup

### Prerequisites
- Node.js and npm
- MongoDB Atlas account
- Google Gemini API key

### 1. Clone the Repository

```bash
git clone https://github.com/Jyothi2104/JanSaathi.git
cd JanSaathi
```

### 2. Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file inside the backend folder:

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
GEMINI_API_KEY=your_gemini_api_key
JWT_SECRET=your_secret_key
```

Start the backend server:

```bash
node server.js
```

Backend runs at:

`http://localhost:5000`

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file inside the frontend folder:

```env
VITE_API_URL=http://localhost:5000
```

Start the frontend:

```bash
npm run dev
```

Open the application at:

`http://localhost:5173`

## 🔄 How It Works

1. A citizen selects their preferred language and describes a civic issue.
2. The complaint is submitted to the Node.js backend.
3. Google Gemini AI analyzes the complaint.
4. The AI identifies the category, urgency, appropriate department, and generates a response.
5. The complaint is stored in MongoDB with a unique tracking code.
6. The citizen can use the tracking code to check complaint progress.
7. Officers can review complaints through the dashboard and update their status.
8. The dashboard displays complaint statistics and category distribution.

## 🧪 AI Evaluation

JanSaathi includes an AI evaluation module with predefined complaint test cases.

- Covers six complaint categories.
- Tests expected versus predicted complaint categories.
- Calculates classification accuracy based on the evaluation results.

Run the evaluation from the backend directory:

```bash
node evaluations/evaluate.js
```

## 🚀 Future Enhancements

- Integration with official government grievance platforms.
- Real-time complaint status notifications.
- Location-based complaint routing.
- Enhanced AI evaluation and classification accuracy.
- Secure citizen registration and authentication.
- More regional language support.

## 🎯 Objective

To make civic grievance reporting more accessible, inclusive, and efficient by combining artificial intelligence with multilingual technology.

**JanSaathi – Your Voice, Your Rights, Your Saathi. 🇮🇳**

---

Developed with the aim of bridging the gap between citizens and government services through AI-powered technology.
---

Developed with the aim of bridging the gap between citizens and government services through AI-powered technology.
