package com.streetcar.backend.model;

import com.fasterxml.jackson.annotation.JsonPropertyDescription;

/** One bullet of a resume entry, split so the opening phrase can be shown in bold. */
public record ResumeBullet(
        @JsonPropertyDescription("The opening phrase of the bullet to show in bold, copied verbatim from the "
                + "start of the bullet. Empty when the bullet has no natural opening phrase.")
        String lead,
        @JsonPropertyDescription("The rest of the bullet, copied verbatim, so that lead followed by rest is "
                + "exactly the bullet's text. Include any leading space.")
        String rest) {}
