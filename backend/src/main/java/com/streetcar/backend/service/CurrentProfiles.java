package com.streetcar.backend.service;

import com.streetcar.backend.model.Advisor;
import com.streetcar.backend.model.Identity;
import com.streetcar.backend.model.Student;
import org.springframework.stereotype.Component;

import static com.streetcar.backend.service.DemoFixtures.BILL;
import static com.streetcar.backend.service.DemoFixtures.MORGAN;

/**
 * The demo profiles, built from the fixture content in {@link DemoFixtures}
 * under the name of whoever is looking. Nothing is shared between people: the
 * caller says whose name and onboarding state to wear. The student and advisor
 * services both read the profiles through here.
 */
@Component
public class CurrentProfiles {

    private final DemoFixtures fixtures;

    public CurrentProfiles(DemoFixtures fixtures) {
        this.fixtures = fixtures;
    }

    /** The demo student as an advisor sees them: the fixture's own name, with onboarding done. */
    public Student morgan() {
        return fixtures.morgan(MORGAN, true);
    }

    /** The demo student's record under a signed-in student's own name and onboarding state. */
    public Student morganAs(Identity who, boolean onboarded) {
        return fixtures.morgan(who, onboarded);
    }

    /** The demo advisor under the signed-in advisor's own name. */
    public Advisor billAs(Identity who) {
        return fixtures.bill(who);
    }

    /** The demo advisor under the fixture's name. */
    public Advisor bill() {
        return fixtures.bill(BILL);
    }
}
