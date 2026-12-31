package com.smartresume.model;

import jakarta.persistence.*;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "users")
public class User {
    @Id
    private String id;
    @Column(unique = true, nullable = false)
    private String username;
    private String password;
    private String role; // "user" or "admin"
    private String name;
    private String email;
    private long createdAt;
    @Transient
    private List<String> analyzedResumeIds;

    public User() {
        this.analyzedResumeIds = new ArrayList<>();
        this.createdAt = System.currentTimeMillis();
    }

    public User(String id, String username, String password, String role, String name, String email) {
        this.id = id;
        this.username = username;
        this.password = password;
        this.role = role;
        this.name = name;
        this.email = email;
        this.analyzedResumeIds = new ArrayList<>();
        this.createdAt = System.currentTimeMillis();
    }

    // Getters and Setters
    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }

    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }

    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public long getCreatedAt() { return createdAt; }
    public void setCreatedAt(long createdAt) { this.createdAt = createdAt; }

    public List<String> getAnalyzedResumeIds() { return analyzedResumeIds; }
    public void setAnalyzedResumeIds(List<String> analyzedResumeIds) { this.analyzedResumeIds = analyzedResumeIds; }
}

