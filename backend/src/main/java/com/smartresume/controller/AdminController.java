package com.smartresume.controller;

import com.smartresume.model.JobDescription;
import com.smartresume.service.CandidateService;
import com.smartresume.service.StatsService;
import com.smartresume.service.UserService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Admin / Recruiter analytics endpoints - returns REAL data tracked in SQLite
 * (no fake/hardcoded values).
 */
@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final UserService userService;
    private final StatsService statsService;
    private final JobController jobController;
    private final CandidateService candidateService;

    public AdminController(UserService userService,
                           StatsService statsService,
                           JobController jobController,
                           CandidateService candidateService) {
        this.userService = userService;
        this.statsService = statsService;
        this.jobController = jobController;
        this.candidateService = candidateService;
    }

    /**
     * GET /api/admin/stats - Real platform metrics from SQLite database
     */
    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> getStats() {
        Map<String, Object> stats = new LinkedHashMap<>();

        long totalUsers = userService.getUserCount();
        long totalCandidates = candidateService.getTotalCandidatesCount();
        long resumesAnalyzed = Math.max(statsService.getResumesAnalyzed(), totalCandidates);
        double averageAtsScore = candidateService.getAverageAtsScore();

        // Real jobs count
        List<JobDescription> allJobs = jobController.getAllJobs().getBody();
        long totalJobs = allJobs != null ? allJobs.size() : 0;

        // Real growth data
        Map<String, Long> dailyAnalysis = statsService.getDailyAnalysis(6);
        List<Map<String, Object>> growthData = new ArrayList<>();
        String[] monthLabels = {"Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"};
        for (Map.Entry<String, Long> entry : dailyAnalysis.entrySet()) {
            LocalDate date = LocalDate.parse(entry.getKey(), DateTimeFormatter.ISO_LOCAL_DATE);
            String label = monthLabels[date.getMonthValue() - 1] + " " + date.getDayOfMonth();
            Map<String, Object> point = new LinkedHashMap<>();
            point.put("month", label);
            point.put("resumes", entry.getValue());
            point.put("users", totalUsers);
            point.put("jobs", totalJobs);
            growthData.add(point);
        }

        // Real top skills - derived from actual job requirements
        List<Map<String, Object>> topSkills = new ArrayList<>();
        Map<String, Long> skillCounts = new LinkedHashMap<>();
        if (allJobs != null) {
            for (JobDescription job : allJobs) {
                if (job.getRequirements() != null) {
                    for (String req : job.getRequirements()) {
                        if (req == null) continue;
                        String key = req.trim();
                        if (key.isEmpty()) continue;
                        skillCounts.put(key, skillCounts.getOrDefault(key, 0L) + 1L);
                    }
                }
            }
        }
        skillCounts.entrySet().stream()
            .sorted((a, b) -> Long.compare(b.getValue(), a.getValue()))
            .limit(6)
            .forEach(entry -> {
                Map<String, Object> skill = new LinkedHashMap<>();
                skill.put("name", entry.getKey());
                skill.put("count", entry.getValue());
                topSkills.add(skill);
            });
        if (topSkills.isEmpty()) {
            topSkills.add(Map.of("name", "No jobs posted yet", "count", 0));
        }

        stats.put("totalUsers", totalUsers);
        stats.put("totalCandidates", totalCandidates);
        stats.put("resumesAnalyzed", resumesAnalyzed);
        stats.put("averageAtsScore", averageAtsScore);
        stats.put("totalJobs", totalJobs);
        stats.put("growthData", growthData);
        stats.put("topSkills", topSkills);

        return ResponseEntity.ok(stats);
    }
}
