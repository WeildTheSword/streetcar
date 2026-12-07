package com.streetcar.backend.service;

import com.streetcar.backend.model.Identity;
import com.streetcar.backend.model.Student;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class CurrentProfilesTest {
    private CurrentProfiles profiles;

    @BeforeEach
    void setUp() {
        profiles = new CurrentProfiles(new DemoFixtures());
    }

    @Test
    void morganForAnAdvisorKeepsTheFixtureName() {
        // Act
        Student morgan = profiles.morgan();

        // Assert
        assertEquals("Morgan A. Thibodaux", morgan.name());
        assertTrue(morgan.onboarded());
    }

    @Test
    void morganAsWearsTheGivenNameAndOnboardingState() {
        // Arrange
        Identity jordan = new Identity("Jordan Lee", "JL");

        // Act
        Student morgan = profiles.morganAs(jordan, false);

        // Assert
        assertEquals("Jordan Lee", morgan.name());
        assertEquals("JL", morgan.initials());
        assertFalse(morgan.onboarded());
    }

    @Test
    void billAsWearsTheGivenNameAndBillKeepsTheFixtureName() {
        // Act + Assert
        assertEquals("Dana Fox", profiles.billAs(new Identity("Dana Fox", "DF")).name());
        assertEquals("Bill Hudlow", profiles.bill().name());
    }
}
