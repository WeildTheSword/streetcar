package com.streetcar.backend.model;

import java.util.List;

/** The body of PUT /me/concerns: the student's whole list, which replaces the saved one. */
public record ConcernsRequest(List<Concern> concerns) {}
