package com.smartresume.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

@Service
public class NtfyNotificationService {

    private static final Logger logger = LoggerFactory.getLogger(NtfyNotificationService.class);

    private final HttpClient httpClient;
    private final String serverUrl;
    private final String candidatePrefix;
    private final String recruiterPrefix;

    public NtfyNotificationService(
            @Value("${ntfy.server.url:https://ntfy.sh}") String serverUrl,
            @Value("${ntfy.topic.candidate.prefix:smartresume_candidate_}") String candidatePrefix,
            @Value("${ntfy.topic.recruiter.prefix:smartresume_recruiter_}") String recruiterPrefix) {
        this.serverUrl = serverUrl.replaceAll("/+$", "");
        this.candidatePrefix = candidatePrefix;
        this.recruiterPrefix = recruiterPrefix;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .build();
    }

    public static String sanitizeTopic(String input) {
        if (input == null || input.isBlank()) return "general";
        return input.toLowerCase().trim()
                .replaceAll("[^a-z0-9_-]", "_")
                .replaceAll("_+", "_")
                .replaceAll("^_+|_+$", "");
    }

    public String getCandidateTopic(String username) {
        return candidatePrefix + sanitizeTopic(username != null ? username : "user");
    }

    public String getRecruiterTopicForCompany(String company) {
        return recruiterPrefix + sanitizeTopic(company != null ? company : "admin");
    }

    public boolean sendNotification(String topic, String title, String message, String tags, int priority) {
        try {
            String cleanTopic = sanitizeTopic(topic);
            String url = serverUrl + "/" + cleanTopic;

            HttpRequest.Builder reqBuilder = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .header("Title", title != null ? title : "SmartResume Alert")
                    .header("Priority", String.valueOf(priority))
                    .timeout(Duration.ofSeconds(6))
                    .POST(HttpRequest.BodyPublishers.ofString(message != null ? message : ""));

            if (tags != null && !tags.isBlank()) {
                reqBuilder.header("Tags", tags);
            }

            HttpResponse<String> resp = httpClient.send(reqBuilder.build(), HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                logger.info("[ntfy.sh] Notification published to {}: {}", cleanTopic, title);
                return true;
            } else {
                logger.warn("[ntfy.sh] HTTP response {}: {}", resp.statusCode(), resp.body());
                return false;
            }
        } catch (Exception e) {
            logger.warn("[ntfy.sh] Failed to send push notification: {}", e.getMessage());
            return false;
        }
    }

    // 1. Notify users when resume analysis is completed
    public boolean notifyResumeAnalysisCompleted(String username, String candidateName, int atsScore) {
        String topic = getCandidateTopic(username);
        String title = "Resume Analysis Completed";
        String message = String.format("Resume analysis for %s is completed! ATS Score: %d/100. Review detailed strengths and recommendations in your dashboard.",
                candidateName != null ? candidateName : "candidate", atsScore);
        return sendNotification(topic, title, message, "clipboard,white_check_mark,sparkles", 3);
    }

    // 2. Notify users when new matching jobs are found
    public boolean notifyMatchingJobsFound(String username, int jobCount, String topJobTitle, String topCompany, int matchScore) {
        String topic = getCandidateTopic(username);
        String title = "New Matching Jobs Found";
        String message = String.format("Found %d matching job opening(s) for your profile! Top match: %s at %s (%d%% match).",
                jobCount, topJobTitle, topCompany, matchScore);
        return sendNotification(topic, title, message, "briefcase,mag,tada", 4);
    }

    // 3. Notify users when their application status changes
    public boolean notifyApplicationStatusChanged(String candidateUsername, String candidateName, String jobTitle, String company, String newStatus) {
        String topic = getCandidateTopic(candidateUsername);
        String title = "Application Status: " + jobTitle;
        String message = String.format("Hello %s, your application for \"%s\" at %s has been updated to \"%s\".",
                candidateName, jobTitle, company, newStatus);
        return sendNotification(topic, title, message, "inbox_tray,bell,round_pushpin", 4);
    }

    // 4. Notify users about interview scheduling and updates
    public boolean notifyInterviewScheduled(String candidateUsername, String candidateName, String jobTitle, String company, String date, String time, String format, String round, String locationOrLink) {
        String topic = getCandidateTopic(candidateUsername);
        String title = "Interview Scheduled: " + jobTitle;
        String message = String.format("Hello %s, an interview for \"%s\" at %s is scheduled on %s at %s (%s - %s). %s",
                candidateName, jobTitle, company, date, time, format, round,
                locationOrLink != null && !locationOrLink.isBlank() ? "Location/Link: " + locationOrLink : "");
        return sendNotification(topic, title, message, "calendar,alarm_clock,star", 5);
    }

    // 5. Notify company officials/recruiters when high-quality resume is submitted
    public boolean notifyRecruiterHighMatchCandidate(String company, String candidateName, String jobTitle, int matchScore, int atsScore) {
        String topic = getRecruiterTopicForCompany(company);
        String title = "High-Match Candidate: " + jobTitle;
        String message = String.format("High-quality candidate %s applied for \"%s\" at %s with a %d%% match score (ATS: %d/100)! Please review the application in the recruiter portal.",
                candidateName, jobTitle, company, matchScore, atsScore);
        return sendNotification(topic, title, message, "star,trophy,bust_in_silhouette", 5);
    }
}
