package com.smartresume.model;

/**
 * A single, actionable improvement area.
 *
 * Every field is derived from evidence found in the uploaded resume, so the UI can always
 * explain WHAT is wrong, WHY it matters, HOW to fix it and give an EXAMPLE phrasing.
 */
public class Improvement {
    private String area;
    private String problem;
    private String whyItMatters;
    private String howToFix;
    private String example;

    public Improvement() {}

    public Improvement(String area, String problem, String whyItMatters, String howToFix, String example) {
        this.area = area;
        this.problem = problem;
        this.whyItMatters = whyItMatters;
        this.howToFix = howToFix;
        this.example = example;
    }

    public String getArea() { return area; }
    public void setArea(String area) { this.area = area; }

    public String getProblem() { return problem; }
    public void setProblem(String problem) { this.problem = problem; }

    public String getWhyItMatters() { return whyItMatters; }
    public void setWhyItMatters(String whyItMatters) { this.whyItMatters = whyItMatters; }

    public String getHowToFix() { return howToFix; }
    public void setHowToFix(String howToFix) { this.howToFix = howToFix; }

    public String getExample() { return example; }
    public void setExample(String example) { this.example = example; }
}
