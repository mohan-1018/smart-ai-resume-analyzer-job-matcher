package com.smartresume.model;

import java.util.ArrayList;
import java.util.List;

/**
 * Result of comparing the resume against a Job Description.
 * Only populated when the caller actually supplies a job description - the dashboard hides
 * the whole Job Match card otherwise instead of inventing job-specific gaps.
 */
public class JobMatchResult {
    private boolean provided;
    private int matchPercentage;
    private List<String> matchingKeywords = new ArrayList<>();
    private List<String> missingKeywords = new ArrayList<>();
    private List<String> notes = new ArrayList<>();

    public JobMatchResult() {}

    public JobMatchResult(boolean provided, int matchPercentage,
                          List<String> matchingKeywords, List<String> missingKeywords) {
        this.provided = provided;
        this.matchPercentage = matchPercentage;
        this.matchingKeywords = matchingKeywords == null ? new ArrayList<>() : matchingKeywords;
        this.missingKeywords = missingKeywords == null ? new ArrayList<>() : missingKeywords;
    }

    public boolean isProvided() { return provided; }
    public void setProvided(boolean provided) { this.provided = provided; }

    public int getMatchPercentage() { return matchPercentage; }
    public void setMatchPercentage(int matchPercentage) { this.matchPercentage = matchPercentage; }

    public List<String> getMatchingKeywords() { return matchingKeywords; }
    public void setMatchingKeywords(List<String> matchingKeywords) { this.matchingKeywords = matchingKeywords; }

    public List<String> getMissingKeywords() { return missingKeywords; }
    public void setMissingKeywords(List<String> missingKeywords) { this.missingKeywords = missingKeywords; }

    public List<String> getNotes() { return notes; }
    public void setNotes(List<String> notes) { this.notes = notes; }
}