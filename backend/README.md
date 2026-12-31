# Smart-AI Resume Analyzer - Java Backend

This is the Java Spring Boot backend for the Smart-AI Resume Analyzer & Job Matcher platform. It provides:

- 🔐 **JWT-based Authentication** (Login & Registration)
- 📄 **Resume Analysis** (ATS scoring, keyword extraction) using Apache PDFBox
- 🤖 **Gemini AI Integration** for enhanced analysis
- 💼 **Job Matching** with intelligent skill-category scoring
- 📋 **Job Management** (CRUD operations for job postings)

## Requirements

- **Java 25+** (JDK)
- **Maven 3.6+**
- (Optional) **Gemini API key** for AI-enhanced analysis

## Running the Backend

```bash
cd backend

# Set your Gemini API key (optional, fallback to local analysis)
export GEMINI_API_KEY="your-gemini-api-key"   # Linux/Mac
# or
$env:GEMINI_API_KEY = "your-gemini-api-key"   # Windows PowerShell

# Build & Run
mvn spring-boot:run
```

The backend will start at **http://localhost:8080**

## Default Demo Accounts

| Role | Username | Password |
|------|----------|----------|
| Candidate | `user` | `user123` |
| Recruiter | `admin` | `admin123` |

## API Endpoints

### Authentication (`/api/auth`)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | Login with username/password |
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/verify` | Verify JWT token |

### Resume Analysis (`/api/resume`)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/resume/analyze` | Analyze resume text |
| POST | `/api/resume/analyze/pdf` | Upload & analyze PDF resume |
| POST | `/api/resume/analyze/ai` | Gemini AI-powered analysis |
| GET | `/api/resume/health` | Health check |

### Job Management (`/api/jobs`)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/jobs` | Get all job postings |
| POST | `/api/jobs` | Add a new job |
| PUT | `/api/jobs/{id}` | Update a job |
| DELETE | `/api/jobs/{id}` | Delete a job |
| POST | `/api/jobs/match` | Match resume to jobs |
| POST | `/api/jobs/match/ai` | Gemini AI job matching |

## Architecture

```
backend/
├── pom.xml                        # Maven configuration
└── src/main/
    ├── java/com/smartresume/
    │   ├── SmartResumeApplication.java   # Entry point
    │   ├── config/                       # Security & CORS
    │   │   ├── JwtAuthFilter.java
    │   │   ├── SecurityConfig.java
    │   │   └── CorsConfig.java
    │   ├── controller/                   # REST Controllers
    │   │   ├── AuthController.java
    │   │   ├── ResumeController.java
    │   │   └── JobController.java
    │   ├── model/                        # Data models
    │   │   ├── User.java
    │   │   ├── ResumeData.java
    │   │   ├── AnalysisResult.java
    │   │   ├── JobDescription.java
    │   │   ├── JobMatch.java
    │   │   └── ...
    │   ├── service/                      # Business logic
    │   │   ├── UserService.java
    │   │   ├── ResumeAnalysisService.java   # ATS scoring (ported from TS)
    │   │   ├── JobMatchingService.java      # Job matching (ported from TS)
    │   │   ├── PdfParsingService.java       # Apache PDFBox extraction
    │   │   └── GeminiService.java           # Gemini API integration
    │   └── util/
    │       └── JwtUtil.java                # JWT utilities
    └── resources/
        └── application.properties          # Configuration
```

## Notes

- The analysis and matching algorithms are **direct Java ports** of the original TypeScript logic in `services/geminiService.ts`, now running server-side for better performance.
- PDF parsing uses **Apache PDFBox 3.0** for robust text extraction.
- Authentication uses **JJWT** for stateless JWT tokens.
- Users are stored in-memory (a `CopyOnWriteArrayList`); swap in a database (PostgreSQL/MySQL) for production.

