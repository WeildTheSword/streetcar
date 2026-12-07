package com.streetcar.backend;

import com.streetcar.backend.config.DemoAccountSeeder;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;

import javax.sql.DataSource;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * schema.sql's move of the seeded alumni from @alumni.tulane.edu to
 * @tulane.edu (SCRUM-181), run over rows a database seeded before still holds.
 */
@SpringBootTest
class AlumniEmailMigrationTest {
    private static final List<String> TOUCHED = List.of(
            "james.whitfield@alumni.tulane.edu", "james.whitfield@tulane.edu",
            "rahul.patel@alumni.tulane.edu", "rahul.patel@tulane.edu");

    @Autowired
    private DataSource dataSource;
    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private DemoAccountSeeder startup;

    @BeforeEach
    void startWithoutThoseRows() {
        TOUCHED.forEach(email -> jdbc.update("DELETE FROM users WHERE email = ?", email));
    }

    @AfterEach
    void putTheDirectoryBack() {
        TOUCHED.forEach(email -> jdbc.update("DELETE FROM users WHERE email = ?", email));
        startup.run(null);
    }

    @Test
    void anOldAlumniAddressMovesToTulaneEdu() {
        // Arrange
        long id = row("james.whitfield@alumni.tulane.edu", "James Whitfield");

        // Act
        runSchema();
        runSchema();

        // Assert
        assertEquals("james.whitfield@tulane.edu", emailOf(id));
    }

    @Test
    void anAddressAlreadyTakenIsLeftAlone() {
        // Arrange
        long old = row("rahul.patel@alumni.tulane.edu", "Rahul Patel");
        long taken = row("rahul.patel@tulane.edu", "Someone Else");

        // Act
        runSchema();

        // Assert
        assertEquals("rahul.patel@alumni.tulane.edu", emailOf(old));
        assertEquals("rahul.patel@tulane.edu", emailOf(taken));
    }

    private long row(String email, String name) {
        jdbc.update("INSERT INTO users (email, role, display_name) VALUES (?, 'ALUMNI', ?)", email, name);
        return jdbc.queryForObject("SELECT id FROM users WHERE email = ?", Long.class, email);
    }

    private String emailOf(long id) {
        return jdbc.queryForObject("SELECT email FROM users WHERE id = ?", String.class, id);
    }

    private void runSchema() {
        new ResourceDatabasePopulator(new ClassPathResource("schema.sql")).execute(dataSource);
    }
}
