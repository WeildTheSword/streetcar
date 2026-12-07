package com.streetcar.backend.model;

/** A professor's RateMyProfessors summary: score out of 5, number of ratings, difficulty, would-take-again percent (null when unknown) and the profile URL. */
public record Rating(Double score, Integer count, Double difficulty, Integer wouldTakeAgain, String url) {
    public static final String PROFILE_URL = "https://www.ratemyprofessors.com/professor/";
}
