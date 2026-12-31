package com.smartresume.model;

import jakarta.persistence.*;

@Entity
@Table(name = "candidate_records")
public class CandidateRecord {

    @Id
    private String id;

    private String candidateName;
    private String candidateEmail;
    private String candidatePhone;
    private int atsScore;

    @Column(columnDefinition = "TEXT")
    private String skills;

    @Column(columnDefinition = "TEXT")
    private String rawResumeText;

    private String filename;

    @Column(columnDefinition = "TEXT")
    private String analysisJson;

    private String analysisDate;
    private long createdAt;

    public CandidateRecord() {
        this.createdAt = System.currentTimeMillis();
    }

    public CandidateRecord(String id, String candidateName, String candidateEmail, String candidatePhone,
                           int atsScore, String skills, String rawResumeText, String filename,
                           String analysisJson, String analysisDate) {
        this.id = id;
        this.candidateName = candidateName;
        this.candidateEmail = candidateEmail;
        this.candidatePhone = candidatePhone;
        this.atsScore = atsScore;
        this.skills = skills;
        this.rawResumeText = rawResumeText;
        this.filename = filename;
        this.analysisJson = analysisJson;
        this.analysisDate = analysisDate;
        this.createdAt = System.currentTimeMillis();
    }

    // Getters and Setters
    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getCandidateName() { return candidateName; }
    public void setCandidateName(String candidateName) { this.candidateName = candidateName; }

    public String getCandidateEmail() { return candidateEmail; }
    public void setCandidateEmail(String candidateEmail) { this.candidateEmail = candidateEmail; }

    public String getCandidatePhone() { return candidatePhone; }
    public void setCandidatePhone(String candidatePhone) { this.candidatePhone = candidatePhone; }

    public int getAtsScore() { return atsScore; }
    public void setAtsScore(int atsScore) { this.atsScore = atsScore; }

    public String getSkills() { return skills; }
    public void setSkills(String skills) { this.skills = skills; }

    public String getRawResumeText() { return rawResumeText; }
    public void setRawResumeText(String rawResumeText) { this.rawResumeText = rawResumeText; }

    public String getFilename() { return filename; }
    public void setFilename(String filename) { this.filename = filename; }

    public String getAnalysisJson() { return analysisJson; }
    public void setAnalysisJson(String analysisJson) { this.analysisJson = analysisJson; }

    public String getAnalysisDate() { return analysisDate; }
    public void setAnalysisDate(String analysisDate) { this.analysisDate = analysisDate; }

    public long getCreatedAt() { return createdAt; }
    public void setCreatedAt(long createdAt) { this.createdAt = createdAt; }
}
