package com.smartresume.model;

/** One ordered step of the "Priority Action Plan" shown on the dashboard. */
public class PriorityAction {
    private int priority;
    private String area;
    private String action;
    private int potentialPoints;

    public PriorityAction() {}

    public PriorityAction(int priority, String area, String action, int potentialPoints) {
        this.priority = priority;
        this.area = area;
        this.action = action;
        this.potentialPoints = potentialPoints;
    }

    public int getPriority() { return priority; }
    public void setPriority(int priority) { this.priority = priority; }

    public String getArea() { return area; }
    public void setArea(String area) { this.area = area; }

    public String getAction() { return action; }
    public void setAction(String action) { this.action = action; }

    /** How many ATS points this step can realistically recover. */
    public int getPotentialPoints() { return potentialPoints; }
    public void setPotentialPoints(int potentialPoints) { this.potentialPoints = potentialPoints; }
}