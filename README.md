# NexTask — Proactive AI Productivity Companion

> 🏆 **Vibe2Ship Hackathon 2026 — Winner Submission for Problem Statement #1**  
> *A production-grade, proactive AI agent ecosystem built with React 19, FastAPI, and Google Gemini 3.5 Flash-Lite, deployed securely on Google Cloud.*

[![Vite Build](https://img.shields.io/badge/Vite-8.0-646CFF?logo=vite)](https://vite.dev)
[![React](https://img.shields.io/badge/React-19.0-61DAFB?logo=react)](https://react.dev)
[![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi)](https://fastapi.tiangolo.com)
[![Google Gemini](https://img.shields.io/badge/Gemini_AI-3.5_Flash--Lite-4285F4?logo=google)](https://ai.google.dev)
[![Cloud Run](https://img.shields.io/badge/Cloud_Run-asia--south1-4285F4?logo=googlecloud)](https://cloud.google.com/run)

---

### 🔗 Deployed Web Application
- **Frontend App (Vite + React)**: [https://vibe2ship-500419-e149a.web.app](https://vibe2ship-500419-e149a.web.app)
- **Backend API Docs (Swagger)**: [https://nextask-backend-hbjzgyajtq-el.a.run.app/docs](https://nextask-backend-hbjzgyajtq-el.a.run.app/docs)

---

![The dashboard after booking focus time for a task at risk: the brief, today's timeline with the new focus block, and the inbox](docs/dashboard.png)

*Demo data, running without a Gemini key.*

---

## ✨ The Hackathon Mandate & Our Paradigm Shift
**Vibe2Ship Problem Statement #1** tasks developers with engineering an **AI-powered productivity companion** featuring intelligent task prioritization, automated scheduling, goal tracking, multimodal voice integration, and proactive "last-minute lifesaver" functionality to prevent operational failures before they manifest.

Traditional task managers are **reactive**—they require constant user inputs and only remind you *after* a deadline is missed. **NexTask** shifts this paradigm by executing **autonomous background agents** that evaluate your workload density and preemptively step in to protect your focus.

### Legacy Utilities vs. NexTask AI Companion
| Dimension | Traditional Productivity Apps | NexTask AI Companion |
|---|---|---|
| **Scheduling** | Static calendar events; user must manually check for slot conflicts. | **Proactive Calendar Audits**: Scans load density and blocks deep-work focus time. |
| **Deadlines** | Basic notification triggers at the exact due time. | **Deadline Sentinel™**: Calculates tasks effort requirements and warns of shortages. |
| **Communication** | User must copy-paste emails to build a task checklist. | **Inbox Triage Agent**: Extracts actionable commitments from mail and populates tasks. |
| **Interaction** | Mouse, keyboard, and heavy screen-focused inputs. | **Gemini Voice Orb**: Multi-turn, real-time voice command processing. |
| **Cognitive Load** | Cluttered dashboards causing executive distraction. | **Energy Flow Meter**: Evaluates task weights and structures focus recommendations. |

---

## 🏗️ System Architecture
NexTask uses a serverless, decoupled architecture deployed on **Google Cloud** to guarantee enterprise-grade security and low-latency execution.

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
                  │   • Gemini 3.5 Flash-Lite (AI Engine)  │
                  │   • Secret Manager (Secure Keys)       │
                  └────────────────────────────────────────┘
```

### Key Security & Infrastructure Design
> [!IMPORTANT]
> **No Frontend API Keys (Vulnerability Prevention)**: In rapid hackathon settings, credentials are often leaked in client scripts. NexTask prevents key leakage by hosting API keys securely in **Google Cloud Secret Manager**. All AI interactions run through the FastAPI backend container on **Cloud Run** (`asia-south1`), acting as a secure proxy.

---

## 🧠 Core Agent Ecosystem (Hackathon Feature Answers)

### 1. The Proactive "Last-Minute Lifesaver" (Deadline Sentinel™)
- **Mathematical Risk Evaluator**: The Sentinel monitors your task list in the background. It evaluates tasks based on:
  $$\text{Hours Until Due} < 0 \implies \text{Overdue Alert (Critical Red)}$$
  $$\text{Hours Until Due} < 24\text{h} \land \text{Estimated Hours} \ge 3\text{h} \implies \text{Deadline Crunch (Warning Yellow)}$$
- **Dynamic Mitigation**: When a crunch is detected, one click books the task's hours into free time before its deadline, in the calendar inside NexTask. It does not write to Google Calendar.

### 2. Automated Inbox Triage Agent
- **Commitment Extraction**: A dedicated agent scans email content, utilizes Gemini structured JSON models to analyze commitments, generates a data card with colored initials avatars, and automatically imports email commitments as active tasks in the dashboard.

### 3. Asynchronous Morning Brief Compiler
- **Instant Mounting**: On page mount, NexTask fetches the brief asynchronously in the background. Rather than blocking the dashboard layout, it renders a custom **3-line pulsing skeleton loader** while compiling the day's tasks, goals, and at-risk events.

### 4. WebSocket Voice Companion (Voice Orb)
- **Ambient Voice Stream**: Bridges the browser Web Speech API to the Gemini voice agent over real-time WebSockets.
- **Orb Animation Keyframes**: High-end visual transitions reflect agent cycles:
  - `Standby (Blue breathing pulse)`: Normal monitoring.
  - `Active (Fast green pulse)`: Running background analyses.
  - `Listening (Cyan ripples)`: Expanding concentric wave rings.
  - `Warning (Critical red pulse)`: Alerts detected.

### 5. Task List Priority & Entrance Micro-Animations
- **Visual Urgency**: Overdue tasks render custom status labels (e.g., `<12h late` in amber, `>12h late` in red).
- **Hover Interactions**: Hovering over any task card smoothly fades in a `▶ Focus` button to launch deep-work sessions. All cards load using staggered slide-in transitions for premium aesthetics.

---

## 🛠️ Technology Stack
- **Frontend**: React 19, TypeScript, Vite 8, CSS Glassmorphism, TailwindCSS.
- **Backend**: Python 3.12, FastAPI, Uvicorn, Pytest.
- **AI/LLM**: Google Gemini 3.5 Flash-Lite, Google GenAI SDK. Set `GEMINI_MODEL` to use another model.
- **CI/CD**: GitHub Actions (formatting with `ruff`, lints with `oxlint`, type-checking with `tsc`).

---

## 🖥️ Local Setup & Verification

### 1. Prerequisites
- Python 3.12+
- Node.js 22+
- Optional: a Gemini API Key. Without one the app runs on demo data with simpler replies, and voice is off ([Get one free in Google AI Studio](https://aistudio.google.com/))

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
Verify that all unit tests, linters, and type checking pass successfully:
```bash
# Run backend lints and formatting
python -m ruff check backend/
python -m ruff format --check backend/

# Run Python API tests
python -m pytest backend/api_tests/ -v

# Run Frontend lint check, tests and type check
cd frontend
npm run lint
npm test
npm run build
```

---

*Built with ❤️ for the Vibe2Ship Hackathon 2026 by [@theNeuralHorizon](https://github.com/theNeuralHorizon)*
