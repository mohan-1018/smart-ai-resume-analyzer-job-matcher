package com.smartresume.controller;

import com.smartresume.model.AnalysisResponse;
import com.smartresume.model.AnalysisResult;
import com.smartresume.model.ResumeData;
import com.smartresume.service.CandidateService;
import com.smartresume.service.GeminiService;
import com.smartresume.service.PdfParsingService;
import com.smartresume.service.ResumeAnalysisService;
import com.smartresume.service.StatsService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.HashMap;
import java.util.Map;
import java.util.Base64;
import java.util.Objects;

@RestController
@RequestMapping("/api/resume")
public class ResumeController {

    private static final Logger logger = LoggerFactory.getLogger(ResumeController.class);

    private final ResumeAnalysisService analysisService;
    private final PdfParsingService pdfParsingService;
    private final GeminiService geminiService;
    private final StatsService statsService;
    private final CandidateService candidateService;

    public ResumeController(ResumeAnalysisService analysisService,
                            PdfParsingService pdfParsingService,
                            GeminiService geminiService,
                            StatsService statsService,
                            CandidateService candidateService) {
        this.analysisService = analysisService;
        this.pdfParsingService = pdfParsingService;
        this.geminiService = geminiService;
        this.statsService = statsService;
        this.candidateService = candidateService;
    }

    /**
     * POST /api/resume/analyze - Analyze resume text content
     */
    @PostMapping("/analyze")
    public ResponseEntity<?> analyzeText(@RequestBody Map<String, String> body) {
        try {
            String text = body.get("text");
            if (text == null || text.trim().isEmpty()) {
                return ResponseEntity.badRequest()
                    .body(Map.of("error", "No resume text provided"));
            }

            AnalysisResponse result = analyzeTextWithAiFallback(text);
            statsService.incrementResumesAnalyzed();
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("error", "Analysis failed: " + e.getMessage()));
        }
    }

    /**
     * POST /api/resume/analyze/pdf - Analyze a PDF resume file
     */
    @PostMapping("/analyze/pdf")
    public ResponseEntity<?> analyzePdf(@RequestParam("file") MultipartFile file) {
        try {
            if (file.isEmpty()) {
                return ResponseEntity.badRequest()
                    .body(Map.of("error", "No file uploaded"));
            }
            if (!"application/pdf".equals(file.getContentType())) {
                return ResponseEntity.badRequest()
                    .body(Map.of("error", "Only PDF files are supported by this endpoint"));
            }

            // Extract text from PDF using Apache PDFBox
            String resumeText = pdfParsingService.extractTextFromPdf(file);
            if (resumeText == null || resumeText.trim().isEmpty()) {
                return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY)
                    .body(Map.of("error", "No text could be extracted from this PDF"));
            }
            System.out.println("Resume text extracted: " + resumeText.length() + " characters");
            
            // Analyze the extracted text
            AnalysisResponse result = analyzeTextWithAiFallback(resumeText);
            statsService.incrementResumesAnalyzed();
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("error", "PDF analysis failed: " + e.getMessage()));
        }
    }

    @PostMapping("/analyze/document")
    public ResponseEntity<?> analyzeDocument(@RequestParam("file") MultipartFile file) {
        try {
            logger.info("UPLOAD RECEIVED filename={} contentType={} size={}",
                file.getOriginalFilename(), file.getContentType(), file.getSize());
            if (file.isEmpty()) return ResponseEntity.badRequest().body(Map.of("error", "No file uploaded"));
            String contentType = file.getContentType();
            String filename = Objects.toString(file.getOriginalFilename(), "").toLowerCase();
            boolean pdf = "application/pdf".equalsIgnoreCase(contentType) || filename.endsWith(".pdf");
            boolean docx = "application/vnd.openxmlformats-officedocument.wordprocessingml.document".equalsIgnoreCase(contentType)
                || filename.endsWith(".docx");
            if (!pdf && !docx) {
                return ResponseEntity.badRequest().body(Map.of("error", "Only PDF and DOCX files are supported"));
            }
            logger.info("FILE SAVED filename={} storage=in-memory-multipart", file.getOriginalFilename());
            logger.info("EXTRACTION STARTED filename={}", file.getOriginalFilename());
            String text = pdfParsingService.extractTextFromDocument(file);
            if (text == null || text.trim().isEmpty()) {
                return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY)
                        .body(Map.of("error", "Unable to extract text from this document."));
            }
            logger.info("EXTRACTION COMPLETED filename={} textLength={}", file.getOriginalFilename(), text.length());
            AnalysisResponse result = analyzeTextWithAiFallback(text);
            statsService.incrementResumesAnalyzed();
            candidateService.saveCandidate(result.getResumeData(), result.getAnalysis(), text, file.getOriginalFilename());
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("error", "Document analysis failed: " + e.getMessage()));
        }
    }

    @PostMapping("/analyze/image")
    public ResponseEntity<?> analyzeImage(@RequestParam("file") MultipartFile file) {
        try {
            String contentTypeHeader = file.getContentType();
            String rawContentType = contentTypeHeader != null ? contentTypeHeader.toLowerCase() : "";
            String filename = Objects.toString(file.getOriginalFilename(), "").toLowerCase();
            logger.info("IMAGE UPLOAD RECEIVED filename={} contentType={} size={}",
                file.getOriginalFilename(), rawContentType, file.getSize());
            if (file.isEmpty()) return ResponseEntity.badRequest().body(Map.of("error", "No file uploaded"));
            boolean isImage = rawContentType.startsWith("image/") || filename.endsWith(".jpg")
                || filename.endsWith(".jpeg") || filename.endsWith(".png") || filename.endsWith(".webp");
            if (!isImage) {
                return ResponseEntity.badRequest().body(Map.of("error", "Only JPG, PNG, and WebP image files are supported"));
            }
            String contentType = filename.endsWith(".png") ? "image/png" : "image/jpeg";
            String prompt = "Extract this resume into JSON with resumeData and analysis fields. "
                + "Include skills, sections, keywords, missingKeywords, projects, experience, "
                + "formatting issues, and job relevance. Do not invent an ATS score.";
            logger.info("IMAGE PROVIDER REQUEST filename={} provider=Google Gemini mimeType={}",
                file.getOriginalFilename(), contentType);
            String encoded = Base64.getEncoder().encodeToString(file.getBytes());
            String cleaned = geminiService.analyze(prompt, encoded, contentType)
                .replace("```json", "").replace("```", "").trim();
            com.google.gson.JsonObject normalized = normalizeAnalysisJson(cleaned);
            AnalysisResponse aiResult = new com.google.gson.Gson().fromJson(normalized, AnalysisResponse.class);
            if (aiResult == null || aiResult.getResumeData() == null || aiResult.getAnalysis() == null) {
                throw new IllegalStateException("AI returned no usable resume analysis");
            }

            ResumeData data = aiResult.getResumeData();
            String actualText = String.join("\n",
                Objects.toString(data.getName(), ""),
                Objects.toString(data.getSummary(), ""),
                data.getSkills() == null ? "" : String.join(" ", data.getSkills()),
                data.getExperience() == null ? "" : data.getExperience().toString(),
                data.getEducation() == null ? "" : data.getEducation().toString());
            AnalysisResult deterministic = analysisService.analyzeResume(actualText).getAnalysis();
            aiResult.getAnalysis().setAtsScore(deterministic.getAtsScore());
            aiResult.applyAliases();
            statsService.incrementResumesAnalyzed();
            candidateService.saveCandidate(aiResult.getResumeData(), aiResult.getAnalysis(), actualText, file.getOriginalFilename());
            return ResponseEntity.ok(aiResult);
        } catch (Exception e) {
            logger.warn("IMAGE ANALYSIS FAILED filename={} reason={}", file.getOriginalFilename(), e.getMessage());
            if (e instanceof GeminiService.ProviderException providerException
                    && providerException.getStatus() == 429) {
                logger.warn("IMAGE RATE LIMITED status=429 model-provider-code={} retryAfter={}",
                    providerException.getProviderCode(), providerException.getRetryAfter());
                return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body(Map.of("error", "Image analysis is temporarily rate-limited. Please wait and try again."));
            }
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(Map.of("error", "Image AI analysis unavailable: " + safeErrorMessage(e)));
        }
    }

    private String safeErrorMessage(Exception exception) {
        String message = exception.getMessage();
        if (message == null || message.isBlank()) return "the vision provider returned an unknown error";
        return message.length() > 300 ? message.substring(0, 300) : message;
    }

    /**
     * POST /api/resume/analyze/ai - Analyze using Gemini AI
     */
    @PostMapping("/analyze/ai")
    public ResponseEntity<?> analyzeWithAI(@RequestBody Map<String, String> body) {
        try {
            String text = body.get("text");
            if (text == null || text.trim().isEmpty()) {
                return ResponseEntity.badRequest()
                    .body(Map.of("error", "No resume text provided"));
            }

            // Try Gemini AI first, fallback to local analysis
            try {
                String prompt = "Analyze this resume for ATS compatibility. Extract structured data including: " +
                    "candidate name, email, phone, skills, education, experience, and summary. " +
                    "Then provide analysis with: atsScore (0-100), formattingScore (0-100), " +
                    "keywordMatchScore (0-100), strengths, weaknesses, suggestions, and missingKeywords. " +
                    "Return as a JSON object with 'resumeData' and 'analysis' fields.\n\nResume:\n" + text;
                
                String aiResponse = geminiService.callGemini(prompt);
                
                // Try to parse AI response as JSON
                try {
                    // Clean the response - remove markdown code blocks if present
                    String cleaned = aiResponse.replaceAll("```json", "").replaceAll("```", "").trim();
                    // Use Google Gson for parsing
                    com.google.gson.Gson gson = new com.google.gson.Gson();
                    AnalysisResponse parsed = gson.fromJson(cleaned, AnalysisResponse.class);
                    if (parsed != null && parsed.getResumeData() != null && parsed.getAnalysis() != null) {
                        parsed.getAnalysis().setAtsScore(analysisService.analyzeResume(text).getAnalysis().getAtsScore());
                        return ResponseEntity.ok(parsed);
                    }
                } catch (Exception ignored) {
                    // Fall through to local analysis
                }
            } catch (Exception ignored) {
                // If Gemini fails, use local analysis
            }

            // Fallback to local analysis
            AnalysisResponse result = analysisService.analyzeResume(text);
            statsService.incrementResumesAnalyzed();
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("error", "AI analysis failed: " + e.getMessage()));
        }
    }

    private AnalysisResponse analyzeTextWithAiFallback(String text) {
        // Normal document uploads stay fast and reliable. The deterministic analyzer is
        // the source of truth for extracted resume evidence and ATS scoring; callers that
        // explicitly request Gemini can use /api/resume/analyze/ai.
        return analysisService.analyzeResume(text);
    }

    private com.google.gson.JsonObject normalizeAnalysisJson(String json) {
        com.google.gson.JsonObject root = com.google.gson.JsonParser.parseString(json).getAsJsonObject();
        if (!root.has("resumeData") && root.has("candidate_summary")) {
            com.google.gson.JsonObject resumeData = new com.google.gson.JsonObject();
            resumeData.addProperty("name", "Professional");
            resumeData.addProperty("email", "");
            resumeData.addProperty("phone", "");
            resumeData.add("skills", root.has("keywords_found") ? root.get("keywords_found") : new com.google.gson.JsonArray());
            resumeData.add("education", root.has("education") ? root.get("education") : new com.google.gson.JsonArray());
            resumeData.add("experience", root.has("experience") ? root.get("experience") : new com.google.gson.JsonArray());
            resumeData.addProperty("summary", root.get("candidate_summary").getAsString());
            root.add("resumeData", resumeData);

            com.google.gson.JsonObject analysis = new com.google.gson.JsonObject();
            com.google.gson.JsonObject formatting = root.has("formatting_analysis")
                && root.get("formatting_analysis").isJsonObject()
                ? root.getAsJsonObject("formatting_analysis") : new com.google.gson.JsonObject();
            com.google.gson.JsonObject content = root.has("content_analysis")
                && root.get("content_analysis").isJsonObject()
                ? root.getAsJsonObject("content_analysis") : new com.google.gson.JsonObject();
            com.google.gson.JsonObject ats = root.has("ats_analysis")
                && root.get("ats_analysis").isJsonObject()
                ? root.getAsJsonObject("ats_analysis") : new com.google.gson.JsonObject();
            analysis.add("formattingScore", valueOrZero(formatting, "score"));
            analysis.add("keywordMatchScore", valueOrZero(ats, "keyword_relevance"));
            analysis.add("strengths", valueOrEmpty(content, "strengths"));
            analysis.add("weaknesses", valueOrEmpty(content, "weaknesses"));
            analysis.add("suggestions", root.has("recommendations") ? root.get("recommendations") : new com.google.gson.JsonArray());
            analysis.add("missingKeywords", root.has("missing_keywords") ? root.get("missing_keywords") : new com.google.gson.JsonArray());
            root.add("analysis", analysis);
        }

        // Normalize resumeData
        if (root.has("resumeData") && root.get("resumeData").isJsonObject()) {
            com.google.gson.JsonObject resumeData = root.getAsJsonObject("resumeData");

            // Extract personalInfo fields if nested under personalInfo
            if (resumeData.has("personalInfo") && resumeData.get("personalInfo").isJsonObject()) {
                com.google.gson.JsonObject pi = resumeData.getAsJsonObject("personalInfo");
                copyPropertyIfAbsent(resumeData, pi, "name");
                copyPropertyIfAbsent(resumeData, pi, "email");
                copyPropertyIfAbsent(resumeData, pi, "phone");
                copyPropertyIfAbsent(resumeData, pi, "summary");
            }

            // Normalize skills to a flat array of strings
            if (resumeData.has("skills")) {
                resumeData.add("skills", toStringArray(resumeData.get("skills")));
            } else {
                resumeData.add("skills", new com.google.gson.JsonArray());
            }

            // Normalize education
            if (resumeData.has("education")) {
                com.google.gson.JsonElement eduElem = resumeData.get("education");
                com.google.gson.JsonArray eduArray = new com.google.gson.JsonArray();
                if (eduElem.isJsonObject()) {
                    eduArray.add(eduElem);
                } else if (eduElem.isJsonArray()) {
                    eduArray = eduElem.getAsJsonArray();
                }
                for (com.google.gson.JsonElement item : eduArray) {
                    if (item.isJsonObject()) {
                        com.google.gson.JsonObject edu = item.getAsJsonObject();
                        copyAlias(edu, "school", "institution");
                        copyAlias(edu, "university", "institution");
                        copyAlias(edu, "college", "institution");
                        copyAlias(edu, "expectedGraduation", "year");
                        copyAlias(edu, "graduationYear", "year");
                    }
                }
                resumeData.add("education", eduArray);
            } else {
                resumeData.add("education", new com.google.gson.JsonArray());
            }

            // Normalize experience
            if (resumeData.has("experience")) {
                com.google.gson.JsonElement expElem = resumeData.get("experience");
                com.google.gson.JsonArray expArray = new com.google.gson.JsonArray();
                if (expElem.isJsonObject()) {
                    expArray.add(expElem);
                } else if (expElem.isJsonArray()) {
                    expArray = expElem.getAsJsonArray();
                }
                for (com.google.gson.JsonElement item : expArray) {
                    if (item.isJsonObject()) {
                        com.google.gson.JsonObject experience = item.getAsJsonObject();
                        com.google.gson.JsonElement description = experience.get("description");
                        if (description != null && description.isJsonArray()) {
                            StringBuilder joined = new StringBuilder();
                            for (com.google.gson.JsonElement line : description.getAsJsonArray()) {
                                if (joined.length() > 0) joined.append(" ");
                                joined.append(line.isJsonPrimitive() ? line.getAsString() : line.toString());
                            }
                            experience.addProperty("description", joined.toString());
                        } else if (description != null && !description.isJsonPrimitive()) {
                            experience.addProperty("description", description.toString());
                        }
                    }
                }
                resumeData.add("experience", expArray);
            } else {
                resumeData.add("experience", new com.google.gson.JsonArray());
            }
        }

        // Normalize analysis
        if (!root.has("analysis") || !root.get("analysis").isJsonObject()) {
            root.add("analysis", new com.google.gson.JsonObject());
        }
        com.google.gson.JsonObject analysis = root.getAsJsonObject("analysis");
        if (analysis.has("jobRelevance") && analysis.get("jobRelevance").isJsonObject()) {
            com.google.gson.JsonObject jr = analysis.getAsJsonObject("jobRelevance");
            if (!analysis.has("strengths") && jr.has("strengths")) analysis.add("strengths", jr.get("strengths"));
            if (!analysis.has("weaknesses") && jr.has("weaknesses")) analysis.add("weaknesses", jr.get("weaknesses"));
        }
        if (!analysis.has("suggestions") && analysis.has("formattingIssues")) {
            analysis.add("suggestions", analysis.get("formattingIssues"));
        }
        if (!analysis.has("suggestions") && root.has("recommendations")) {
            analysis.add("suggestions", root.get("recommendations"));
        }
        copyAlias(analysis, "formatting_score", "formattingScore");
        copyAlias(analysis, "keyword_score", "keywordMatchScore");
        copyAlias(analysis, "keywords_score", "keywordMatchScore");
        copyAlias(analysis, "missing_keywords", "missingKeywords");
        copyAlias(analysis, "keywords", "keywordsFound");
        copyAlias(analysis, "keywords_found", "keywordsFound");

        normalizeArrayField(analysis, "strengths");
        normalizeArrayField(analysis, "weaknesses");
        normalizeArrayField(analysis, "suggestions");
        normalizeArrayField(analysis, "missingKeywords");
        normalizeArrayField(analysis, "keywordsFound");

        if (!analysis.has("formattingScore")) analysis.addProperty("formattingScore", 80);
        if (!analysis.has("keywordMatchScore")) analysis.addProperty("keywordMatchScore", 75);

        return root;
    }

    private void normalizeArrayField(com.google.gson.JsonObject object, String fieldName) {
        if (object.has(fieldName)) {
            object.add(fieldName, toStringArray(object.get(fieldName)));
        } else {
            object.add(fieldName, new com.google.gson.JsonArray());
        }
    }

    private com.google.gson.JsonArray toStringArray(com.google.gson.JsonElement element) {
        com.google.gson.JsonArray array = new com.google.gson.JsonArray();
        if (element == null || element.isJsonNull()) {
            return array;
        }
        if (element.isJsonArray()) {
            for (com.google.gson.JsonElement item : element.getAsJsonArray()) {
                if (item.isJsonPrimitive()) {
                    String str = item.getAsString().trim();
                    if (!str.isEmpty()) array.add(str);
                } else if (item.isJsonObject()) {
                    for (Map.Entry<String, com.google.gson.JsonElement> entry : item.getAsJsonObject().entrySet()) {
                        if (entry.getValue().isJsonPrimitive()) {
                            String str = entry.getValue().getAsString().trim();
                            if (!str.isEmpty()) array.add(str);
                        } else if (entry.getValue().isJsonArray()) {
                            for (com.google.gson.JsonElement subItem : entry.getValue().getAsJsonArray()) {
                                if (subItem.isJsonPrimitive()) {
                                    String str = subItem.getAsString().trim();
                                    if (!str.isEmpty()) array.add(str);
                                }
                            }
                        }
                    }
                }
            }
        } else if (element.isJsonObject()) {
            for (Map.Entry<String, com.google.gson.JsonElement> entry : element.getAsJsonObject().entrySet()) {
                if (entry.getValue().isJsonArray()) {
                    for (com.google.gson.JsonElement item : entry.getValue().getAsJsonArray()) {
                        if (item.isJsonPrimitive()) {
                            String str = item.getAsString().trim();
                            if (!str.isEmpty()) array.add(str);
                        }
                    }
                } else if (entry.getValue().isJsonPrimitive()) {
                    String str = entry.getValue().getAsString().trim();
                    if (!str.isEmpty()) array.add(str);
                }
            }
        } else if (element.isJsonPrimitive()) {
            String text = element.getAsString().trim();
            if (!text.isEmpty()) {
                array.add(text);
            }
        }
        return array;
    }

    private void copyPropertyIfAbsent(com.google.gson.JsonObject targetObj, com.google.gson.JsonObject sourceObj, String key) {
        if ((!targetObj.has(key) || targetObj.get(key).isJsonNull() || targetObj.get(key).getAsString().trim().isEmpty())
                && sourceObj.has(key) && !sourceObj.get(key).isJsonNull()) {
            targetObj.add(key, sourceObj.get(key));
        }
    }

    private void copyAlias(com.google.gson.JsonObject object, String source, String target) {
        if (!object.has(target) && object.has(source)) object.add(target, object.get(source));
    }

    private com.google.gson.JsonElement valueOrZero(com.google.gson.JsonObject object, String key) {
        return object.has(key) ? object.get(key) : new com.google.gson.JsonPrimitive(0);
    }

    private com.google.gson.JsonElement valueOrEmpty(com.google.gson.JsonObject object, String key) {
        return object.has(key) ? object.get(key) : new com.google.gson.JsonArray();
    }

    /**
     * GET /api/resume/health - Health check endpoint
     */
    @GetMapping("/health")
    public ResponseEntity<Map<String, Object>> health() {
        Map<String, Object> status = new HashMap<>();
        status.put("status", "ok");
        return ResponseEntity.ok(status);
    }
}

