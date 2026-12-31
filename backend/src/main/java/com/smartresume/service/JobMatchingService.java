package com.smartresume.service;

import com.smartresume.model.JobDescription;
import com.smartresume.model.JobMatch;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

/**
 * Java port of the TypeScript job matching logic from geminiService.ts
 * Enhanced with improved semantic matching and category analysis.
 */
@Service
public class JobMatchingService {

    // Skill categories for intelligent matching
    private static final Map<String, List<String>> SKILL_CATEGORIES = new LinkedHashMap<>();
    
    static {
        SKILL_CATEGORIES.put("frontend", Arrays.asList(
            "javascript", "react", "vue", "angular", "html", "css", "typescript", "svelte"
        ));
        SKILL_CATEGORIES.put("backend", Arrays.asList(
            "python", "java", "node", "express", "django", "spring", "c#", "go", "rust"
        ));
        SKILL_CATEGORIES.put("database", Arrays.asList(
            "sql", "mongodb", "postgresql", "mysql", "redis", "cassandra", "elasticsearch"
        ));
        SKILL_CATEGORIES.put("devops", Arrays.asList(
            "docker", "kubernetes", "aws", "ci/cd", "jenkins", "terraform", "ansible"
        ));
        SKILL_CATEGORIES.put("mobile", Arrays.asList(
            "react native", "flutter", "ios", "android", "swift", "kotlin"
        ));
    }

    /**
     * Public initial jobs - matching the TypeScript INITIAL_JOBS from constants.ts
     */
    public List<JobDescription> getInitialJobs() {
        return Arrays.asList(
            new JobDescription("1", "Senior Frontend Engineer", "TechFlow Solutions",
                "We are looking for a React expert to build highly interactive UIs.",
                Arrays.asList("React", "TypeScript", "Tailwind CSS", "5+ years experience", "Testing (Jest/Cypress)"),
                "Remote", "$120k - $160k", "Senior"),
            
            new JobDescription("2", "AI/ML Researcher", "Neural Labs",
                "Help us build the next generation of LLM-based products.",
                Arrays.asList("Python", "PyTorch", "NLP", "Vector Databases", "PhD in CS or similar"),
                "San Francisco, CA", "$150k - $220k", "Senior"),
            
            new JobDescription("3", "Junior Web Developer", "StartUp Inc",
                "A great place to start your career in full-stack development.",
                Arrays.asList("HTML", "CSS", "JavaScript", "Node.js", "Problem Solving Skills"),
                "Austin, TX", "$70k - $90k", "Junior"),
            
            new JobDescription("4", "DevOps Engineer", "CloudScale Systems",
                "Manage and scale our cloud infrastructure across multiple regions.",
                Arrays.asList("Docker", "Kubernetes", "AWS", "Terraform", "CI/CD", "Linux"),
                "Seattle, WA", "$130k - $170k", "Mid"),
            
            new JobDescription("5", "Full Stack Developer", "Digital Innovations",
                "Build end-to-end features for our SaaS platform serving 500k+ users.",
                Arrays.asList("React", "Node.js", "PostgreSQL", "TypeScript", "AWS", "Redis"),
                "New York, NY", "$110k - $150k", "Mid")
        );
    }

    /**
     * Match resume text against job descriptions - port of matchJobs from TS
     */
    public List<JobMatch> matchJobs(String resumeText, List<JobDescription> jobs) {
        String resumeLower = resumeText.toLowerCase();
        Set<String> resumeWords = new HashSet<>(Arrays.asList(resumeText.toLowerCase().split("\\W+")));
        
        List<JobMatch> matches = new ArrayList<>();
        
        for (JobDescription job : jobs) {
            double matchScore = 0;
            List<String> matchReasons = new ArrayList<>();
            
            String jobDescLower = job.getDescription() != null ? job.getDescription().toLowerCase() : "";
            String jobTitleLower = job.getTitle() != null ? job.getTitle().toLowerCase() : "";
            
            // Match required keywords from job description
            String[] jobRequirements = jobDescLower.split("[,.;]");
            int requirementMatches = 0;
            int totalRequirements = 0;
            
            for (String requirement : jobRequirements) {
                String trimmed = requirement.trim();
                if (trimmed.isEmpty()) continue;
                totalRequirements++;
                
                String[] words = trimmed.split("\\s+");
                boolean matched = false;
                for (String w : words) {
                    if (resumeWords.contains(w) || resumeLower.contains(w)) {
                        matched = true;
                        break;
                    }
                }
                if (matched) {
                    requirementMatches++;
                    if (trimmed.length() > 40) trimmed = trimmed.substring(0, 40);
                    matchReasons.add("Matches: " + trimmed);
                }
            }
            
            // Calculate base match from requirements
            matchScore = totalRequirements > 0 ? (double) requirementMatches / totalRequirements * 60 : 30;
            
            // Check title/role relevance
            if (jobTitleLower.contains("engineer") && resumeLower.contains("engineer")) {
                matchScore += 15;
                matchReasons.add("Role: Engineer match");
            }
            if (jobTitleLower.contains("developer") && resumeLower.contains("developer")) {
                matchScore += 15;
                matchReasons.add("Role: Developer match");
            }
            if (jobTitleLower.contains("manager") && resumeLower.contains("manager")) {
                matchScore += 15;
                matchReasons.add("Role: Leadership match");
            }
            if (jobTitleLower.contains("devops") && resumeLower.contains("devops")) {
                matchScore += 15;
                matchReasons.add("Role: DevOps match");
            }
            if (jobTitleLower.contains("full stack") && (resumeLower.contains("full stack") || 
                (resumeLower.contains("frontend") && resumeLower.contains("backend")))) {
                matchScore += 15;
                matchReasons.add("Role: Full-Stack match");
            }
            
            // Check experience level
            String jobLevel = job.getLevel() != null ? job.getLevel().toLowerCase() : "";
            if (jobLevel.equals("junior") && !resumeLower.contains("senior") && !resumeLower.contains("lead")) {
                matchScore += 10;
                matchReasons.add("Experience: Junior level match");
            } else if (jobLevel.equals("senior") || jobLevel.equals("lead")) {
                if (resumeLower.contains("senior") || resumeLower.contains("lead") || resumeLower.contains("architect")) {
                    matchScore += 15;
                    matchReasons.add("Experience: Senior level match");
                }
            }
            
            // Check skill category overlap
            for (Map.Entry<String, List<String>> entry : SKILL_CATEGORIES.entrySet()) {
                String category = entry.getKey();
                List<String> skills = entry.getValue();
                
                long skillsInResume = skills.stream().filter(s -> resumeLower.contains(s)).count();
                long skillsInJob = skills.stream().filter(s -> jobDescLower.contains(s)).count();
                
                if (skillsInResume > 0 && skillsInJob > 0) {
                    double bonus = Math.min(10, (double) skillsInResume / skillsInJob * 10);
                    matchScore += bonus;
                    matchReasons.add("Skills: " + skillsInResume + "/" + skillsInJob + " " + category + " skills");
                }
            }
            
            // Clamp match score between 0-100
            matchScore = Math.min(100, Math.max(0, Math.round(matchScore)));
            
            // Build reasoning string
            String reasoning = matchReasons.size() > 3 ? 
                matchReasons.subList(0, 3).stream().collect(Collectors.joining("; ")) :
                matchReasons.stream().collect(Collectors.joining("; "));
            if (reasoning.isEmpty()) {
                reasoning = "Compatibility analyzed based on skills and experience";
            }
            
            matches.add(new JobMatch(job, (int) Math.round(matchScore), reasoning));
        }
        
        // Sort by match percentage descending
        matches.sort((a, b) -> Integer.compare(b.getMatchPercentage(), a.getMatchPercentage()));
        
        return matches;
    }
}

