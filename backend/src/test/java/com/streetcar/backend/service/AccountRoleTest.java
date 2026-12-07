package com.streetcar.backend.service;

import com.streetcar.backend.model.User;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.OffsetDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class AccountRoleTest {

    @Test
    void studentStrategyPointsAtMorganAndMustOnboard() {
        // Arrange
        AccountRole role = AccountRole.STUDENT;

        // Act + Assert
        assertEquals(DemoFixtures.MORGAN_ID, role.fixtureProfileId());
        assertEquals("Finance + CS · Junior", role.defaultSubtitle());
        assertTrue(role.mustOnboard());
    }

    @Test
    void advisorStrategyPointsAtBillAndSkipsOnboarding() {
        // Arrange
        AccountRole role = AccountRole.ADVISOR;

        // Act + Assert
        assertEquals(DemoFixtures.BILL_ID, role.fixtureProfileId());
        assertEquals("Freeman · Consultant", role.defaultSubtitle());
        assertFalse(role.mustOnboard());
    }

    @Test
    void requestedRoleIsMatchedIgnoringCase() {
        // Arrange
        String typed = "advisor";

        // Act
        AccountRole role = AccountRole.fromRequest(typed);

        // Assert
        assertEquals(AccountRole.ADVISOR, role);
    }

    @Test
    void anyOtherRequestedRoleSignsUpAsAStudent() {
        // Arrange
        String typed = "somebody else";

        // Act
        AccountRole role = AccountRole.fromRequest(typed);

        // Assert
        assertEquals(AccountRole.STUDENT, role);
    }

    @Test
    void onboardedOnlyAsksTheAccountWhenTheRoleMustOnboard() {
        // Arrange
        User student = new User("a@tulane.edu", null, "STUDENT", "A");
        User advisor = new User("b@tulane.edu", null, "ADVISOR", "B");
        User finished = new User("c@tulane.edu", null, "STUDENT", "C");
        ReflectionTestUtils.setField(finished, "onboardedAt", OffsetDateTime.now());

        // Act + Assert
        assertTrue(AccountRole.ADVISOR.isOnboarded(advisor));
        assertFalse(AccountRole.STUDENT.isOnboarded(student));
        assertTrue(AccountRole.STUDENT.isOnboarded(finished));
    }
}
