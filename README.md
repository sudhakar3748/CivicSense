# Civic Complaint AI — Smart City Grievance & AI Resolution System

An AI-powered civic complaint management system designed to help citizens report public issues and help municipal officers process, prioritize, route, and verify resolution of those complaints efficiently.

---

## 🌟 Key Features

1. **Citizen Complaint Submission**:
   - Report issues with description, location (reverse geocoded with interactive map pin dropper), citizen info, and photographic evidence.
   - 1-Click quick presets for instant demonstration (Potholes, Broken Streetlights, Waste Overflow, Water Pipeline Ruptures).
2. **AI Complaint Classification**:
   - Automated NLP & visual understanding identifying categories: `Road/Pothole`, `Street Light`, `Waste Management`, `Water Supply`, `Drainage`, `Public Safety`.
3. **AI Severity & Dynamic Priority Scoring**:
   - Evaluates public safety risk, institutional proximity (schools, colleges, hospitals), and severity indicators.
   - Computes priority level (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`) and a continuous 0–100 priority score with transparent AI reasoning.
4. **Geospatial & Semantic Duplicate Detection**:
   - Calculates geographic proximity (Haversine formula) and semantic text overlap.
   - Automatically detects, warns, and clusters duplicate complaints (e.g. within 500m) to escalate priority and prevent redundant dispatch.
5. **Automated Department Routing**:
   - Routes complaints directly into municipal queues (`Roads Department`, `Sanitation`, `Electrical`, `Water`, `Drainage`).
6. **Complaint Tracking & Status Timeline**:
   - Unique Complaint IDs (`CMP-1048`).
   - Closed-loop lifecycle: `Submitted` ➔ `AI Verified` ➔ `Assigned` ➔ `In Progress` ➔ `Resolved`.
7. **Municipal Officer Dashboard**:
   - Real-time KPI counters (Total, Pending, Active, Resolved, Critical Risk, Resolution Rate).
   - Interactive GIS City Map with priority-coded markers.
   - Comprehensive AI Dossier inspection with risk factor breakdown and linked duplicate clusters.
8. **AI Resolution Verification**:
   - Officers submit resolution evidence (after-repair photos & remarks).
   - AI analyzes before & after evidence to compute resolution verification confidence (e.g. 92%) before closing the ticket.
9. **Automated Citizen Notifications**:
   - In-app alerts, simulated SMS/WhatsApp push notifications with repair verification details.
10. **8-Step Guided Hackathon Demo Mode**:
    - Built-in presentation stepper that walks judges through the complete closed-loop lifecycle from Citizen Submission to AI Verification in 8 animated steps.

---

## 🚀 Quick Start

### 1. Prerequisites
- Node.js (v18+) and npm

### 2. Installation
```bash
npm install
```

### 3. Run Application
```bash
npm start
```
The server will start on **http://localhost:3000** (or whatever port is specified via `$PORT`).

### 4. Run Automated Tests
```bash
npm test
```

### 5. Instant Public Shareable Link (Cloudflare Tunnel)
To share the live prototype with anyone worldwide on their mobile or laptop without deploying:
```bash
cloudflared tunnel --protocol http2 --url http://localhost:3000
```
This generates a live public HTTPS URL (e.g. `https://xxxx.trycloudflare.com`) accessible from anywhere with zero passwords or splash screens.

---

## 🚢 Ready to Deploy (Cloud & Containers)

The application includes production deployment configurations out-of-the-box:

### Option A: Docker Container
Build and run the lightweight production container:
```bash
# Build Docker image
docker build -t civic-complaint-ai .

# Run container on port 3000
docker run -d -p 3000:3000 --name civic-app civic-complaint-ai
```
Test healthcheck: `curl http://localhost:3000/health`

### Option B: Deploy to Render (1-Click)
1. Push this repository to GitHub.
2. In [Render Dashboard](https://dashboard.render.com/), choose **New + Blueprint** or **New Web Service**.
3. Render will automatically detect `render.yaml` and deploy with zero configuration!

### Option C: Deploy to Railway / Heroku
The included `Procfile` (`web: node server.js`) enables instant deployment to Railway and Heroku:
- Port is automatically bound via `process.env.PORT`.
- Host is bound to `0.0.0.0` for container routing.
- Healthcheck endpoint is available at `/health`.

---

## ⚡ Real-Time AI Keystroke Analysis

As a citizen types their complaint, the system executes real-time evaluation with zero perceived lag:
- **Instant Classification**: Categorizes issue into Road/Pothole, Street Light, Waste Management, Water Supply, Drainage, or Public Safety.
- **Dynamic Priority Gauge**: Animated 0–100 risk score meter with color-shifting thresholds (Blue ➔ Yellow ➔ Orange ➔ Red).
- **Hazard Keyword Chips**: Real-time extraction tags highlighting risk signals (`"crater"`, `"bikes fallen"`, `"college gate"`, etc.).
- **Automated Routing & SLA**: Calculates target municipal department and response SLA window (`< 4 hrs`, `< 24 hrs`, `< 48 hrs`).
- **Proximity Duplicate Alert**: Instantly checks if an active ticket exists within 500m.

---

## 📡 REST API Reference

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/complaints` | Create a new civic complaint and execute AI pipeline |
| `GET` | `/api/complaints` | Query complaints with filters (`status`, `category`, `priority`, `department`, `search`) |
| `GET` | `/api/complaints/:id` | Fetch complaint by ID with full timeline, duplicates, and resolution data |
| `PATCH` | `/api/complaints/:id/status` | Update complaint status (`Assigned`, `In Progress`) |
| `POST` | `/api/complaints/:id/resolve` | Submit after-repair evidence and trigger AI Resolution Verification |
| `POST` | `/api/ai/analyze` | Standalone AI analysis endpoint (NLP classification, severity, scoring) |
| `POST` | `/api/ai/verify-resolution` | Standalone AI resolution verification endpoint |
| `GET` | `/api/dashboard/stats` | Retrieve aggregated dashboard KPIs, category and department stats |
| `POST` | `/api/demo/seed` | Reset database to pristine demo dataset |

---

## 🎯 Recommended Hackathon Demo Scenario

Follow the built-in **8-Step Guided Demo** banner on `http://localhost:3000`:
1. **Citizen Submits**: "There is a huge pothole outside the college gate. Several bikes have fallen here." with pothole photo.
2. **AI Analyzes**: Category: `Road/Pothole` | Severity: `HIGH` | Priority Score: `87/100` | Confidence: `94%`.
3. **Department Routing**: Auto-routed to `Roads Department`.
4. **Ticket Generated**: Clustered with existing report `CMP-1045` to form `CMP-1048`.
5. **Officer Dashboard**: Officer reviews ticket on GIS map and inspects AI risk breakdown.
6. **Officer Resolves**: Officer uploads after-repair asphalt photo and submits remarks.
7. **AI Verifies**: AI verifies repair completion with **92% confidence**.
8. **Citizen Notified**: Citizen receives verified resolution notification.
