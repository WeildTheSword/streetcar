package com.streetcar.backend.model;

/** A task on the student's week. `key` is stable: a fixture slug, or c-&lt;id&gt; for one the student added. */
public record ActionItem(String key, String title, String detail, String meta, boolean done) {}
