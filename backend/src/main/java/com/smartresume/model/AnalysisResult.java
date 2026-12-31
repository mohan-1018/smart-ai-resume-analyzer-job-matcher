package com.smartresume.model;

import java.util.List;

public class AnalysisResult {
    private int atsScore;
    private int formattingScore;
    private int keywordMatchScore;
    private List<String> strengths;
    private List<String> weaknesses;
    private List<String> suggestions;
    private List<String> missingKeywords;
    private int contactScore;
    private int sectionScore;
    private int skillsScore;
    private int keywordsScore;
    private int experienceScore;
    private int readabilityScore;
    private int contentQualityScore;
    private int jobAlignmentScore;

    // ---- Extended, evidence-based analysis (single consistent schema) ----
    private List<String> keywordsFound = new java.util.ArrayList<>();
    private List<Improvement> improvements = new java.util.ArrayList<>();
    private List<PriorityAction> priorityActions = new java.util.ArrayList<>();
    private JobMatchResult jobMatch;
    private boolean scoreAvailable = true;

    public AnalysisResult() {}

    public AnalysisResult(int atsScore, int formattingScore, int keywordMatchScore,
                          List<String> strengths, List<String> weaknesses,
                          List<String> suggestions, List<String> missingKeywords) {
        this.atsScore = atsScore;
        this.formattingScore = formattingScore;
        this.keywordMatchScore = keywordMatchScore;
        this.strengths = strengths;
        this.weaknesses = weaknesses;
        this.suggestions = suggestions;
        this.missingKeywords = missingKeywords;
    }

    // Getters and Setters
    public int getAtsScore() { return atsScore; }
    public void setAtsScore(int atsScore) { this.atsScore = atsScore; }

    public int getFormattingScore() { return formattingScore; }
    public void setFormattingScore(int formattingScore) { this.formattingScore = formattingScore; }

    public int getKeywordMatchScore() { return keywordMatchScore; }
    public void setKeywordMatchScore(int keywordMatchScore) { this.keywordMatchScore = keywordMatchScore; }

    public List<String> getStrengths() { return strengths; }
    public void setStrengths(List<String> strengths) { this.strengths = strengths; }

    public List<String> getWeaknesses() { return weaknesses; }
    public void setWeaknesses(List<String> weaknesses) { this.weaknesses = weaknesses; }

    public List<String> getSuggestions() { return suggestions; }
    public void setSuggestions(List<String> suggestions) { this.suggestions = suggestions; }

    public List<String> getMissingKeywords() { return missingKeywords; }
    public void setMissingKeywords(List<String> missingKeywords) { this.missingKeywords = missingKeywords; }

    public int getContactScore() { return contactScore; }
    public void setContactScore(int contactScore) { this.contactScore = contactScore; }
    public int getSectionScore() { return sectionScore; }
    public void setSectionScore(int sectionScore) { this.sectionScore = sectionScore; }
    public int getSkillsScore() { return skillsScore; }
    public void setSkillsScore(int skillsScore) { this.skillsScore = skillsScore; }
    public int getKeywordsScore() { return keywordsScore; }
    public void setKeywordsScore(int keywordsScore) { this.keywordsScore = keywordsScore; }
    public int getExperienceScore() { return experienceScore; }
    public void setExperienceScore(int experienceScore) { this.experienceScore = experienceScore; }
    public int getReadabilityScore() { return readabilityScore; }
    public void setReadabilityScore(int readabilityScore) { this.readabilityScore = readabilityScore; }
    public int getContentQualityScore() { return contentQualityScore; }
    public void setContentQualityScore(int contentQualityScore) { this.contentQualityScore = contentQualityScore; }
    public int getJobAlignmentScore() { return jobAlignmentScore; }
    public void setJobAlignmentScore(int jobAlignmentScore) { this.jobAlignmentScore = jobAlignmentScore; }

    public List<String> getKeywordsFound() { return keywordsFound; }
    public void setKeywordsFound(List<String> keywordsFound) { this.keywordsFound = keywordsFound; }

    public List<Improvement> getImprovements() { return improvements; }
    public void setImprovements(List<Improvement> improvements) { this.improvements = improvements; }

    public List<PriorityAction> getPriorityActions() { return priorityActions; }
    public void setPriorityActions(List<PriorityAction> priorityActions) { this.priorityActions = priorityActions; }

    public JobMatchResult getJobMatch() { return jobMatch; }
    public void setJobMatch(JobMatchResult jobMatch) { this.jobMatch = jobMatch; }

    public boolean isScoreAvailable() { return scoreAvailable; }
    public void setScoreAvailable(boolean scoreAvailable) { this.scoreAvailable = scoreAvailable; }

    /**
     * Transparent 100 point breakdown. Serialised as "score_breakdown" so the dashboard never
     * has to re-derive the components (or show misleading zeros).
     */
    @com.fasterxml.jackson.annotation.JsonProperty("score_breakdown")
    public java.util.Map<String, Integer> getScoreBreakdown() {
        java.util.Map<String, Integer> breakdown = new java.util.LinkedHashMap<>();
        breakdown.put("contact", contactScore);
        breakdown.put("sections", sectionScore);
        breakdown.put("skills", skillsScore);
        breakdown.put("keywords", keywordsScore);
        breakdown.put("experience_projects", experienceScore);
        breakdown.put("readability", readabilityScore);
        breakdown.put("content", contentQualityScore);
        breakdown.put("job_alignment", jobAlignmentScore);
        return breakdown;
    }
}

