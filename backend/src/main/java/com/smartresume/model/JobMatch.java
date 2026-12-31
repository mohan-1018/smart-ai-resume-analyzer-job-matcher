package com.smartresume.model;

public class JobMatch {
    private JobDescription job;
    private int matchPercentage;
    private String reasoning;

    public JobMatch() {}

    public JobMatch(JobDescription job, int matchPercentage, String reasoning) {
        this.job = job;
        this.matchPercentage = matchPercentage;
        this.reasoning = reasoning;
    }

    // Getters and Setters
    public JobDescription getJob() { return job; }
    public void setJob(JobDescription job) { this.job = job; }

    public int getMatchPercentage() { return matchPercentage; }
    public void setMatchPercentage(int matchPercentage) { this.matchPercentage = matchPercentage; }

    public String getReasoning() { return reasoning; }
    public void setReasoning(String reasoning) { this.reasoning = reasoning; }
}

