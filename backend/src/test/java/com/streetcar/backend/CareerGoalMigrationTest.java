package com.streetcar.backend;

import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.StudentGoalRepository;
import com.streetcar.backend.repository.StudentOnboardingRepository;
import com.streetcar.backend.repository.UserRepository;
import com.streetcar.backend.service.CareerGoals;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;

import javax.sql.DataSource;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

/**
 * schema.sql's copy of career goals saved on onboarding before SCRUM-173 into
 * student_goals, run again over rows written the old way, as a restart would.
 */
@SpringBootTest
class CareerGoalMigrationTest {
    private static final OffsetDateTime SAVED = OffsetDateTime.parse("2026-12-01T10:00:00-06:00");

    @Autowired
    private DataSource dataSource;
    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private UserRepository users;
    @Autowired
    private StudentGoalRepository goals;
    @Autowired
    private StudentOnboardingRepository onboarding;

    private final List<Long> made = new ArrayList<>();

    @BeforeEach
    void startClean() {
        goals.deleteAll();
        onboarding.deleteAll();
    }

    @AfterEach
    void removeWhatWasMade() {
        goals.deleteAll();
        onboarding.deleteAll();
        made.forEach(users::deleteById);
    }

    @Test
    void anOnboardingAnswerBecomesTheGoalWhenThereIsNone() {
        // Arrange
        long id = student("only-onboarding");
        answeredBeforeTheChange(id, "Private Equity");

        // Act
        runSchema();

        // Assert
        Map<String, Object> goal = goalOf(id);
        assertEquals("Private Equity Analyst", goal.get("TARGET_ROLE"));
        assertNull(goal.get("TARGET_COMPANY"));
        assertNull(careerGoalColumn(id));
    }

    @Test
    void aGoalAlreadySetIsKeptOverADifferentOnboardingAnswer() {
        // Arrange
        long id = student("both");
        answeredBeforeTheChange(id, "Software Engineering");
        jdbc.update("INSERT INTO student_goals (user_id, target_role, target_company, updated_at) VALUES (?, ?, ?, ?)",
                id, "M&A Consultant", "Evercore", SAVED);

        // Act
        runSchema();

        // Assert
        Map<String, Object> goal = goalOf(id);
        assertEquals("M&A Consultant", goal.get("TARGET_ROLE"));
        assertEquals("Evercore", goal.get("TARGET_COMPANY"));
        assertNull(careerGoalColumn(id));
    }

    @Test
    void stillExploringMakesNoGoal() {
        // Arrange
        long id = student("exploring");
        answeredBeforeTheChange(id, "Still exploring");

        // Act
        runSchema();

        // Assert
        assertEquals(0, goals.count());
        assertNull(careerGoalColumn(id));
    }

    @Test
    void theSqlMapsEveryAnswerAsCareerGoalsDoes() {
        // Arrange
        List<String> answers = List.of("Investment Banking", "Private Equity", "Management Consulting",
                "Product Management", "Software Engineering", "Museum curator");
        List<Long> ids = new ArrayList<>();
        for (int i = 0; i < answers.size(); i++) {
            long id = student("mapped" + i);
            answeredBeforeTheChange(id, answers.get(i));
            ids.add(id);
        }

        // Act
        runSchema();

        // Assert
        for (int i = 0; i < answers.size(); i++) {
            assertEquals(CareerGoals.roleFor(answers.get(i)).orElseThrow(), goalOf(ids.get(i)).get("TARGET_ROLE"));
        }
    }

    @Test
    void runningItAgainChangesNothing() {
        // Arrange
        long id = student("twice");
        answeredBeforeTheChange(id, "Investment Banking");
        runSchema();
        jdbc.update("UPDATE student_goals SET target_role = ? WHERE user_id = ?", "Product Manager", id);

        // Act
        runSchema();

        // Assert
        assertEquals(1, goals.count());
        assertEquals("Product Manager", goalOf(id).get("TARGET_ROLE"));
    }

    private long student(String name) {
        User user = users.save(new User(name + "@migration.test", null, "STUDENT", "Student " + name));
        made.add(user.getId());
        return user.getId();
    }

    /** A student_onboarding row as the code before SCRUM-173 wrote it, career goal and all. */
    private void answeredBeforeTheChange(long id, String careerGoal) {
        jdbc.update("INSERT INTO student_onboarding (user_id, major, expected_graduation, career_goal, focus, updated_at) "
                + "VALUES (?, ?, ?, ?, ?, ?)", id, "Finance", "May 2027", careerGoal, null, SAVED);
    }

    private void runSchema() {
        new ResourceDatabasePopulator(new ClassPathResource("schema.sql")).execute(dataSource);
    }

    private Map<String, Object> goalOf(long id) {
        return jdbc.queryForMap("SELECT target_role, target_company FROM student_goals WHERE user_id = ?", id);
    }

    private String careerGoalColumn(long id) {
        return jdbc.queryForObject("SELECT career_goal FROM student_onboarding WHERE user_id = ?", String.class, id);
    }
}
