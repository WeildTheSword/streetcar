package com.streetcar.backend.service;

import org.junit.jupiter.api.Test;

import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;

class CareerGoalsTest {

    @Test
    void eachChoiceInTheFormMeansARole() {
        // Arrange
        Map<String, String> expected = Map.of(
                "Investment Banking", "Investment Banker",
                "Private Equity", "Private Equity Analyst",
                "Management Consulting", "Management Consultant",
                "Product Management", "Product Manager",
                "Software Engineering", "Software Engineer");

        // Act and Assert
        expected.forEach((answer, role) -> assertEquals(Optional.of(role), CareerGoals.roleFor(answer)));
    }

    @Test
    void aChoiceMatchesWhateverItsCaseAndSpacing() {
        // Act
        Optional<String> role = CareerGoals.roleFor("  investment BANKING ");

        // Assert
        assertEquals(Optional.of("Investment Banker"), role);
    }

    @Test
    void aTypedAnswerIsTheRoleAsTyped() {
        // Act
        Optional<String> role = CareerGoals.roleFor(" Museum curator ");

        // Assert
        assertEquals(Optional.of("Museum curator"), role);
    }

    @Test
    void stillExploringOrABlankAnswerNamesNoRole() {
        // Act and Assert
        assertEquals(Optional.empty(), CareerGoals.roleFor("Still exploring"));
        assertEquals(Optional.empty(), CareerGoals.roleFor("still EXPLORING"));
        assertEquals(Optional.empty(), CareerGoals.roleFor("  "));
        assertEquals(Optional.empty(), CareerGoals.roleFor(null));
    }

    @Test
    void aRoleShowsAsItsChoiceInTheForm() {
        // Act and Assert
        CareerGoals.ROLES.forEach((answer, role) -> assertEquals(answer, CareerGoals.careerGoalFor(role)));
        assertEquals("Investment Banking", CareerGoals.careerGoalFor("investment banker "));
    }

    @Test
    void aRoleOutsideTheFormShowsAsItselfAndNoRoleIsStillExploring() {
        // Act and Assert
        assertEquals("M&A Consultant", CareerGoals.careerGoalFor("M&A Consultant"));
        assertEquals("Still exploring", CareerGoals.careerGoalFor(null));
        assertEquals("Still exploring", CareerGoals.careerGoalFor(" "));
    }

    @Test
    void anAnswerSurvivesTheRoundTrip() {
        // Arrange
        String[] answers = {"Investment Banking", "Private Equity", "Product Management", "Museum curator"};

        // Act and Assert
        for (String answer : answers) {
            assertEquals(answer, CareerGoals.careerGoalFor(CareerGoals.roleFor(answer).orElseThrow()));
        }
    }
}
