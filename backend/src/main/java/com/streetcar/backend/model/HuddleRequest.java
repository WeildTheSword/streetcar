package com.streetcar.backend.model;

/** The body of {@code POST /advisor/huddles}: the account the advisor wants to huddle with now. */
public record HuddleRequest(Long userId) {}
