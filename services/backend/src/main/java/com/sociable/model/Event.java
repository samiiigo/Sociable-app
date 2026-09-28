package com.sociable.model;

public class Event {
    private String id;
    private String title;
    private String description;
    private String location;
    private String startTime;
    private String endTime;
    private String category;

    public Event(String id, String title, String description, String location,
                 String startTime, String endTime, String category) {
        this.id = id;
        this.title = title;
        this.description = description;
        this.location = location;
        this.startTime = startTime;
        this.endTime = endTime;
        this.category = category;
    }

    public String getId()          { return id; }
    public String getTitle()       { return title; }
    public String getDescription() { return description; }
    public String getLocation()    { return location; }
    public String getStartTime()   { return startTime; }
    public String getEndTime()     { return endTime; }
    public String getCategory()    { return category; }
}
