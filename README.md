<div align="center">

<a href="https://mohan-1018.github.io/smart-ai-resume-analyzer-job-matcher/">
  <img src="assets/banner.svg" width="100%" alt="smart-ai-resume-analyzer-job-matcher banner" />
</a>

<br />
<a href="https://mohan-1018.github.io/smart-ai-resume-analyzer-job-matcher/"><img src="https://img.shields.io/badge/Launch_Live_Site-0891B2?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Launch Live Site" /></a>

</div>

---

# 🧠 Smart AI Resume Analyzer & Job Matcher

An AI-powered **Skill-Based Career Planning** platform combining a **React 19 + TypeScript** frontend with a **Java 17 Spring Boot 3.3** backend to analyze resumes, compute ATS scores, identify skill gaps, match jobs, and manage candidate applications.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![License: MIT](https://img.shields.io/badge/License-MIT-10B981?logo=opensourceinitiative&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)
![Java](https://img.shields.io/badge/Java-17-ED8B00?logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring_Boot-3.3.5-6DB33F?logo=springboot&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-Database-003B57?logo=sqlite&logoColor=white)
![Gemini](https://img.shields.io/badge/Google_Gemini-AI_Analysis-4285F4?logo=googlegemini&logoColor=white)

---

## ✨ Key Features

- **📄 Resume Parsing & ATS Scoring:** Extracts text via **Apache PDFBox** and computes ATS score, keyword coverage, strengths, and prioritized improvements (with deterministic fallback when no API key is configured).
- **🤖 Gemini AI Career Insights & Chat:** Server-side Google Gemini integration (`GeminiService.java`) with cooldown protection + interactive in-app AI career assistant.
- **💼 Skill-Based Job Matching:** Matches candidate profiles against job descriptions using weighted skill-category scoring and highlights skill gaps.
- **📋 Recruiter / Admin Panel & Candidate Tracker:** Manage job postings, view candidate applications, track stats, and send push notifications via **ntfy**.
- **🔐 JWT Authentication:** Role-based login & registration (`Candidate` / `Recruiter`) secured with Spring Security & JJWT (`0.12.5`).
- **📊 Visual Analytics & Templates:** Interactive dashboards powered by **Recharts** plus built-in resume templates.

---

## 📂 Project Structure

```text
smart-ai-resume-analyzer-job-matcher/
├── components/              # Dashboard, FileUploader, JobMatcher, AIChatBox, AdminPanel, ResumeTemplates
├── services/                # API client, PDF helper, Gemini, ntfy & application services
├── App.tsx                  # Main application root
├── types.ts                 # Shared TypeScript interfaces
├── backend/                 # Java 17 + Spring Boot 3.3.5 backend
│   ├── pom.xml              # Maven dependencies
│   ├── README.md            # Backend API reference
│   └── src/main/
│       ├── resources/
│       │   └── application.properties
│       └── java/com/smartresume/
│           ├── config/      # SecurityConfig, JwtAuthFilter, CorsConfig
│           ├── controller/  # Auth, Resume, Job, Candidate, Admin
│           ├── model/       # User, JobDescription, AnalysisResult, JobMatch, etc.
│           ├── repository/  # Spring Data JPA (SQLite)
│           ├── service/     # ResumeAnalysis, JobMatching, Gemini, PdfParsing, Ntfy
│           └── util/        # JwtUtil
├── nginx.conf
└── package.json
```

---

## 🚀 Getting Started

### 1. Run the Frontend (React + Vite)

```bash
git clone https://github.com/mohan-1018/smart-ai-resume-analyzer-job-matcher.git
cd smart-ai-resume-analyzer-job-matcher
npm install
npm run dev
```

Frontend dev server runs on `http://localhost:3000`.

### 2. Run the Java Spring Boot Backend

```bash
cd backend

# Optional: configure Gemini API key & custom JWT secret
# Windows PowerShell:
$env:GEMINI_API_KEY="your-gemini-api-key"
$env:JWT_SECRET="your-strong-256-bit-secret"

# Linux / macOS:
export GEMINI_API_KEY="your-gemini-api-key"
export JWT_SECRET="your-strong-256-bit-secret"

mvn spring-boot:run
```

Backend runs on `http://localhost:8080` and automatically initializes a local SQLite database (`smartresume.db`).

### Demo Accounts (from `backend/README.md`)

| Role | Username | Password |
| :--- | :--- | :--- |
| Candidate | `user` | `user123` |
| Recruiter | `admin` | `admin123` |

---

## 👤 Author

**Mohanram C** (`@mohan-1018`) — B.E. Electronics & Communication Engineering
