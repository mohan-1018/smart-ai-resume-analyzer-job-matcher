package com.smartresume.controller;

import com.smartresume.model.JobDescription;
import com.smartresume.model.JobMatch;
import com.smartresume.repository.JobRepository;
import com.smartresume.service.GeminiService;
import com.smartresume.service.JobMatchingService;
import com.smartresume.service.RealJobService;
import jakarta.annotation.PostConstruct;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/jobs")
public class JobController {

    private final JobMatchingService matchingService;
    private final GeminiService geminiService;
    private final RealJobService realJobService;
    private final JobRepository jobRepository;

    public JobController(JobMatchingService matchingService,
                         GeminiService geminiService,
                         RealJobService realJobService,
                         JobRepository jobRepository) {
        this.matchingService = matchingService;
        this.geminiService = geminiService;
        this.realJobService = realJobService;
        this.jobRepository = jobRepository;
    }

    @PostConstruct
    public void seedJobsIfEmpty() {
        if (jobRepository.count() == 0) {
            List<JobDescription> initialJobs = matchingService.getInitialJobs();
            for (JobDescription job : initialJobs) {
                jobRepository.save(job);
            }
        }
    }

    /**
     * GET /api/jobs - Get all jobs stored in SQLite
     */
    @GetMapping
    public ResponseEntity<List<JobDescription>> getAllJobs() {
        return ResponseEntity.ok(jobRepository.findAll());
    }

    /**
     * POST /api/jobs - Add a new job
     */
    @PostMapping
    public ResponseEntity<?> addJob(@RequestBody JobDescription job) {
        if (job.getId() == null || job.getId().isEmpty()) {
            job.setId(UUID.randomUUID().toString());
        }
        JobDescription saved = jobRepository.save(job);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    /**
     * PUT /api/jobs/{id} - Update an existing job
     */
    @PutMapping("/{id}")
    public ResponseEntity<?> updateJob(@PathVariable String id, @RequestBody JobDescription updatedJob) {
        if (!jobRepository.existsById(id)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("error", "Job not found with id: " + id));
        }
        updatedJob.setId(id);
        JobDescription saved = jobRepository.save(updatedJob);
        return ResponseEntity.ok(saved);
    }

    /**
     * DELETE /api/jobs/{id} - Delete a job
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteJob(@PathVariable String id) {
        if (jobRepository.existsById(id)) {
            jobRepository.deleteById(id);
            return ResponseEntity.ok(Map.of("message", "Job deleted successfully"));
        }
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
            .body(Map.of("error", "Job not found with id: " + id));
    }

    /**
     * POST /api/jobs/match - Match candidate resume text against all jobs in SQLite
     */
    @PostMapping("/match")
    public ResponseEntity<?> matchJobs(@RequestBody Map<String, String> body) {
        try {
            String resumeText = body.get("resumeText");
            if (resumeText == null || resumeText.trim().isEmpty()) {
                return ResponseEntity.badRequest()
                    .body(Map.of("error", "No resume text provided"));
            }

            List<JobDescription> allJobs = jobRepository.findAll();
            List<JobMatch> matches = matchingService.matchJobs(resumeText, allJobs);
            return ResponseEntity.ok(matches);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("error", "Job matching failed: " + e.getMessage()));
        }
    }

    /**
     * POST /api/jobs/match/real - Match resume against REAL live jobs
     */
    @PostMapping("/match/real")
    public ResponseEntity<?> matchRealJobs(@RequestBody Map<String, String> body) {
        try {
            String resumeText = body.get("resumeText");
            if (resumeText == null || resumeText.trim().isEmpty()) {
                return ResponseEntity.badRequest()
                    .body(Map.of("error", "No resume text provided"));
            }

            List<JobDescription> realJobs = realJobService.fetchRealJobs();
            if (realJobs == null || realJobs.isEmpty()) {
                return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("error", "Could not fetch live jobs right now. Please try again later."));
            }

            List<JobMatch> matches = matchingService.matchJobs(resumeText, realJobs);
            return ResponseEntity.ok(matches);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("error", "Real job matching failed: " + e.getMessage()));
        }
    }

    /**
     * POST /api/jobs/match/ai - Match using Gemini AI
     */
    @PostMapping("/match/ai")
    public ResponseEntity<?> matchJobsWithAI(@RequestBody Map<String, String> body) {
        try {
            String resumeText = body.get("resumeText");
            if (resumeText == null || resumeText.trim().isEmpty()) {
                return ResponseEntity.badRequest()
                    .body(Map.of("error", "No resume text provided"));
            }

            List<JobDescription> allJobs = jobRepository.findAll();

            try {
                String prompt = "Given this resume text and available jobs, calculate match percentages. " +
                    "Consider skills, experience, and role relevance. " +
                    "Return a JSON array of matches with job details, matchPercentage (0-100), and reasoning.\n\n" +
                    "Resume:\n" + resumeText + "\n\nJobs:\n" + allJobs;
                
                String aiResponse = geminiService.callGemini(prompt);
                try {
                    String cleaned = aiResponse.replaceAll("```json", "").replaceAll("```", "").trim();
                    com.google.gson.Gson gson = new com.google.gson.Gson();
                    List<JobMatch> parsed = Arrays.asList(gson.fromJson(cleaned, JobMatch[].class));
                    if (parsed != null && !parsed.isEmpty()) {
                        return ResponseEntity.ok(parsed);
                    }
                } catch (Exception ignored) {}
            } catch (Exception ignored) {}

            List<JobMatch> matches = matchingService.matchJobs(resumeText, allJobs);
            return ResponseEntity.ok(matches);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("error", "AI job matching failed: " + e.getMessage()));
        }
    }
}
