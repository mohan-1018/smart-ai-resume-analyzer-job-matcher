package com.smartresume.service;

import com.smartresume.model.AnalysisResult;
import com.smartresume.model.AnalysisResponse;
import com.smartresume.model.Improvement;
import com.smartresume.model.JobMatchResult;
import com.smartresume.model.PriorityAction;
import com.smartresume.model.ResumeData;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Evidence-based resume analysis - the deterministic source of truth for the ATS score.
 *
 * 100 point model (every point is derived from text that really exists in the document):
 *   Contact information      10
 *   Section completeness     15
 *   Skills                   20
 *   Keywords                 15
 *   Experience / projects    15
 *   ATS readability          10
 *   Content quality          10
 *   Job alignment             5
 *
 * There is no default score, no random score and no invented content: a category that is
 * absent simply earns fewer points, which makes the result explainable and reproducible.
 */
@Service
public class ResumeAnalysisService {

    private static final Logger logger = LoggerFactory.getLogger(ResumeAnalysisService.class);

    private static final Map<String, List<String>> TECHNICAL_KEYWORDS = new LinkedHashMap<>();

    static {
        TECHNICAL_KEYWORDS.put("frontend", Arrays.asList(
            "javascript", "react", "vue", "angular", "html", "css", "typescript",
            "next.js", "webpack", "tailwind", "sass", "redux", "jquery"
        ));
        TECHNICAL_KEYWORDS.put("backend", Arrays.asList(
            "python", "java", "c#", "golang", "node", "express", "django",
            "spring", "fastapi", "ruby", "php", "rust", "kotlin"
        ));
        TECHNICAL_KEYWORDS.put("database", Arrays.asList(
            "sql", "mysql", "postgresql", "mongodb", "redis", "cassandra",
            "elasticsearch", "oracle", "sqlite", "dynamodb"
        ));
        TECHNICAL_KEYWORDS.put("cloud", Arrays.asList(
            "aws", "azure", "gcp", "docker", "kubernetes", "terraform",
            "cloudformation", "lambda", "ec2", "s3"
        ));
        TECHNICAL_KEYWORDS.put("devops", Arrays.asList(
            "ci/cd", "jenkins", "gitlab", "github", "docker", "kubernetes",
            "terraform", "ansible", "puppet", "chef", "argo"
        ));
        TECHNICAL_KEYWORDS.put("soft", Arrays.asList(
            "leadership", "management", "communication", "agile", "scrum",
            "team", "mentoring", "problem-solving", "analytical", "collaboration"
        ));
    }

    /** Convenience overload - no job description supplied. */
    public AnalysisResponse analyzeResume(String text) {
        return analyzeResume(text, null);
    }

    /**
     * @param text           the extracted resume text (the single source of truth)
     * @param jobDescription optional job description. When present, keywords and the
     *                       job-alignment score come from a real comparison; without one
     *                       no job-specific gaps are invented.
     */
    public AnalysisResponse analyzeResume(String text, String jobDescription) {
        String safeText = text == null ? "" : text;
        String lowerText = safeText.toLowerCase(Locale.ROOT);
        String[] lines = safeText.split("\\r?\\n");
        int wordCount = safeText.trim().isEmpty() ? 0 : safeText.trim().split("\\s+").length;

        // Only what is genuinely present in the document.
        String email = extractEmail(safeText);
        String phone = extractPhone(safeText);
        String name = extractCandidateName(lines);

        // Job description keywords (empty when no JD was supplied - we never guess them).
        List<String> jobKeywords = extractJobKeywords(jobDescription);
        String lowerJobDescription = jobDescription == null ? "" : jobDescription.toLowerCase(Locale.ROOT);
        List<String> foundKeywords = new ArrayList<>();
        Map<String, List<String>> keywordsByCategory = new LinkedHashMap<>();
        int keywordCount = 0;
        for (Map.Entry<String, List<String>> entry : TECHNICAL_KEYWORDS.entrySet()) {
            List<String> categoryKeywords = new ArrayList<>();
            for (String keyword : entry.getValue()) {
                if (lowerText.contains(keyword)) {
                    keywordCount++;
                    foundKeywords.add(keyword);
                    categoryKeywords.add(keyword);
                }
            }
            if (!categoryKeywords.isEmpty()) {
                keywordsByCategory.put(entry.getKey(), categoryKeywords);
            }
        }
// ---------- Structural evidence taken from the document ----------
        boolean hasMetrics = Pattern.compile("\\d+%|\\$\\d+|increased|improved|reduced|saved|gained",
            Pattern.CASE_INSENSITIVE).matcher(safeText).find();
        boolean hasEducation = DEGREE_PATTERN.matcher(safeText).find();
        boolean hasExperience = Pattern.compile("experience|employment|work history|professional history",
            Pattern.CASE_INSENSITIVE).matcher(safeText).find();
        boolean hasProjects = Pattern.compile("project|portfolio|developed|built|implemented",
            Pattern.CASE_INSENSITIVE).matcher(safeText).find();
        boolean hasSummary = Pattern.compile("summary|objective|profile",
            Pattern.CASE_INSENSITIVE).matcher(safeText).find();
        boolean hasSkillsSection = Pattern.compile("skills|technologies|technical skills|competencies",
            Pattern.CASE_INSENSITIVE).matcher(safeText).find();
        boolean hasActionVerbs = Pattern.compile("led|built|created|developed|managed|delivered|implemented|optimized|designed|launched",
            Pattern.CASE_INSENSITIVE).matcher(safeText).find();
        boolean hasBullets = safeText.contains("- ") || safeText.contains("* ") || safeText.indexOf(8226) >= 0;

        // ---------- 100 point scoring ----------
        int contactPoints = (email.isEmpty() ? 0 : 5) + (phone.isEmpty() ? 0 : 5);

        int sectionCount = 0;
        sectionCount += hasSummary ? 1 : 0;
        sectionCount += hasExperience ? 1 : 0;
        sectionCount += hasEducation ? 1 : 0;
        sectionCount += (hasSkillsSection || keywordCount > 0) ? 1 : 0;
        sectionCount += hasProjects ? 1 : 0;
        int sectionPoints = Math.min(15, sectionCount * 3);

        int skillsPoints = Math.min(20, keywordCount * 2);

        int matchedJobKeywords = jobKeywords.isEmpty() ? 0 : countMatched(jobKeywords, lowerText);
        int keywordPoints;
        if (jobKeywords.isEmpty()) {
            keywordPoints = Math.min(15, keywordCount + keywordsByCategory.size() * 2);
        } else {
            keywordPoints = Math.max(0, Math.min(15,
                (int) Math.round(15.0 * matchedJobKeywords / jobKeywords.size())));
        }

        int experiencePoints = Math.min(15,
            (hasExperience ? 7 : 0) + (hasProjects ? 4 : 0)
                + (wordCount >= 250 ? 4 : wordCount >= 100 ? 2 : 0));

        int readabilityPoints = Math.min(10,
            (lines.length >= 8 ? 4 : lines.length >= 4 ? 2 : 0)
                + (wordCount >= 250 ? 3 : wordCount >= 100 ? 1 : 0)
                + (hasBullets ? 3 : 0));

        int contentQualityPoints = Math.min(10,
            (hasMetrics ? 4 : 0) + (hasActionVerbs ? 3 : 0) + (wordCount >= 150 ? 3 : 1));

        int alignmentPoints;
        if (jobKeywords.isEmpty()) {
            alignmentPoints = Math.min(3, keywordsByCategory.size());
        } else {
            alignmentPoints = Math.max(0, Math.min(5,
                (int) Math.round(5.0 * matchedJobKeywords / jobKeywords.size())));
        }

        int atsScore = contactPoints + sectionPoints + skillsPoints + keywordPoints
            + experiencePoints + readabilityPoints + contentQualityPoints + alignmentPoints;

        logger.debug("ATS breakdown: contact={}, sections={}, skills={}, keywords={}, experience={}, "
                + "readability={}, content={}, alignment={}, total={}",
            contactPoints, sectionPoints, skillsPoints, keywordPoints, experiencePoints,
            readabilityPoints, contentQualityPoints, alignmentPoints, atsScore);

        int formattingScore = readabilityPoints * 10;
        int categoryCount = keywordsByCategory.size();
        int keywordMatchScore = Math.min(100, Math.round(keywordPoints * 100f / 15f));

// ---------- Evidence-based narrative ----------
        List<String> suggestions = generateSuggestions(safeText, lowerText, wordCount, keywordCount,
            hasMetrics, hasEducation, jobKeywords, lowerJobDescription);
        List<String> strengths = generateStrengths(wordCount, hasMetrics, keywordCount,
            hasEducation, lines.length, categoryCount, !email.isEmpty(), !phone.isEmpty(),
            hasExperience, hasProjects, hasSummary, hasSkillsSection);
        List<String> weaknesses = generateWeaknesses(wordCount, keywordCount, hasMetrics,
            atsScore, hasEducation, categoryCount);

        // Keyword gap: ONLY from a real job description.
        List<String> matchingKeywords = new ArrayList<>();
        List<String> missingKeywords = new ArrayList<>();
        for (String keyword : jobKeywords) {
            if (lowerText.contains(keyword)) {
                matchingKeywords.add(keyword);
            } else {
                missingKeywords.add(keyword);
            }
        }

        List<Improvement> improvements = generateImprovementDetails(wordCount, keywordCount,
            hasMetrics, hasEducation, hasSummary, hasSkillsSection, hasExperience, hasProjects,
            hasBullets, !email.isEmpty(), !phone.isEmpty(), missingKeywords);

        List<PriorityAction> priorityActions = buildPriorityActions(contactPoints, sectionPoints,
            skillsPoints, keywordPoints, experiencePoints, readabilityPoints,
            contentQualityPoints, alignmentPoints);

        JobMatchResult jobMatch = null;
        if (!jobKeywords.isEmpty()) {
            int matchPercentage = Math.round(100f * matchingKeywords.size() / jobKeywords.size());
            jobMatch = new JobMatchResult(true, matchPercentage, matchingKeywords, missingKeywords);
            if (matchPercentage < 50) {
                jobMatch.getNotes().add("Fewer than half of the job description keywords appear in the resume. "
                    + "Mirror the wording used in the posting for the skills you genuinely have.");
            } else if (matchPercentage < 75) {
                jobMatch.getNotes().add("A solid overlap. Adding the missing keywords where they are genuinely "
                    + "true (skills section, project descriptions) will raise the match.");
            } else {
                jobMatch.getNotes().add("Strong keyword alignment with this job description.");
            }
            jobMatch.getNotes().add(jobKeywords.size()
                + " keywords were extracted from the job description you supplied.");
        }

        // Nothing here is invented: data that is absent from the document stays empty.
        ResumeData resumeData = new ResumeData(
            name,
            email,
            phone,
            new ArrayList<>(new LinkedHashSet<>(foundKeywords)),
            extractEducation(lines),
            extractExperience(lines),
            extractSummary(lines)
        );

        AnalysisResult analysis = new AnalysisResult(
            atsScore,
            formattingScore,
            keywordMatchScore,
            strengths,
            weaknesses,
            suggestions.size() > 8 ? suggestions.subList(0, 8) : suggestions,
            missingKeywords
        );
        analysis.setContactScore(contactPoints);
        analysis.setSectionScore(sectionPoints);
        analysis.setSkillsScore(skillsPoints);
        analysis.setKeywordsScore(keywordPoints);
        analysis.setExperienceScore(experiencePoints);
        analysis.setReadabilityScore(readabilityPoints);
        analysis.setContentQualityScore(contentQualityPoints);
        analysis.setJobAlignmentScore(alignmentPoints);
        analysis.setKeywordsFound(new ArrayList<>(new LinkedHashSet<>(foundKeywords)));
        analysis.setImprovements(improvements);
        analysis.setPriorityActions(priorityActions);
        analysis.setJobMatch(jobMatch);
        analysis.setScoreAvailable(wordCount > 0);

        return new AnalysisResponse(resumeData, analysis);
    }

    private String extractEmail(String text) {
        Matcher matcher = Pattern.compile("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}").matcher(text);
        return matcher.find() ? matcher.group() : "";
    }

    private String extractPhone(String text) {
        Matcher matcher = Pattern.compile("\\+?[(]?[0-9][0-9 ().-]{6,}[0-9]").matcher(text);
        while (matcher.find()) {
            String value = matcher.group().trim();
            String digits = value.replaceAll("[^0-9]", "");
            if (digits.length() >= 7 && digits.length() <= 15
                    && !value.matches("[0-9]{4} ?- ?[0-9]{4}")) {
                return value;
            }
        }
        return "";
    }

    private List<String> generateSuggestions(String text, String lowerText, int wordCount,
            int keywordCount, boolean hasMetrics, boolean hasEducation,
            List<String> jobKeywords, String lowerJobDescription) {
        List<String> suggestions = new ArrayList<>();

        if (wordCount > 0 && wordCount < 300) {
            suggestions.add("Expand each role with two or three bullets that describe what you did and the result.");
        }
        if (!hasMetrics) {
            suggestions.add("Quantify your impact: add percentages, volumes, time saved, revenue or cost to at least three bullets.");
        }
        if (keywordCount < 5) {
            suggestions.add("Name the tools, platforms and methods you have genuinely used so the ATS can match you.");
        }
        if (!lowerText.contains("led") && !lowerText.contains("delivered")
                && !lowerText.contains("improved") && !lowerText.contains("built")) {
            suggestions.add("Start each bullet with a strong action verb (delivered, improved, built, led).");
        }
        if (!lowerText.matches("(?s).*(19|20)[0-9]{2}.*")) {
            suggestions.add("Add dates to each role so the ATS can build an accurate timeline.");
        }
        if (!hasEducation) {
            suggestions.add("Add an education or training line with the qualification, institution and year.");
        }

        if (!jobKeywords.isEmpty()) {
            List<String> missing = new ArrayList<>();
            for (String keyword : jobKeywords) {
                if (!lowerText.contains(keyword)) missing.add(keyword);
            }
            if (!missing.isEmpty()) {
                int limit = Math.min(8, missing.size());
                suggestions.add("Add these job-description keywords where they are genuinely true: "
                    + String.join(", ", missing.subList(0, limit)));
            } else {
                suggestions.add("Your resume already contains every keyword found in the job description you supplied.");
            }
            if (lowerJobDescription.contains("responsibilit") && !lowerText.contains("responsibilit")) {
                suggestions.add("Mirror the responsibilities listed in the posting so a recruiter can map your experience line by line.");
            }
        }

        return suggestions;
    }

    private List<String> generateStrengths(int wordCount, boolean hasMetrics, int keywordCount,
            boolean hasEducation, int lineCount, int categoryCount, boolean hasEmail,
            boolean hasPhone, boolean hasExperience, boolean hasProjects, boolean hasSummary,
            boolean hasSkillsSection) {
        List<String> strengths = new ArrayList<>();

        if (keywordCount >= 10) {
            strengths.add("Strong technical skills coverage (" + keywordCount + " recognised skills)");
        } else if (keywordCount > 0 && hasSkillsSection) {
            strengths.add("Clearly lists relevant skills (" + keywordCount + " recognised)");
        }
        if (hasProjects) strengths.add("Includes project or implementation-focused work");
        if (hasMetrics) strengths.add("Backs up claims with quantifiable achievements and metrics");
        if (hasExperience) strengths.add("Includes professional experience with role context");
        if (hasEducation) strengths.add("Education and training details are clearly presented");
        if (hasSummary) strengths.add("Opens with a concise professional summary or objective");
        if (hasEmail && hasPhone) strengths.add("Provides both an email address and a phone number");
        if (categoryCount >= 3) strengths.add("Skills span several areas (" + categoryCount + " categories detected)");
        if (wordCount >= 250 && wordCount <= 900) strengths.add("Resume length is appropriate for ATS parsing");
        if (lineCount > 10) strengths.add("Uses multiple organised resume sections");

        return strengths;
    }

    private List<String> generateWeaknesses(int wordCount, int keywordCount, boolean hasMetrics,
            int atsScore, boolean hasEducation, int categoryCount) {
        List<String> weaknesses = new ArrayList<>();

        if (wordCount > 0 && wordCount < 200) weaknesses.add("The resume is very brief - add more detail to each role");
        if (wordCount > 900) weaknesses.add("The resume is long - condense it to one or two pages");
        if (keywordCount < 3) weaknesses.add("Few recognisable skills - name the tools and methods you have used");
        if (!hasMetrics) weaknesses.add("No quantifiable achievements - add numbers and percentages");
        if (keywordCount >= 3 && keywordCount < 10) weaknesses.add("Skill list is thin - add the remaining tools you genuinely use");
        if (!hasEducation) weaknesses.add("No education or training section was found");
        if (categoryCount < 2 && keywordCount > 0) weaknesses.add("Skills cover a single area - list the full range you have used");
        if (wordCount > 0 && atsScore < 60) weaknesses.add("Several ATS categories scored low - work through the priority action plan below");

        return weaknesses;
    }

// ==================== Evidence extraction helpers ====================

    private static final Pattern DEGREE_PATTERN = Pattern.compile(
        "bachelor|master|b\\.s\\.|m\\.s\\.|b\\.tech|m\\.tech|mba|phd|doctorate|diploma|associate degree|university|college",
        Pattern.CASE_INSENSITIVE);
    private static final Pattern INSTITUTION_PATTERN = Pattern.compile(
        "university|college|institute|school|academy|polytechnic", Pattern.CASE_INSENSITIVE);
    private static final Pattern ROLE_PATTERN = Pattern.compile(
        "engineer|developer|manager|analyst|coordinator|intern|assistant|consultant|designer|administrator"
        + "|specialist|lead|architect|scientist|technician|executive|officer|supervisor|associate|accountant"
        + "|nurse|teacher|trainee", Pattern.CASE_INSENSITIVE);
    private static final Pattern SECTION_HEADING_PATTERN = Pattern.compile(
        "^(summary|objective|profile|about me|professional summary|career objective|experience"
        + "|work experience|professional experience|employment|education|academic background|skills"
        + "|technical skills|projects|certifications|training|interests|availability|achievements"
        + "|languages|references|contact)[: ]*$", Pattern.CASE_INSENSITIVE);
    private static final List<String> EXTRA_JOB_KEYWORDS = Arrays.asList(
        "excel", "power bi", "tableau", "sap", "salesforce", "jira", "confluence", "linux", "rest api",
        "microservices", "graphql", "spring boot", "react native", "flutter", "swift", "matlab", "autocad",
        "solidworks", "ansys", "plc", "scada", "inventory management", "supply chain", "logistics",
        "customer service", "vendor management", "budgeting", "forecasting", "risk management",
        "stakeholder management", "data analysis", "machine learning", "deep learning", "nlp", "etl",
        "selenium", "pytest", "junit", "jest", "cypress", "unit testing", "accessibility",
        "responsive design", "rest", "soap", "oauth", "jwt", "documentation", "testing", "deployment"
    );

    /** First realistic name line - never a heading, an email address or a phone number. */
    private String extractCandidateName(String[] lines) {
        for (String rawLine : lines) {
            String line = rawLine == null ? "" : rawLine.trim();
            if (line.isEmpty() || line.length() > 60) continue;
            String lower = line.toLowerCase(Locale.ROOT);
            if (lower.contains("@")) continue;
            if (lower.contains("http") || lower.contains("www.")) continue;
            if (line.replaceAll("[^0-9]", "").length() >= 7) continue;
            if (SECTION_HEADING_PATTERN.matcher(lower).matches()) continue;
            return line;
        }
        return "";
    }

    /** Education entries that actually appear in the document (max 3, nothing invented). */
    private List<ResumeData.Education> extractEducation(String[] lines) {
        List<ResumeData.Education> education = new ArrayList<>();
        for (int index = 0; index < lines.length && education.size() < 3; index++) {
            String line = lines[index] == null ? "" : lines[index].trim();
            if (line.isEmpty() || line.length() > 140) continue;
            if (!DEGREE_PATTERN.matcher(line).find()) continue;
            String institution = "";
            String year = firstYear(line);
            for (int offset = 1; offset <= 2 && index + offset < lines.length; offset++) {
                String next = lines[index + offset] == null ? "" : lines[index + offset].trim();
                if (next.isEmpty()) continue;
                String lowerNext = next.toLowerCase(Locale.ROOT);
                if (institution.isEmpty() && next.length() <= 100
                        && INSTITUTION_PATTERN.matcher(lowerNext).find()) {
                    institution = next;
                }
                if (year.isEmpty()) year = firstYear(next);
            }
            education.add(new ResumeData.Education(line, institution, year));
        }
        return education;
    }

    /** Role lines that actually appear in the document (max 4, nothing invented). */
    private List<ResumeData.Experience> extractExperience(String[] lines) {
        List<ResumeData.Experience> experience = new ArrayList<>();
        for (int index = 0; index < lines.length && experience.size() < 4; index++) {
            String line = lines[index] == null ? "" : lines[index].trim();
            if (line.isEmpty() || line.length() > 120) continue;
            if (!ROLE_PATTERN.matcher(line).find()) continue;
            String company = "";
            for (int offset = 1; offset <= 2 && index + offset < lines.length; offset++) {
                String next = lines[index + offset] == null ? "" : lines[index + offset].trim();
                if (next.isEmpty() || next.length() > 80) continue;
                if (ROLE_PATTERN.matcher(next).find() || DEGREE_PATTERN.matcher(next).find()) continue;
                if (SECTION_HEADING_PATTERN.matcher(next.toLowerCase(Locale.ROOT)).matches()) continue;
                company = next;
                break;
            }
            experience.add(new ResumeData.Experience(line, company, firstYear(line), ""));
        }
        return experience;
    }

    /** Summary / objective text copied from the document, or "" when there is none. */
    private String extractSummary(String[] lines) {
        for (int index = 0; index < lines.length; index++) {
            String line = lines[index] == null ? "" : lines[index].trim();
            String lower = line.toLowerCase(Locale.ROOT);
            if (!(lower.startsWith("summary") || lower.startsWith("objective") || lower.startsWith("profile")
                    || lower.startsWith("about me") || lower.startsWith("career objective")
                    || lower.startsWith("professional summary"))) continue;
            StringBuilder summary = new StringBuilder();
            for (int offset = 1; offset <= 4 && index + offset < lines.length; offset++) {
                String next = lines[index + offset] == null ? "" : lines[index + offset].trim();
                if (next.isEmpty()) break;
                if (SECTION_HEADING_PATTERN.matcher(next.toLowerCase(Locale.ROOT)).matches()) break;
                if (summary.length() > 0) summary.append(' ');
                summary.append(next);
                if (summary.length() > 600) break;
            }
            if (summary.length() > 0) {
                String value = summary.toString();
                return value.length() > 600 ? value.substring(0, 600) : value;
            }
        }
        return "";
    }

    private String firstYear(String text) {
        if (text == null || text.isEmpty()) return "";
        Matcher matcher = Pattern.compile("\\b(19|20)\\d{2}\\b").matcher(text);
        return matcher.find() ? matcher.group() : "";
    }

    /** Keywords taken from a job description the user supplied (never invented). */
    private List<String> extractJobKeywords(String jobDescription) {
        LinkedHashSet<String> unique = new LinkedHashSet<>();
        if (jobDescription == null || jobDescription.isBlank()) return new ArrayList<>(unique);
        String lower = jobDescription.toLowerCase(Locale.ROOT);
        for (List<String> group : TECHNICAL_KEYWORDS.values()) {
            for (String keyword : group) {
                if (lower.contains(keyword)) unique.add(keyword);
            }
        }
        for (String keyword : EXTRA_JOB_KEYWORDS) {
            if (lower.contains(keyword)) unique.add(keyword);
        }
        return new ArrayList<>(unique);
    }

    private int countMatched(List<String> keywords, String lowerText) {
        int matched = 0;
        for (String keyword : keywords) {
            if (lowerText.contains(keyword.toLowerCase(Locale.ROOT))) matched++;
        }
        return matched;
    }

// ==================== Improvement areas ====================

    /** WHAT is wrong, WHY it matters, HOW to fix it and an EXAMPLE - only when evidenced. */
    private List<Improvement> generateImprovementDetails(int wordCount, int keywordCount,
            boolean hasMetrics, boolean hasEducation, boolean hasSummary, boolean hasSkillsSection,
            boolean hasExperience, boolean hasProjects, boolean hasBullets, boolean hasEmail,
            boolean hasPhone, List<String> missingKeywords) {
        List<Improvement> improvements = new ArrayList<>();

        if (!hasMetrics) {
            improvements.add(new Improvement("Quantified impact",
                "The resume lists duties but no measurable result.",
                "Recruiters and ATS ranking prefer evidence of impact over task descriptions.",
                "Add a number to at least three bullet points: percentage, time saved, volume handled, revenue or cost.",
                "Improved delivery accuracy by 18% by reviewing delayed and damaged orders every morning."));
        }
        if (hasExperience && !hasProjects && keywordCount > 0) {
            improvements.add(new Improvement("Project / delivery evidence",
                "Experience is described without a project that shows what you actually built or delivered.",
                "A concrete project proves your technical contribution far better than a job title.",
                "Describe one project using Action + Technology + Result.",
                "Developed an IoT-based energy monitoring dashboard using ESP32 and Python to collect and visualise live energy data."));
        }
        if (!hasSkillsSection) {
            improvements.add(new Improvement("Skills section",
                "There is no clearly labelled skills section.",
                "ATS parsers look for a dedicated skills block to match you against the job requirements.",
                "Add a short Skills heading listing the tools and technologies you have genuinely used.",
                "Skills: Python, SQL, Excel, Power BI, Git, problem solving."));
        }
        if (!hasEducation) {
            improvements.add(new Improvement("Education",
                "No education or training information was found.",
                "Many ATS filters require a degree, diploma or certification field to be present.",
                "Add a short education line with the qualification, institution and year.",
                "B.Sc. Computer Science, Example University, 2022."));
        }
        if (!hasEmail || !hasPhone) {
            String missing = (!hasEmail ? "an email address" : "")
                + (!hasEmail && !hasPhone ? " and " : "") + (!hasPhone ? "a phone number" : "");
            improvements.add(new Improvement("Contact information",
                "The resume is missing " + missing + ".",
                "Recruiters cannot shortlist a candidate they cannot contact, and ATS contact parsing fails.",
                "Put the email address and phone number in plain text at the top of the resume.",
                "morgan@example.com | (555) 123-4567"));
        }
        if (!hasSummary) {
            improvements.add(new Improvement("Professional summary",
                "The resume opens without a summary or objective statement.",
                "The first three lines decide whether a recruiter keeps reading.",
                "Add a two-line summary naming your role, years of experience and strongest skills.",
                "Operations professional with six years coordinating warehouse scheduling and customer deliveries."));
        }
        if (wordCount > 0 && wordCount < 200) {
            improvements.add(new Improvement("Resume depth",
                "The document is very short (" + wordCount + " words).",
                "There is not enough evidence for the ATS to match you against the requirements.",
                "Expand each role with two or three bullets describing what you did and the result.",
                "Handled 40+ customer enquiries per shift and kept the counter area tidy and fully stocked."));
        } else if (wordCount > 900) {
            improvements.add(new Improvement("Resume length",
                "The document is long (" + wordCount + " words).",
                "Long resumes are truncated or skipped during shortlisting.",
                "Trim to one or two pages and remove content that does not support your target role.",
                "Keep only the most recent 8-10 years of relevant experience in full detail."));
        }
        if (!hasBullets) {
            improvements.add(new Improvement("ATS readability",
                "Bullet points were not detected in the document.",
                "Plain paragraphs are harder for an ATS to parse into achievements.",
                "Convert each responsibility into a single short bullet point.",
                "- Resolved customer complaints and documented recurring issues for follow up."));
        }
        if (!missingKeywords.isEmpty()) {
            int limit = Math.min(8, missingKeywords.size());
            improvements.add(new Improvement("Job description keywords",
                "These keywords from the job description are missing from the resume: "
                    + String.join(", ", missingKeywords.subList(0, limit)) + ".",
                "ATS matching scores are driven by keyword overlap with the specific posting.",
                "Add the keywords that are genuinely true for you, using the exact wording from the posting.",
                "Include inventory management in the skills line if you really tracked stock levels."));
        }
        if (keywordCount == 0) {
            improvements.add(new Improvement("Recognisable skills",
                "No common technical or professional skills were recognised in the text.",
                "A keyword-free resume matches almost no job description.",
                "Name the tools, platforms and methods you have used.",
                "Skills: Excel, SQL, customer service, inventory management."));
        }
        return improvements;
    }

// ==================== Priority Action Plan ====================

    /** Ordered by how many ATS points each fix can recover - never invented work. */
    private List<PriorityAction> buildPriorityActions(int contactPoints, int sectionPoints,
            int skillsPoints, int keywordPoints, int experiencePoints, int readabilityPoints,
            int contentQualityPoints, int alignmentPoints) {
        List<PriorityAction> actions = new ArrayList<>();
        addGap(actions, 10 - contactPoints, "Contact information",
            "Add the missing contact details so a recruiter can reach you.");
        addGap(actions, 15 - sectionPoints, "Resume sections",
            "Add the missing sections: summary, skills, education, experience or projects.");
        addGap(actions, 20 - skillsPoints, "Skills",
            "List the tools and technologies you genuinely used; 10 evidenced skills earn full marks.");
        addGap(actions, 15 - keywordPoints, "Keywords",
            "Mirror the wording of the job description for the skills you actually have.");
        addGap(actions, 15 - experiencePoints, "Experience / projects",
            "Add role context, dated history and one project with a measurable result.");
        addGap(actions, 10 - readabilityPoints, "ATS readability",
            "Use short bullet points and standard section headings, and keep the resume to two pages.");
        addGap(actions, 10 - contentQualityPoints, "Content quality",
            "Replace duty statements with achievements that include numbers and action verbs.");
        addGap(actions, 5 - alignmentPoints, "Job alignment",
            "Paste the target job description to get an exact keyword comparison.");

        actions.sort((left, right) -> Integer.compare(right.getPotentialPoints(), left.getPotentialPoints()));
        List<PriorityAction> top = new ArrayList<>();
        for (PriorityAction action : actions) {
            if (top.size() >= 5) break;
            action.setPriority(top.size() + 1);
            top.add(action);
        }
        return top;
    }

    private void addGap(List<PriorityAction> actions, int gap, String area, String action) {
        if (gap <= 0) return;
        actions.add(new PriorityAction(0, area, action, gap));
    }

}
