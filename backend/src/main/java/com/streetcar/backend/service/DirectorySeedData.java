package com.streetcar.backend.service;

import com.streetcar.backend.model.CharacterEntry;

import java.math.BigDecimal;
import java.util.List;
import java.util.stream.Stream;

/**
 * The people and records the demo directory starts with: alumni, more
 * students, their alumni conversations and applications. Each person signs in
 * with their email and {@link #PASSWORD}: {@link SupabaseAccountLinker} gives
 * them a Supabase user at startup (SCRUM-181). The DEMO.md accounts (Morgan,
 * Bill, Sarah Kim) are deliberately not here: they were removed under SCRUM-160.
 * {@link DirectorySeeder} writes these to the database.
 */
public final class DirectorySeedData {
    private DirectorySeedData() {}

    /** The one password every seeded person signs in with. Supabase keeps it; the users table never does. */
    public static final String PASSWORD = "streetcar";

    /** character is the person this alum drew for their account: a street-crowd drawing and its skin and clothes colours. */
    public record Alum(String name, String email, String school, int gradYear, String jobTitle, String city,
                       CharacterEntry character) {}

    public record SeedStudent(String name, String email, String classYear, String major, BigDecimal gpa,
                              String completedCourses, String careerGoal) {}

    public record SeedConversation(String studentEmail, String alumEmail, String status, String snippet,
                                   long minutesAgo, boolean unread) {}

    public record SeedApplication(String studentEmail, String company, String roleTitle, String status,
                                  int daysAgo, String notes) {}

    public static final List<Alum> ALUMNI = List.of(
        new Alum("David Chen", "david.chen@tulane.edu", "Freeman · Finance", 2020,
            "JPMorgan M&A", "New York, NY",
            new CharacterEntry(20, "#e3b394", "#bfddf3")),
        new Alum("Rachel Pham", "rachel.pham@tulane.edu", "Freeman · Finance + CS", 2019,
            "Evercore M&A", "New York, NY",
            new CharacterEntry(105, "#f1cdb3", "#d9ccf2")),
        new Alum("Marcus Okafor", "marcus.okafor@tulane.edu", "Freeman · Finance", 2021,
            "Analyst · Goldman Sachs TMT", "New York, NY",
            new CharacterEntry(44, "#926349", "#bfe8cf")),
        new Alum("Anna Chen", "anna.chen@tulane.edu", "Freeman · Finance", 2022,
            "VP, Investment Banking · Goldman Sachs", "New York, NY",
            new CharacterEntry(37, "#f9e3d3", "#f7c5cc")),
        new Alum("Rahul Patel", "rahul.patel@tulane.edu", "SSE · Computer Science", 2023,
            "SWE-III · Anthropic", "San Francisco, CA",
            new CharacterEntry(13, "#cf9a7a", "#c9cff5")),
        new Alum("Sarah Goldberg", "sarah.goldberg@tulane.edu", "SLA · Public Health", 2020,
            "Associate · McKinsey Health", "Boston, MA",
            new CharacterEntry(54, "#f1cdb3", "#cfe3c8")),
        new Alum("James Whitfield", "james.whitfield@tulane.edu", "Freeman · Accounting", 2022,
            "Senior Manager · KPMG M&A", "Chicago, IL",
            new CharacterEntry(4, "#b4805f", "#f8e7a6")));

    public static final List<SeedStudent> STUDENTS = List.of(
        new SeedStudent("Jasmine L. Okoye", "jasmine.okoye@tulane.edu", "Senior", "Public Health",
            new BigDecimal("3.91"), "SPHU 1010, SPHU 3150", "Healthcare Consulting"),
        new SeedStudent("Diego Ramirez", "diego.ramirez@tulane.edu", "Sophomore", "Economics",
            new BigDecimal("3.65"), "ECON 1010", "Exploring"),
        new SeedStudent("Alex Park", "alex.park@tulane.edu", "Junior", "Computer Science",
            new BigDecimal("3.78"), "CMPS 1500, CMPS 2200, CMPS 2300", "Product Management"));

    public static final List<SeedConversation> CONVERSATIONS = List.of(
        new SeedConversation("alex.park@tulane.edu", "rahul.patel@tulane.edu", "reply",
            "Glad to help: product roles at AI labs value shipped side projects more than titles.", 90, true),
        new SeedConversation("jasmine.okoye@tulane.edu", "sarah.goldberg@tulane.edu", "warm",
            "Both offers are strong. Happy to compare the McKinsey and Deloitte health practices with you.",
            600, false),
        new SeedConversation("diego.ramirez@tulane.edu", "anna.chen@tulane.edu", "draft",
            "Hi Anna, I am a sophomore in Economics exploring banking. Could I ask a few questions?",
            30, false));

    /** Applications, dated relative to the day the app starts. Diego and the alumni have none. */
    public static final List<SeedApplication> APPLICATIONS = List.of(
        new SeedApplication("jasmine.okoye@tulane.edu", "McKinsey", "Business Analyst, Health", "offer", 38, null),
        new SeedApplication("jasmine.okoye@tulane.edu", "Deloitte", "Health Consulting Analyst", "offer", 30, null),
        new SeedApplication("alex.park@tulane.edu", "Anthropic", "APM Intern", "applied", 9, null),
        new SeedApplication("alex.park@tulane.edu", "Stripe", "PM Intern", "interview", 18,
            "Product sense round next week."));

    /** Every account this class adds. */
    public static List<String> emails() {
        return Stream.concat(ALUMNI.stream().map(Alum::email),
                STUDENTS.stream().map(SeedStudent::email)).distinct().toList();
    }
}
