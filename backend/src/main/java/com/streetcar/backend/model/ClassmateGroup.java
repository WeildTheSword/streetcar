package com.streetcar.backend.model;

import java.util.List;

/** The students who have one section saved: how many in all, and the first few of them. */
public record ClassmateGroup(int total, List<Classmate> people) {}
