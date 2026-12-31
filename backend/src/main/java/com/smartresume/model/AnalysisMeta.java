package com.smartresume.model;

/**
 * Diagnostics about how a result was produced. The UI uses this to tell the user honestly
 * whether the AI assistant contributed or whether the deterministic engine produced the score.
 */
public class AnalysisMeta {
    private boolean aiUsed;
    private String aiMessage;
    private int extractedCharacters;
    private String engine = "deterministic";

    public AnalysisMeta() {}

    public AnalysisMeta(boolean aiUsed, String aiMessage, int extractedCharacters) {
        this.aiUsed = aiUsed;
        this.aiMessage = aiMessage;
        this.extractedCharacters = extractedCharacters;
        this.engine = aiUsed ? "ai+deterministic" : "deterministic";
    }

    public boolean isAiUsed() { return aiUsed; }
    public void setAiUsed(boolean aiUsed) { this.aiUsed = aiUsed; }

    public String getAiMessage() { return aiMessage; }
    public void setAiMessage(String aiMessage) { this.aiMessage = aiMessage; }

    public int getExtractedCharacters() { return extractedCharacters; }
    public void setExtractedCharacters(int extractedCharacters) { this.extractedCharacters = extractedCharacters; }

    public String getEngine() { return engine; }
    public void setEngine(String engine) { this.engine = engine; }
}