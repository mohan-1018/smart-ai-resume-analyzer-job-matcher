package com.smartresume.model;

import jakarta.persistence.*;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

@Entity
@Table(name = "job_postings")
public class JobDescription {
    @Id
    private String id;
    private String title;
    private String company;
    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(columnDefinition = "TEXT")
    private String requirementsJoined;

    @Transient
    private List<String> requirements;

    private String location;
    private String salary;
    private String level; // Junior, Mid, Senior
    private String source; // "admin" (posted via portal) or "live" (real job fetched from public API)
    private String applyUrl; // URL where the candidate can apply for the real job
    private String postedDate; // Human-readable posting date

    public JobDescription() {}

    public JobDescription(String id, String title, String company, String description,
                          List<String> requirements, String location, String salary, String level) {
        this.id = id;
        this.title = title;
        this.company = company;
        this.description = description;
        this.requirements = requirements;
        this.location = location;
        this.salary = salary;
        this.level = level;
        this.source = "admin";
        this.applyUrl = "";
        this.postedDate = "";
    }

    // Getters and Setters
    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getCompany() { return company; }
    public void setCompany(String company) { this.company = company; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    @PostLoad
    public void onLoad() {
        if (requirementsJoined != null && !requirementsJoined.isBlank()) {
            this.requirements = Arrays.asList(requirementsJoined.split(";;;"));
        } else if (this.requirements == null) {
            this.requirements = new ArrayList<>();
        }
    }

    @PrePersist
    @PreUpdate
    public void onSave() {
        if (this.requirements != null && !this.requirements.isEmpty()) {
            this.requirementsJoined = String.join(";;;", this.requirements);
        } else {
            this.requirementsJoined = "";
        }
    }

    public List<String> getRequirements() {
        if (requirements == null) {
            onLoad();
        }
        return requirements;
    }
    public void setRequirements(List<String> requirements) {
        this.requirements = requirements;
        onSave();
    }

    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }

    public String getSalary() { return salary; }
    public void setSalary(String salary) { this.salary = salary; }

    public String getLevel() { return level; }
    public void setLevel(String level) { this.level = level; }

    public String getSource() { return source; }
    public void setSource(String source) { this.source = source; }

    public String getApplyUrl() { return applyUrl; }
    public void setApplyUrl(String applyUrl) { this.applyUrl = applyUrl; }

    public String getPostedDate() { return postedDate; }
    public void setPostedDate(String postedDate) { this.postedDate = postedDate; }
}

