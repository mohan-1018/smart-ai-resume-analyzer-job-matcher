package com.smartresume.model;

import java.util.List;

public class ResumeData {
    private String name;
    private String email;
    private String phone;
    private List<String> skills;
    private List<Education> education;
    private List<Experience> experience;
    private String summary;

    public ResumeData() {}

    public ResumeData(String name, String email, String phone, List<String> skills,
                      List<Education> education, List<Experience> experience, String summary) {
        this.name = name;
        this.email = email;
        this.phone = phone;
        this.skills = skills;
        this.education = education;
        this.experience = experience;
        this.summary = summary;
    }

    // Getters and Setters
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }

    public List<String> getSkills() { return skills; }
    public void setSkills(List<String> skills) { this.skills = skills; }

    public List<Education> getEducation() { return education; }
    public void setEducation(List<Education> education) { this.education = education; }

    public List<Experience> getExperience() { return experience; }
    public void setExperience(List<Experience> experience) { this.experience = experience; }

    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }

    // Nested static classes
    public static class Education {
        private String degree;
        private String institution;
        private String year;

        public Education() {}
        public Education(String degree, String institution, String year) {
            this.degree = degree;
            this.institution = institution;
            this.year = year;
        }

        public String getDegree() { return degree; }
        public void setDegree(String degree) { this.degree = degree; }
        public String getInstitution() { return institution; }
        public void setInstitution(String institution) { this.institution = institution; }
        public String getYear() { return year; }
        public void setYear(String year) { this.year = year; }
    }

    public static class Experience {
        private String role;
        private String company;
        private String duration;
        private String description;

        public Experience() {}
        public Experience(String role, String company, String duration, String description) {
            this.role = role;
            this.company = company;
            this.duration = duration;
            this.description = description;
        }

        public String getRole() { return role; }
        public void setRole(String role) { this.role = role; }
        public String getCompany() { return company; }
        public void setCompany(String company) { this.company = company; }
        public String getDuration() { return duration; }
        public void setDuration(String duration) { this.duration = duration; }
        public String getDescription() { return description; }
        public void setDescription(String description) { this.description = description; }
    }
}

