# NexTask — Proactive AI Productivity Companion

> 🏆 **Vibe2Ship Hackathon 2026 — Submission for Problem Statement #1**  
> *A functional, enterprise-grade AI-native agent companion deployed on Google Cloud.*

### 🔗 Deployed Web Application
- **Frontend App (Vite + React)**: [https://vibe2ship-500419-e149a.web.app](https://vibe2ship-500419-e149a.web.app)
- **Backend API Docs (Swagger)**: [https://nextask-backend-hbjzgyajtq-el.a.run.app/docs](https://nextask-backend-hbjzgyajtq-el.a.run.app/docs)

---

## ✨ The Hackathon Mandate & Our Solution
**Problem Statement #1** tasks developers with engineering an **AI-powered productivity companion** featuring intelligent task prioritization, automated scheduling, goal tracking, multimodal voice integration, and proactive "last-minute lifesaver" functionality to prevent operational failures before they manifest.

**NexTask** departs from legacy, reactive task managers by implementing **proactive background agents** that watch your calendar, inbox, and task load to step in *before* failure occurs.

---

## 🏗️ System Architecture
NexTask uses a serverless, decoupled architecture deployed on **Google Cloud** to ensure secure, low-latency agentic reasoning.

```
                  ┌────────────────────────────────────────┐
                  │          Progressive Web App           │
                  │   React 19 + Vite 8 (Firebase Host)    │
                  └─────────┬────────────────────▲─────────┘
                            │                    │
          HTTP API Calls    │                    │ WebSockets (Voice Orb)
          & User State      │                    │ Low-Latency Audio
                            ▼                    ▼
                  ┌────────────────────────────────────────┐
                  │           FastAPI Backend              │
                  │     Docker Container on Cloud Run      │
                  └─────────┬────────────────────▲─────────┘
                            │                    │
      Gemini SDK Calls      │                    │ Key Injected Securely
      (Structured JSON)     │                    │ (No client-side exposure)
                            ▼                    ▼
                  ┌────────────────────────────────────────┐
                  │        Google Cloud Infrastructure     │
                  │   • Gemini 1.5 Pro / Flash (AI Engine) │
                  │   • Secret Manager (Secure Keys)       │
                  └────────────────────────────────────────┘
```

### Key Infrastructure Pillars
- **Frontend CDN**: Deployed securely on **Firebase Hosting** with zero API keys exposed to the client.
- **Serverless API**: A containerized FastAPI service running on **Google Cloud Run** in `asia-south1` with auto-scaling.
- **Secrets Management**: Live API keys are hosted in **Google Cloud Secret Manager** and injected into the backend container environment at runtime to eliminate security vulnerabilities.

---

## 🧠 How We Solved the Hackathon Points

### 1. The Proactive "Last-Minute Lifesaver" (Deadline Sentinel™)
- **Problem**: Conventional apps alarm you when a task is already overdue.
- **Solution**: The **Sentinel** continuously evaluates the effort required for pending tasks against your remaining free calendar blocks. If you have an 8-hour task due in 24 hours but only 3 hours of open calendar slots, it fires a warning alert *proactively* and offers one-click mitigation (e.g., rescheduling low-priority syncs to reclaim focus blocks).

### 2. Intelligent Task Prioritization & Scheduling
- **Problem**: Manual task sorting introduces cognitive friction.
- **Solution**: Integrates a **TaskSanitizer** that automatically parses natural language inputs, escapes malicious HTML inputs (data quality scoring), and imputes estimated completion hours using key terms (e.g., "report" $\to$ 6.0h) or Gemini reasoning.

### 3. Goal & Habit Tracking
- **Problem**: Goal progression lacks visibility and context.
- **Solution**: Visual progress rings with dynamic scaling track goal metrics in real-time, preventing text truncation. The **Cognitive Load card** evaluates task complexity to display your daily flow energy level (e.g., high load suggests deferring non-essential goals).

### 4. Multimodal Voice Integration (Voice Orb)
- **Problem**: Traditional voice assistants are slow, single-turn, and cannot be interrupted.
- **Solution**: A WebSocket-based **Gemini Voice Orb** interface that captures browser speech audio streams, routes them to the backend, and handles voice response generation with low latency. Features animated CSS waveforms that react to idle, compiling, listening, and warning states.

### 5. Automated Inbox Triage & Morning Brief
- **Problem**: E-mail backlogs drain daily productivity.
- **Solution**:
  - **Inbox Triage**: Analyzes simulated emails, extracts action items/commitments, and maps them to actual task creation.
  - **Morning Brief**: Fetches, compiles, and streams a personalized 4-section daily agenda on dashboard load using a skeleton loading state.

---

## 🛠️ Technology Stack
- **Frontend**: React 19, TypeScript, TailwindCSS, CSS Glassmorphism, Lucide Icons.
- **Backend**: Python 3.12, FastAPI, Uvicorn, Pytest.
- **AI/LLM**: Google Gemini 1.5 Pro / Flash, Google GenAI SDK.
- **CI/CD**: GitHub Actions (linting with `oxlint` + type-checking with `tsc` + Python checks with `ruff`).

---

## 🖥️ Local Setup & Verification

### 1. Prerequisites
- Python 3.12+
- Node.js 20+
- A Gemini API Key ([Get one free in Google AI Studio](https://aistudio.google.com/))

### 2. Backend Installation
```bash
cd backend
cp .env.template .env # Configure your GEMINI_API_KEY
pip install -r requirements.txt
python main.py
```
- API Endpoint: `http://localhost:8000`
- Swagger Documentation: `http://localhost:8000/docs`

### 3. Frontend Installation
```bash
cd frontend
npm install
npm run dev
```
- App Endpoint: `http://localhost:5173`

### 4. Running the Test Suite
Ensure formatting, quality, and API routing standards are met:
```bash
# Run backend lints and formatting
python -m ruff check backend/
python -m ruff format --check backend/

# Run Python API tests
python -m pytest backend/api_tests/ -v

# Run Frontend lint check
npx oxlint frontend/src/
```

---

*Built with ❤️ for the Vibe2Ship Hackathon 2026 by [@theNeuralHorizon](https://github.com/theNeuralHorizon)*
