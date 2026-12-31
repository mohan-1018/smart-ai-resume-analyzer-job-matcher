package com.smartresume.service;

import com.google.gson.Gson;
import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.smartresume.model.JobDescription;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Fetches REAL live job postings from a free public job board API (Remotive - no API key required).
 * Used for automatic real job suggestions based on the candidate's resume.
 */
@Service
public class RealJobService {

    // Fallback sources (in order) - all free, no API key
    private static final List<String> JOB_API_URLS = List.of(
        "https://remotive.com/api/remote-jobs?limit=50",
        "https://www.arbeitnow.com/api/job-board-api",
        "https://jobicy.com/api/v2/remote-jobs?count=50"
    );

    private static final Map<String, String> SKILL_MAP = new ConcurrentHashMap<>();
    static {
        SKILL_MAP.put("frontend", "React, Vue, Angular, HTML, CSS, TypeScript, JavaScript, Next.js");
        SKILL_MAP.put("backend", "Java, Python, Node.js, Spring, Django, Go, C#, REST API");
        SKILL_MAP.put("fullstack", "React, Node.js, JavaScript, TypeScript, SQL, MongoDB");
        SKILL_MAP.put("devops", "AWS, Docker, Kubernetes, CI/CD, Terraform, Linux");
        SKILL_MAP.put("mobile", "React Native, Flutter, iOS, Android, Swift, Kotlin");
        SKILL_MAP.put("data", "Python, SQL, Machine Learning, Pandas, TensorFlow, Data Analysis");
        SKILL_MAP.put("design", "Figma, UI/UX, Adobe XD, Sketch, Wireframing, Prototyping");
        SKILL_MAP.put("marketing", "SEO, Content Marketing, Social Media, Google Analytics, Email Marketing");
        SKILL_MAP.put("sales", "CRM, Salesforce, Lead Generation, B2B Sales, Cold Calling");
        SKILL_MAP.put("hr", "Recruiting, HRIS, Onboarding, Benefits, Performance Management");
    }

    // Cache TTL: refresh live jobs at most once every 10 minutes
    private static final long CACHE_TTL_MS = 10 * 60 * 1000L;

    private final HttpClient httpClient;
    private final Gson gson;
    private volatile List<JobDescription> cachedJobs = new ArrayList<>();
    private volatile long cacheTimestamp = 0L;

    public RealJobService() {
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(20))
                .build();
        this.gson = new Gson();
    }

    /**
     * Fetch real jobs from the public API(s).
     * Results are cached for CACHE_TTL_MS to avoid hammering the external
     * APIs on every resume analysis and to keep matching responsive.
     */
    public List<JobDescription> fetchRealJobs() {
        // Return cached copy if still fresh
        long now = System.currentTimeMillis();
        if (!cachedJobs.isEmpty() && (now - cacheTimestamp) < CACHE_TTL_MS) {
            return new ArrayList<>(cachedJobs);
        }

        List<JobDescription> jobs = new ArrayList<>();

        for (String url : JOB_API_URLS) {
            try {
                jobs = fetchFromUrl(url);
                if (!jobs.isEmpty()) {
                    break;
                }
            } catch (Exception e) {
                System.err.println("RealJobService: failed to fetch from " + url + " -> " + e.getMessage());
            }
        }

        // If a fetch failed but we have a stale cache, keep using it as a fallback
        if (jobs.isEmpty() && !cachedJobs.isEmpty()) {
            return new ArrayList<>(cachedJobs);
        }

        // Update cache regardless (even empty - avoids repeated failed fetches)
        synchronized (this) {
            cachedJobs = new ArrayList<>(jobs);
            cacheTimestamp = System.currentTimeMillis();
        }

        return jobs;
    }

    private List<JobDescription> fetchFromUrl(String url) throws Exception {
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .header("Accept", "application/json")
                .timeout(Duration.ofSeconds(15))
                .GET()
                .build();

        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            throw new Exception("HTTP " + response.statusCode());
        }

        List<JobDescription> jobs = new ArrayList<>();
        JsonObject root = gson.fromJson(response.body(), JsonObject.class);

        // Remotive format: { "jobs": [ {id, url, title, company_name, category, job_type, publication_date, candidate_required_location, salary} ] }
        if (root.has("jobs") && root.get("jobs").isJsonArray()) {
            JsonArray array = root.getAsJsonArray("jobs");
            for (int i = 0; i < array.size(); i++) {
                try {
                    JobDescription job = parseRemotiveJob(array.get(i).getAsJsonObject());
                    if (job != null) jobs.add(job);
                } catch (Exception ignored) {}
            }
        }
        // Arbeitnow format: { "data": [ {slug, title, company_name, description, tags[], location, url} ] }
        else if (root.has("data") && root.get("data").isJsonArray()) {
            JsonArray array = root.getAsJsonArray("data");
            for (int i = 0; i < array.size(); i++) {
                try {
                    JobDescription job = parseArbeitnowJob(array.get(i).getAsJsonObject());
                    if (job != null) jobs.add(job);
                } catch (Exception ignored) {}
            }
        }
        // Jobicy format: { "jobs": [ {id, url, title, companyName, jobDescriptions[], jobIndustry[], location} ] }
        else if (root.has("jobs") && root.get("jobs").isJsonArray() && root.has("count")) {
            JsonArray array = root.getAsJsonArray("jobs");
            for (int i = 0; i < array.size(); i++) {
                try {
                    JobDescription job = parseJobicyJob(array.get(i).getAsJsonObject());
                    if (job != null) jobs.add(job);
                } catch (Exception ignored) {}
            }
        }

        // Cap at 40 jobs to keep matching responsive
        return jobs.size() > 40 ? jobs.subList(0, 40) : jobs;
    }

    private JobDescription parseRemotiveJob(JsonObject obj) {
        if (!obj.has("title") || obj.get("title").isJsonNull()) return null;

        String id = obj.has("id") && !obj.get("id").isJsonNull() ? obj.get("id").getAsString() : "rem-" + System.nanoTime();
        String title = obj.get("title").getAsString();
        String company = obj.has("company_name") && !obj.get("company_name").isJsonNull() ? obj.get("company_name").getAsString() : "Unknown";
        String url = obj.has("url") && !obj.get("url").isJsonNull() ? obj.get("url").getAsString() : "";
        String location = obj.has("candidate_required_location") && !obj.get("candidate_required_location").isJsonNull()
            ? obj.get("candidate_required_location").getAsString() : "Remote";
        String category = obj.has("category") && !obj.get("category").isJsonNull() ? obj.get("category").getAsString() : "";
        String salary = obj.has("salary") && !obj.get("salary").isJsonNull() && !obj.get("salary").getAsString().isEmpty()
            ? obj.get("salary").getAsString() : "";
        String date = obj.has("publication_date") && !obj.get("publication_date").isJsonNull()
            ? obj.get("publication_date").getAsString().substring(0, 10) : "";

        String level = detectLevel(title);
        String description = buildDescription(title, category, level, location);

        // Derive requirements from the job category + title keywords
        List<String> requirements = deriveRequirements(title, category);

        JobDescription job = new JobDescription(id, title, company, description,
            requirements, location, salary.isEmpty() ? "Not disclosed" : salary, level);
        job.setSource("live");
        job.setApplyUrl(url);
        job.setPostedDate(date);
        return job;
    }

    private JobDescription parseArbeitnowJob(JsonObject obj) {
        if (!obj.has("title") || obj.get("title").isJsonNull()) return null;

        String id = obj.has("slug") && !obj.get("slug").isJsonNull() ? obj.get("slug").getAsString() : "arbeit-" + System.nanoTime();
        String title = obj.get("title").getAsString();
        String company = obj.has("company_name") && !obj.get("company_name").isJsonNull() ? obj.get("company_name").getAsString() : "Unknown";
        String location = obj.has("location") && !obj.get("location").isJsonNull() ? obj.get("location").getAsString() : "Remote";
        String url = "https://www.arbeitnow.com/api/job-board-api"; // Full apply URL comes from job page
        if (obj.has("url") && !obj.get("url").isJsonNull()) url = obj.get("url").getAsString();
        String date = obj.has("created_at") && !obj.get("created_at").isJsonNull() ? obj.get("created_at").getAsString().substring(0, 10) : "";

        String description = obj.has("description") && !obj.get("description").isJsonNull()
            ? cleanHtml(obj.get("description").getAsString()) : title;

        String level = detectLevel(title);
        List<String> requirements = new ArrayList<>();
        if (obj.has("tags") && obj.get("tags").isJsonArray()) {
            JsonArray tags = obj.getAsJsonArray("tags");
            for (int i = 0; i < tags.size() && requirements.size() < 8; i++) {
                requirements.add(tags.get(i).getAsString());
            }
        }
        if (requirements.isEmpty()) {
            requirements = deriveRequirements(title, "");
        }

        JobDescription job = new JobDescription(id, title, company, description,
            requirements, location, "Not disclosed", level);
        job.setSource("live");
        job.setApplyUrl(url);
        job.setPostedDate(date);
        return job;
    }

    private JobDescription parseJobicyJob(JsonObject obj) {
        if (!obj.has("title") || obj.get("title").isJsonNull()) return null;

        String id = obj.has("id") && !obj.get("id").isJsonNull() ? obj.get("id").getAsString() : "jobicy-" + System.nanoTime();
        String title = obj.get("title").getAsString();
        String company = obj.has("companyName") && !obj.get("companyName").isJsonNull() ? obj.get("companyName").getAsString() : "Unknown";
        String url = obj.has("url") && !obj.get("url").isJsonNull() ? obj.get("url").getAsString() : "";
        String location = "Remote";
        if (obj.has("location") && !obj.get("location").isJsonNull() && !obj.get("location").getAsString().isEmpty()) {
            location = obj.get("location").getAsString();
        }

        String description = "";
        if (obj.has("jobDescriptions") && obj.get("jobDescriptions").isJsonArray()) {
            JsonArray descs = obj.getAsJsonArray("jobDescriptions");
            if (descs.size() > 0) description = cleanHtml(descs.get(0).getAsString());
        }
        if (description.isEmpty()) description = title;

        String level = detectLevel(title);
        List<String> requirements = new ArrayList<>();
        if (obj.has("jobIndustry") && obj.get("jobIndustry").isJsonArray()) {
            JsonArray industries = obj.getAsJsonArray("jobIndustry");
            for (int i = 0; i < industries.size(); i++) {
                requirements.add(industries.get(i).getAsString());
            }
        }
        if (requirements.isEmpty()) {
            requirements = deriveRequirements(title, "");
        }

        JobDescription job = new JobDescription(id, title, company, description,
            requirements, location, "Not disclosed", level);
        job.setSource("live");
        job.setApplyUrl(url);
        job.setPostedDate("");
        return job;
    }

    private String detectLevel(String title) {
        String t = title.toLowerCase();
        if (t.contains("senior") || t.contains("lead") || t.contains("principal") || t.contains("architect") || t.contains("manager")) {
            return "Senior";
        }
        if (t.contains("junior") || t.contains("entry") || t.contains("intern") || t.contains("trainee")) {
            return "Junior";
        }
        return "Mid";
    }

    private String buildDescription(String title, String category, String level, String location) {
        return "We are hiring a " + level + " " + title + " to join our team" +
            (location != null && !location.isEmpty() && !location.equalsIgnoreCase("remote") ? " in " + location : "") + "." +
            " This is a real, currently-open position posted through our live job feed. " +
            (category != null && !category.isEmpty() ? "Category: " + category + ". " : "") +
            "Apply directly through the provided link to be considered for this opportunity.";
    }

    /**
     * Derive realistic skill requirements from job title keywords and category.
     */
    private List<String> deriveRequirements(String title, String category) {
        String t = title.toLowerCase();
        List<String> reqs = new ArrayList<>();
        String cat = category.toLowerCase();

        if (t.contains("frontend") || t.contains("front-end") || cat.contains("frontend")) {
            addSkills(reqs, SKILL_MAP.get("frontend"));
        } else if (t.contains("backend") || t.contains("back-end") || t.contains("java") || t.contains("python") || cat.contains("backend")) {
            addSkills(reqs, SKILL_MAP.get("backend"));
        } else if (t.contains("fullstack") || t.contains("full stack") || cat.contains("fullstack")) {
            addSkills(reqs, SKILL_MAP.get("fullstack"));
        } else if (t.contains("devops") || t.contains("site reliability") || t.contains("sre") || cat.contains("devops")) {
            addSkills(reqs, SKILL_MAP.get("devops"));
        } else if (t.contains("mobile") || t.contains("ios") || t.contains("android") || cat.contains("mobile")) {
            addSkills(reqs, SKILL_MAP.get("mobile"));
        } else if (t.contains("data") || t.contains("machine learning") || t.contains("ml") || t.contains("ai") || cat.contains("data")) {
            addSkills(reqs, SKILL_MAP.get("data"));
        } else if (t.contains("design") || t.contains("ux") || t.contains("ui") || cat.contains("design")) {
            addSkills(reqs, SKILL_MAP.get("design"));
        } else if (t.contains("marketing") || cat.contains("marketing")) {
            addSkills(reqs, SKILL_MAP.get("marketing"));
        } else if (t.contains("sales") || cat.contains("sales")) {
            addSkills(reqs, SKILL_MAP.get("sales"));
        } else if (t.contains("recruit") || t.contains("hr") || t.contains("human") || cat.contains("hr")) {
            addSkills(reqs, SKILL_MAP.get("hr"));
        } else {
            // Generic tech requirements
            addSkills(reqs, "Problem Solving, Communication, Team Collaboration, Git, Agile");
        }

        // Add experience level
        if (t.contains("senior") || t.contains("lead") || t.contains("principal")) {
            reqs.add("5+ years experience");
        } else if (t.contains("junior") || t.contains("entry") || t.contains("intern")) {
            reqs.add("Entry level - training provided");
        } else {
            reqs.add("3+ years experience");
        }

        // Add a soft-skill requirement
        reqs.add("Strong communication skills");

        return reqs;
    }

    private void addSkills(List<String> reqs, String skillsCsv) {
        if (skillsCsv == null || skillsCsv.isEmpty()) return;
        Arrays.stream(skillsCsv.split(","))
            .map(s -> s.trim())
            .filter(s -> !s.isEmpty())
            .limit(6)
            .forEach(reqs::add);
    }

    private String cleanHtml(String html) {
        if (html == null) return "";
        String text = html.replaceAll("<[^>]+>", " ");
        text = text.replaceAll("\\s+", " ").trim();
        return text.length() > 500 ? text.substring(0, 500) : text;
    }
}

