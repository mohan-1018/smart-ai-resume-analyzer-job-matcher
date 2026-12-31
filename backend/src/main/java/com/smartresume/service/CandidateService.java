package com.smartresume.service;

import com.google.gson.Gson;
import com.smartresume.model.AnalysisResponse;
import com.smartresume.model.AnalysisResult;
import com.smartresume.model.CandidateRecord;
import com.smartresume.model.ResumeData;
import com.smartresume.repository.CandidateRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class CandidateService {

    private static final Logger logger = LoggerFactory.getLogger(CandidateService.class);
    private final CandidateRepository candidateRepository;
    private final ResumeAnalysisService analysisService;
    private final Gson gson = new Gson();

    public CandidateService(CandidateRepository candidateRepository, ResumeAnalysisService analysisService) {
        this.candidateRepository = candidateRepository;
        this.analysisService = analysisService;
    }

    public CandidateRecord saveCandidate(ResumeData data, AnalysisResult result, String rawResumeText, String filename) {
        String name = data != null && data.getName() != null && !data.getName().isBlank() ? data.getName() : "Candidate";
        String email = data != null && data.getEmail() != null ? data.getEmail() : "";
        String phone = data != null && data.getPhone() != null ? data.getPhone() : "";
        int score = result != null ? result.getAtsScore() : 0;

        List<String> skillList = data != null && data.getSkills() != null ? data.getSkills() : Collections.emptyList();
        String skillsStr = String.join(", ", skillList);

        AnalysisResponse fullResponse = new AnalysisResponse(data, result);
        String analysisJson = gson.toJson(fullResponse);
        String today = LocalDate.now().format(DateTimeFormatter.ISO_LOCAL_DATE);

        CandidateRecord record = new CandidateRecord(
            UUID.randomUUID().toString(),
            name,
            email,
            phone,
            score,
            skillsStr,
            rawResumeText == null ? "" : rawResumeText,
            filename == null ? "resume.pdf" : filename,
            analysisJson,
            today
        );

        CandidateRecord saved = candidateRepository.save(record);
        logger.info("Saved candidate record ID={} name={} score={}", saved.getId(), saved.getCandidateName(), saved.getAtsScore());
        return saved;
    }

    public List<CandidateRecord> getAllCandidates() {
        return candidateRepository.findAllByOrderByCreatedAtDesc();
    }

    public Optional<CandidateRecord> getCandidateById(String id) {
        return candidateRepository.findById(id);
    }

    public double getAverageAtsScore() {
        List<CandidateRecord> candidates = candidateRepository.findAll();
        if (candidates.isEmpty()) return 0.0;
        double sum = candidates.stream().mapToInt(CandidateRecord::getAtsScore).sum();
        return Math.round((sum / candidates.size()) * 10.0) / 10.0;
    }

    public long getTotalCandidatesCount() {
        return candidateRepository.count();
    }

    /**
     * Recruiter Candidate Job Matching:
     * Match all candidates stored in SQLite against a job description.
     */
    public List<Map<String, Object>> matchStoredCandidatesAgainstJob(String jobDescription) {
        List<CandidateRecord> candidates = getAllCandidates();
        List<Map<String, Object>> matches = new ArrayList<>();

        if (jobDescription == null || jobDescription.trim().isEmpty() || candidates.isEmpty()) {
            return matches;
        }

        for (CandidateRecord candidate : candidates) {
            String text = candidate.getRawResumeText();
            if (text == null || text.isBlank()) {
                text = "Name: " + candidate.getCandidateName() + "\nSkills: " + candidate.getSkills();
            }

            AnalysisResponse res = analysisService.analyzeResume(text, jobDescription);
            int matchPercentage = 0;
            List<String> matchingSkills = Collections.emptyList();
            List<String> missingSkills = Collections.emptyList();

            if (res.getAnalysis() != null && res.getAnalysis().getJobMatch() != null) {
                matchPercentage = res.getAnalysis().getJobMatch().getMatchPercentage();
                matchingSkills = res.getAnalysis().getJobMatch().getMatchingKeywords();
                missingSkills = res.getAnalysis().getJobMatch().getMissingKeywords();
            } else {
                matchPercentage = res.getAnalysis().getKeywordMatchScore();
            }

            Map<String, Object> matchItem = new LinkedHashMap<>();
            matchItem.put("candidateId", candidate.getId());
            matchItem.put("candidateName", candidate.getCandidateName());
            matchItem.put("candidateEmail", candidate.getCandidateEmail());
            matchItem.put("candidatePhone", candidate.getCandidatePhone());
            matchItem.put("atsScore", candidate.getAtsScore());
            matchItem.put("skills", candidate.getSkills());
            matchItem.put("matchPercentage", matchPercentage);
            matchItem.put("matchingSkills", matchingSkills);
            matchItem.put("missingSkills", missingSkills);
            matchItem.put("analysisDate", candidate.getAnalysisDate());

            matches.add(matchItem);
        }

        // Sort descending by match percentage
        matches.sort((a, b) -> Integer.compare((int) b.get("matchPercentage"), (int) a.get("matchPercentage")));
        return matches;
    }
}
