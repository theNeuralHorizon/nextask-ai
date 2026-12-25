# NexTask — Proactive AI Productivity Companion
## Vibe2Ship Hackathon — Implementation Plan

> **Deadline:** June 29, 2026 @ 2:00 PM IST  
> **Time Remaining:** ~4.5 days (starting June 25)  
> **Problem Statement:** #1 — AI-Powered Productivity Companion  
> **Prize Target:** 🥇 ₹1,00,000 First Place

---

## Open Questions

> [!IMPORTANT]
> Before building, answer these to lock-in scope:
> 1. Do you have a Google Cloud project already set up with billing enabled?
> 2. Do you want OAuth with Google (to connect Gmail/Google Calendar), or demo-mode with mock data?
> 3. Solo submission or team? (affects how aggressively we parallelize tasks)
> 4. Do you want a mobile PWA or strictly desktop web app?

---

## 1. The Winning Product Concept: "NexTask"

**Tagline:** *"Your AI Chief of Staff — working 24/7 so you don't have to."*

NexTask is a **proactive AI productivity companion** that doesn't wait to be asked. It autonomously monitors your calendar, emails, tasks, and deadlines — and intervenes *before* things go wrong. Think of it as the difference between a smoke detector (reactive) and a fire-prevention AI that predicts and neutralizes fire risks (proactive).

### Why This Concept Wins
- **Directly satisfies all 5 problem statement requirements:** task prioritization, automated scheduling, goal tracking, voice integration, last-minute lifesaver
- **Maximum tech stack depth:** Gemini 1.5 Pro + Live API + Cloud Run + Cloud Tasks + Firestore + Secret Manager
- **Cinematic demo potential:** Voice barge-in, real-time notifications, single-tap approvals — judges will be wowed

---

## 2. Core Features (MVP-Scoped for 4.5 Days)

### Feature 1: 🧠 Proactive Deadline Sentinel *(Killer Feature)*
The system calculates *effort required* vs *time available* for each task. When a collision is detected, NexTask proactively intervenes — not when the deadline hits, but days before.

**User Experience:**
> "⚠️ NexTask Alert: Your 'Product Demo' deadline (Friday) requires ~6 hours of work, but your calendar only has 3 hours free. I've identified 2 reschedulable meetings. Approve to reclaim time?"

### Feature 2: 🎙️ Gemini Live Voice Interface
A persistent voice companion powered by the **Gemini Live API**. Supports:
- Barge-in interruptions ("Stop — schedule the meeting for 3 PM instead")
- Affective dialog (tone adjusts to user stress level)
- Hands-free operation (commuter/field-worker mode)

### Feature 3: ⚡ Smart Inbox Triage
Autonomously scans Gmail (via OAuth + Google API). Extracts commitments, deadlines, and action items from emails using Gemini function calling. Surfaces only what matters.

### Feature 4: 📅 Intelligent Scheduling Engine
- Cross-references task effort against calendar availability
- Detects double-bookings, back-to-back marathons, focus-time starvation
- Proposes optimized schedule rearrangements with one-tap approval

### Feature 5: 🎯 Goal & Habit Tracker
- User sets goals ("Ship feature X by Wednesday")
- NexTask breaks them into micro-tasks and tracks completion
- Daily morning brief delivered via voice or notification

### Feature 6: 🔔 Proactive Notification System
Cloud Tasks-powered deferred webhooks that fire at exactly the right moment — not when the deadline hits, but with enough lead time to actually *do something*.

---

## 3. Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                    FRONTEND (PWA)                        │
│  React + Vite │ WebSocket → Gemini Live API              │
│  - Dashboard  │ - Voice interface                        │
│  - Task board │ - Notification center                    │
│  - Goals view │ - Single-tap approvals                   │
└──────────────────────┬──────────────────────────────────┘
                       │ HTTPS (secure proxy)
┌──────────────────────▼──────────────────────────────────┐
│              BACKEND API (Cloud Run)                     │
│  Python FastAPI │ Google ADK / Antigravity SDK           │
│  - Auth proxy (never exposes API keys to frontend)       │
│  - Agent orchestrator                                    │
│  - MCP servers for Gmail, Calendar, Tasks                │
│  - Cloud Tasks scheduler                                 │
└──────┬──────────────────────────┬───────────────────────┘
       │                          │
┌──────▼──────┐         ┌─────────▼────────────┐
│  Gemini API │         │   Google Cloud Tasks  │
│  1.5 Pro    │         │  (deferred triggers)  │
│  Live API   │         └──────────────────────┘
│  Function   │
│  Calling    │         ┌──────────────────────┐
└─────────────┘         │   Cloud Firestore    │
                        │  (user profiles,     │
                        │   memory, tasks)     │
                        └──────────────────────┘
                                  │
                        ┌─────────▼────────────┐
                        │  Secret Manager      │
                        │  (API keys NEVER     │
                        │   in frontend)       │
                        └──────────────────────┘
```

---

## 4. Technology Stack (Maximum Jury Points)

| Layer | Technology | Why It Wins |
|-------|-----------|-------------|
| Core AI | **Gemini 1.5 Pro** | 2M token context, native function calling |
| Voice | **Gemini Live API** | Real-time bidirectional audio, barge-in |
| Agent Runtime | **Google ADK** (Agent Development Kit) | Multi-agent orchestration, subagent delegation |
| Backend | **Python FastAPI** on **Cloud Run** | Serverless, auto-scales, containerized |
| Async Triggers | **Google Cloud Tasks** | Deferred proactive notifications |
| Database | **Google Cloud Firestore** | Serverless NoSQL, real-time sync |
| Secrets | **Google Secret Manager** | Zero API keys in frontend (jury differentiator) |
| Dev Environment | **Antigravity SDK** | Explicitly requested by hackathon |
| Frontend | **React + Vite** (PWA) | Fast, installable, mobile-capable |
| External APIs | **Gmail API, Google Calendar API** | Deep Workspace integration |

---

## 5. File & Folder Structure

```
nextask/
├── backend/
│   ├── main.py                    # FastAPI app entry
│   ├── agents/
│   │   ├── orchestrator.py        # Master ADK agent
│   │   ├── deadline_sentinel.py   # Proactive deadline checker
│   │   ├── inbox_triage.py        # Gmail autonomous scanner
│   │   ├── meeting_briefer.py     # Pre-meeting context builder
│   │   └── habit_tracker.py       # Goal/habit monitoring
│   ├── tools/
│   │   ├── calendar_tools.py      # Google Calendar API functions
│   │   ├── gmail_tools.py         # Gmail API functions
│   │   ├── tasks_tools.py         # Cloud Tasks scheduling
│   │   └── firestore_tools.py     # Persistence layer
│   ├── mcp/
│   │   └── workspace_mcp.py       # MCP server for Workspace APIs
│   ├── voice/
│   │   └── live_api_handler.py    # Gemini Live API WebSocket bridge
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── pages/
│   │   │   ├── Dashboard.tsx      # Main command center
│   │   │   ├── Tasks.tsx          # Task board
│   │   │   ├── Goals.tsx          # Goal tracker
│   │   │   └── Settings.tsx
│   │   ├── components/
│   │   │   ├── VoiceOrb.tsx       # Live API voice interface
│   │   │   ├── ProactiveAlert.tsx # Approval cards
│   │   │   ├── TaskCard.tsx
│   │   │   └── DailyBrief.tsx
│   │   └── hooks/
│   │       ├── useVoice.ts        # WebSocket + Live API hook
│   │       └── useAgent.ts        # Backend agent hook
│   └── vite.config.ts
├── cloud-tasks/
│   └── trigger_handler.py         # Deferred webhook processor
├── deploy/
│   ├── cloudbuild.yaml
│   └── cloud-run.yaml
└── docs/
    └── google-doc-submission.md   # Public submission document
```

---

## 6. Sprint Schedule (June 25–29)

### 🗓️ Day 1 — June 25: Foundation & Skeleton
**Goal:** Everything runs locally, auth works, skeleton UI visible

**Morning (6 AM – 12 PM):**
- [ ] Set up Google Cloud project, enable APIs (Gemini, Calendar, Gmail, Cloud Tasks, Firestore, Secret Manager)
- [ ] Configure OAuth 2.0 for Google Workspace access
- [ ] Initialize FastAPI backend with health check endpoint
- [ ] Set up Firestore collections (users, tasks, goals, memories)
- [ ] Store all secrets in Secret Manager (NEVER in code)

**Afternoon (12 PM – 6 PM):**
- [ ] Initialize React + Vite frontend with shadcn/ui components
- [ ] Build dashboard skeleton (sidebar, main panel, notification tray)
- [ ] Implement secure proxy route: frontend → backend → Gemini API
- [ ] Basic Gemini 1.5 Pro chat integration (text only, testing function calling)
- [ ] Deploy backend to Cloud Run (first deployment, CI/CD baseline)

**Evening (6 PM – 11 PM):**
- [ ] Implement Gmail OAuth + inbox fetching tool
- [ ] Implement Google Calendar read/write tools
- [ ] Test function calling: "Create calendar event for tomorrow 3 PM"
- [ ] Basic task creation from natural language working end-to-end

---

### 🗓️ Day 2 — June 26: Core Intelligence
**Goal:** Proactive features working, deadline sentinel operational

**Morning:**
- [ ] Build `deadline_sentinel.py` — the crown jewel
  - Parse all tasks + deadlines from Firestore
  - Fetch calendar events for next 7 days
  - Calculate effort-vs-availability gap
  - Trigger Cloud Tasks webhook when failure threshold crossed
- [ ] Implement Cloud Tasks queue + deferred notification endpoint
- [ ] Test full proactive flow: add task → sentinel calculates → fires alert at right time

**Afternoon:**
- [ ] Build `inbox_triage.py` subagent
  - Fetch last 24h emails
  - Gemini extracts commitments + deadlines using structured output
  - Auto-creates tasks in Firestore
- [ ] Build ProactiveAlert component in frontend
  - Full-screen card: "I found a conflict. Approve?" with Accept/Dismiss
  - Single-tap approval triggers backend action

**Evening:**
- [ ] Build goal tracker — user defines goals, NexTask breaks into subtasks
- [ ] Add "daily brief" generation (Gemini RAG over user's context)
- [ ] Connect daily brief to morning Cloud Tasks trigger (fires at 7 AM user timezone)

---

### 🗓️ Day 3 — June 27: Voice Interface (WOW Factor)
**Goal:** Gemini Live API voice working with barge-in

**Morning:**
- [ ] Implement `live_api_handler.py` — WebSocket bridge to Gemini Live API
  - Handle bidirectional audio stream
  - Register all tool functions for async function calling
  - Implement scheduling policies (WHEN_IDLE, INTERRUPT, SILENT)
- [ ] Build `VoiceOrb.tsx` — animated voice UI component
  - Pulsing orb animation when listening
  - Waveform visualization when AI speaking
  - Barge-in button

**Afternoon:**
- [ ] Wire voice to all backend tools (calendar read/write, task create, email send)
- [ ] Implement INTERRUPT policy for urgent alerts during voice sessions
- [ ] Test: "Book a meeting with Priya tomorrow" → voice executes → confirms back
- [ ] Test barge-in: user interrupts mid-sentence, AI responds to new command

**Evening:**
- [ ] Implement geolocation-aware traffic alert (if PWA, use browser geolocation API)
- [ ] Test: simulate user "late" → AI proactively says "You're running behind for your 3 PM call"
- [ ] Polish voice UX: affective responses, empathetic tone

---

### 🗓️ Day 4 — June 28: Polish, Security & Demo Prep
**Goal:** Production-grade, demo-ready, deployed

**Morning:**
- [ ] Full security audit:
  - Verify ZERO API keys in any frontend code
  - Secret Manager integration verified
  - All Gemini calls go through backend proxy ONLY
  - Rate limiting middleware on FastAPI
  - Input sanitization on all user-facing endpoints
- [ ] Error handling + graceful degradation everywhere
- [ ] Loading states, skeleton screens, empty states in frontend

**Afternoon:**
- [ ] Premium UI polish:
  - Dark mode glassmorphism design system
  - Micro-animations on cards, alerts, transitions
  - Responsive layout (mobile-ready)
  - Premium typography (Inter/Outfit from Google Fonts)
- [ ] Record demo video (3-minute walkthrough of all features)
- [ ] Write Google Doc submission (technical manifesto)

**Evening:**
- [ ] Final Cloud Run deployment with production environment variables
- [ ] Load test (verify it doesn't crash on demo day)
- [ ] Create public GitHub repo with clean README
- [ ] Prep 5-minute live pitch for jury finale

---

### 🗓️ Day 5 — June 29: Submission Day
**Goal:** Submit before 2:00 PM IST with everything verified

**Morning (6 AM – 11 AM):**
- [ ] Final end-to-end smoke test on production deployment
- [ ] Verify Google Doc link is public and comprehensive
- [ ] Verify GitHub repo is public with full commit history
- [ ] Double-check Cloud Run URL is live and accessible
- [ ] Submit on BlockseBlock platform (**before noon to avoid last-minute issues**)

---

## 7. Proactive Features: Technical Deep-Dive

### The Deadline Sentinel Algorithm
```python
# Pseudo-code for the crown jewel feature
async def analyze_deadline_risk(user_id: str):
    tasks = await firestore.get_tasks(user_id, status="pending")
    calendar_events = await calendar_api.get_events(next_7_days)
    user_profile = await firestore.get_user_profile(user_id)
    
    for task in tasks:
        required_hours = await gemini.estimate_effort(task, user_profile.history)
        available_hours = calculate_free_blocks(calendar_events, task.deadline)
        
        if available_hours < required_hours * 0.8:  # 80% threshold
            risk_score = (required_hours - available_hours) / required_hours
            
            if risk_score > 0.3:  # 30% deficit = ALERT
                # Schedule proactive notification NOW, not at deadline
                await cloud_tasks.schedule_notification(
                    user_id=user_id,
                    message=await gemini.draft_intervention(task, risk_score),
                    proposed_actions=await gemini.suggest_rescheduling(calendar_events),
                    deliver_in=minutes=5  # Immediate alert
                )
```

### Async Voice Function Calling Pattern
```python
# Async function calling with scheduling policies
tools = [
    Tool(name="create_calendar_event", scheduling_policy="WHEN_IDLE"),
    Tool(name="send_email", scheduling_policy="WHEN_IDLE"),
    Tool(name="urgent_alert", scheduling_policy="INTERRUPT"),  # Traffic alert
    Tool(name="background_sync", scheduling_policy="SILENT"),
]
```

---

## 8. Security Architecture (Jury Differentiator)

> [!CAUTION]
> Exposing any `AIza...` key in frontend code = **immediate disqualification signal** to expert jury

### The Secure Proxy Pattern
```
Frontend (React)  →  Backend (Cloud Run)  →  Gemini API
     ↑                      ↑
 No API keys          Keys from Secret Manager
```

### Implementation Checklist
- [ ] `GEMINI_API_KEY` stored ONLY in Google Secret Manager
- [ ] Backend fetches key at runtime: `secretmanager.access_secret_version(...)`
- [ ] Frontend never sees any credential — only talks to `/api/...` endpoints
- [ ] Google OAuth tokens stored server-side in encrypted Firestore documents
- [ ] Rate limiting: 100 req/min per user with sliding window
- [ ] Input validation with Pydantic models on all endpoints
- [ ] CORS configured to only allow your Cloud Run domain

---

## 9. Google Doc Submission Outline

> [!IMPORTANT]
> This document is the primary lens through which judges understand your work. Write it with the same rigor as the code.

**Structure:**
1. **Problem & Vision** — What NexTask solves and why it matters
2. **The Proactive Advantage** — Reactive vs. Proactive architecture comparison
3. **Feature Breakdown** — Each feature mapped to problem statement requirements
4. **Google Technology Usage** (be exhaustive):
   - Gemini 1.5 Pro (reasoning + function calling)
   - Gemini Live API (voice + barge-in)
   - Google ADK (multi-agent orchestration)
   - Google Cloud Run (serverless backend)
   - Google Cloud Tasks (proactive scheduling)
   - Google Cloud Firestore (persistent memory)
   - Google Secret Manager (enterprise security)
   - Google Calendar API + Gmail API (Workspace integration)
   - Antigravity SDK (development environment)
5. **Architecture Diagram** — embed a clean system diagram
6. **Security Architecture** — explicitly describe the proxy pattern
7. **Live Demo Link** — Cloud Run URL
8. **GitHub Repository** — public link

---

## 10. Jury Scoring Alignment

| Evaluation Criterion | NexTask's Answer | Score Potential |
|---------------------|-----------------|-----------------|
| **Product Thinking** | Predictive failure detection — a genuinely novel use of AI beyond chat | ⭐⭐⭐⭐⭐ |
| **Technical Execution** | Async function calling, WebSocket Live API, Cloud Tasks — zero blocking calls | ⭐⭐⭐⭐⭐ |
| **Google Ecosystem Depth** | 8+ Google services integrated structurally, not superficially | ⭐⭐⭐⭐⭐ |
| **Security & Enterprise Readiness** | Secret Manager proxy, no exposed keys, rate limiting | ⭐⭐⭐⭐⭐ |
| **The "Vibe" (UX/Demo)** | Voice barge-in, glassmorphism UI, single-tap approvals | ⭐⭐⭐⭐⭐ |

---

## 11. Pitch Narrative for Jury Finale (Top 10)

> "Every productivity app promises to save you time. NexTask is different — it doesn't wait for you to open it. Right now, while you're in this room, it's analyzing your calendar for next week, detecting that you have a project deadline on Friday with zero focus blocks available, and it's about to suggest moving a Tuesday internal sync to create that time. It's not a tool you use. It's a colleague you trust.
>
> We built this on Gemini 1.5 Pro's 2-million-token context window — feeding it your entire productivity history so it knows that *you* take 6 hours to write a financial report, not 2. Cloud Tasks powers deferred alerts that fire with surgical precision days before failure. And the Gemini Live API means you can interrupt it mid-sentence to say 'skip that, just book the meeting' — and it does."

---

## 12. Risk Mitigation

| Risk | Mitigation |
|------|-----------|
| Gemini Live API setup complexity | Start Day 3 with a minimal audio test; fall back to text+TTS if needed |
| OAuth scope issues with Gmail/Calendar | Test OAuth flow end-to-end on Day 1; use test users initially |
| Cloud Run cold starts | Set minimum instances to 1 for demo day |
| Running out of Gemini API quota | Monitor usage in AI Studio; use Flash for background tasks, Pro only for critical reasoning |
| Feature creep | Ruthlessly cut to the 4 MVP features if behind schedule; depth > breadth |

---

## 13. Submission Checklist

- [ ] Live URL on **Google Cloud Run** (not Heroku, not Vercel)
- [ ] **Public GitHub repo** with meaningful commit history
- [ ] **Public Google Doc** covering all required sections (see Section 9)
- [ ] Submitted on **BlockseBlock platform** before June 29 @ 2:00 PM IST
- [ ] Problem Statement 1 explicitly identified in submission
- [ ] Zero API keys in any client-side code
- [ ] Demo video recorded (3 minutes max, showing proactive alert flow)
