package com.smartresume.model;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Response envelope for every resume-analysis endpoint.
 *
 * It carries BOTH shapes so old and new frontend code agree:
 *  - the original nested {@code resumeData} + {@code analysis} objects, and
 *  - flat, top-level aliases ({@code ats_score}, {@code score_breakdown}, {@code strengths},
 *    {@code improvements}, {@code keywords_found}, {@code missing_keywords}, {@code recommendations},
 *    {@code priority_actions}, {@code job_match}) so a single consistent schema exists.
 *
 * {@link #applyAliases()} is called once before the response leaves the controller.
 */
public class AnalysisResponse {
    private ResumeData resumeData;
    private AnalysisResult analysis;

    private boolean success = true;
    @JsonProperty("ats_score")
    private Integer atsScore;
    @JsonProperty("score_breakdown")
    private Map<String, Integer> scoreBreakdown;
    private String summary;
    private List<String> strengths = new ArrayList<>();
    /** Readable one-line improvement statements (safe to render as plain text). */
    private List<String> improvements = new ArrayList<>();
    /** Structured WHAT / WHY / HOW / EXAMPLE detail for each improvement area. */
    @JsonProperty("improvement_details")
    private List<Improvement> improvementDetails = new ArrayList<>();
    @JsonProperty("keywords_found")
    private List<String> keywordsFound = new ArrayList<>();
    @JsonProperty("missing_keywords")
    private List<String> missingKeywords = new ArrayList<>();
    private List<String> recommendations = new ArrayList<>();
    @JsonProperty("priority_actions")
    private List<PriorityAction> priorityActions = new ArrayList<>();
    @JsonProperty("job_match")
    private JobMatchResult jobMatch;
    private AnalysisMeta meta;

    public AnalysisResponse() {}

    public AnalysisResponse(ResumeData resumeData, AnalysisResult analysis) {
        this.resumeData = resumeData;
        this.analysis = analysis;
    }

    /** Copies the nested analysis into the flat, consistent top-level schema. */
    public AnalysisResponse applyAliases() {
        if (analysis == null) {
            this.success = false;
            return this;
        }
        this.success = true;
        this.atsScore = analysis.getAtsScore();
        this.scoreBreakdown = analysis.getScoreBreakdown();
        this.summary = resumeData == null ? null : resumeData.getSummary();
        this.strengths = safe(analysis.getStrengths());
        this.improvements = safe(analysis.getWeaknesses());
        this.improvementDetails = analysis.getImprovements() == null ? new ArrayList<>() : analysis.getImprovements();
        List<String> found = analysis.getKeywordsFound();
        if ((found == null || found.isEmpty()) && resumeData != null && resumeData.getSkills() != null) {
            found = resumeData.getSkills();
        }
        this.keywordsFound = safe(found);
        this.missingKeywords = safe(analysis.getMissingKeywords());
        this.recommendations = safe(analysis.getSuggestions());
        this.priorityActions = analysis.getPriorityActions() == null ? new ArrayList<>() : analysis.getPriorityActions();
        this.jobMatch = analysis.getJobMatch();
        return this;
    }

    private List<String> safe(List<String> values) {
        return values == null ? new ArrayList<>() : values;
    }

    public ResumeData getResumeData() { return resumeData; }
    public void setResumeData(ResumeData resumeData) { this.resumeData = resumeData; }

    public AnalysisResult getAnalysis() { return analysis; }
    public void setAnalysis(AnalysisResult analysis) { this.analysis = analysis; }

    public boolean isSuccess() { return success; }
    public void setSuccess(boolean success) { this.success = success; }

    public Integer getAtsScore() { return atsScore; }
    public void setAtsScore(Integer atsScore) { this.atsScore = atsScore; }

    public Map<String, Integer> getScoreBreakdown() { return scoreBreakdown; }
    public void setScoreBreakdown(Map<String, Integer> scoreBreakdown) { this.scoreBreakdown = scoreBreakdown; }

    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }

    public List<String> getStrengths() { return strengths; }
    public void setStrengths(List<String> strengths) { this.strengths = strengths; }

    public List<String> getImprovements() { return improvements; }
    public void setImprovements(List<String> improvements) { this.improvements = improvements; }

    public List<Improvement> getImprovementDetails() { return improvementDetails; }
    public void setImprovementDetails(List<Improvement> improvementDetails) { this.improvementDetails = improvementDetails; }

    public List<String> getKeywordsFound() { return keywordsFound; }
    public void setKeywordsFound(List<String> keywordsFound) { this.keywordsFound = keywordsFound; }

    public List<String> getMissingKeywords() { return missingKeywords; }
    public void setMissingKeywords(List<String> missingKeywords) { this.missingKeywords = missingKeywords; }

    public List<String> getRecommendations() { return recommendations; }
    public void setRecommendations(List<String> recommendations) { this.recommendations = recommendations; }

    public List<PriorityAction> getPriorityActions() { return priorityActions; }
    public void setPriorityActions(List<PriorityAction> priorityActions) { this.priorityActions = priorityActions; }

    public JobMatchResult getJobMatch() { return jobMatch; }
    public void setJobMatch(JobMatchResult jobMatch) { this.jobMatch = jobMatch; }

    public AnalysisMeta getMeta() { return meta; }
    public void setMeta(AnalysisMeta meta) { this.meta = meta; }
}

