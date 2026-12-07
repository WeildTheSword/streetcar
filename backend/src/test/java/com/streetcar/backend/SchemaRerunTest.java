package com.streetcar.backend;

import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;

import org.springframework.dao.DataIntegrityViolationException;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * schema.sql runs on every start, so it has to leave a database that still
 * accepts every role after it has been run again (SCRUM-185).
 */
class SchemaRerunTest {
    private static void runSchema(DriverManagerDataSource ds) {
        ResourceDatabasePopulator populator = new ResourceDatabasePopulator(new ClassPathResource("schema.sql"));
        populator.execute(ds);
    }

    @Test
    void usersStillAcceptEveryRoleOnceTheConnectionThatAddedTheCheckIsClosed() {
        // The populator closes its connection when it finishes, as the pool does when it
        // retires one; H2 2.4 broke the role check at that point (SCRUM-185).
        DriverManagerDataSource ds = new DriverManagerDataSource(
                "jdbc:h2:mem:schema-rerun;DB_CLOSE_DELAY=-1", "sa", "");
        JdbcTemplate jdbc = new JdbcTemplate(ds);
        runSchema(ds);
        runSchema(ds);

        for (String role : new String[] {"STUDENT", "ADVISOR", "ALUMNI"}) {
            assertDoesNotThrow(() -> jdbc.update(
                    "INSERT INTO users (email, role, display_name) VALUES (?, ?, 'Test')",
                    role + "@rerun.test", role));
        }
        assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(
                "INSERT INTO users (email, role, display_name) VALUES ('x@rerun.test', 'ADMIN', 'Test')"));
    }
}
