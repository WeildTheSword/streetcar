package com.streetcar.backend.model;

/**
 * Who to open a chat with: exactly one of a users id, an alum's id from the
 * alumni lists or a student's id from the advisor's student list. Each is
 * read as a number or a string of digits, so an id that is not a number (a
 * demo profile's) is a person not found rather than an unreadable request.
 */
public record ChatOpenRequest(Object userId, Object alumnusId, Object studentId) {}
