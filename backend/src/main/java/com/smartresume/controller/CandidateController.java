package com.smartresume.controller;

import com.smartresume.model.CandidateRecord;
import com.smartresume.service.CandidateService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/candidates")
public class CandidateController {

    private final CandidateService candidateService;

    public CandidateController(CandidateService candidateService) {
        this.candidateService = candidateService;
    }

    /**
     * GET /api/candidates - Get all candidates stored in SQLite
     */
    @GetMapping
    public ResponseEntity<List<CandidateRecord>> getAllCandidates() {
        return ResponseEntity.ok(candidateService.getAllCandidates());
    }

    /**
     * GET /api/candidates/{id} - Get detailed saved analysis for a specific candidate
     */
    @GetMapping("/{id}")
    public ResponseEntity<?> getCandidateById(@PathVariable String id) {
        Optional<CandidateRecord> candidateOpt = candidateService.getCandidateById(id);
        if (candidateOpt.isPresent()) {
            return ResponseEntity.ok(candidateOpt.get());
        }
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
            .body(Map.of("error", "Candidate not found with id: " + id));
    }

    /**
     * POST /api/candidates/match - Match recruiter job description against stored candidates in SQLite
     */
    @PostMapping("/match")
    public ResponseEntity<?> matchCandidates(@RequestBody Map<String, String> body) {
        try {
            String jobDescription = body.get("jobDescription");
            if (jobDescription == null || jobDescription.trim().isEmpty()) {
                return ResponseEntity.badRequest()
                    .body(Map.of("error", "No job description provided"));
            }

            List<Map<String, Object>> matches = candidateService.matchStoredCandidatesAgainstJob(jobDescription);
            return ResponseEntity.ok(matches);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("error", "Recruiter candidate job matching failed: " + e.getMessage()));
        }
    }
}
