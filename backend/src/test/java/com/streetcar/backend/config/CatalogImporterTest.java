package com.streetcar.backend.config;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import static org.junit.jupiter.api.Assertions.assertEquals;

/** The importer on H2 with the tiny fixture in src/test/resources/catalog. */
@SpringBootTest
class CatalogImporterTest {
    @Autowired
    private CatalogImporter importer;
    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void startupLoadedTheFixtureAndAnotherRunChangesNothing() throws Exception {
        // Arrange: the runner already imported at startup
        int courses = jdbc.queryForObject("SELECT COUNT(*) FROM catalog_courses", Integer.class);
        int sections = jdbc.queryForObject("SELECT COUNT(*) FROM catalog_sections", Integer.class);

        // Act
        int inserted = importer.importIfMissing();

        // Assert
        assertEquals(3, courses);
        assertEquals(3, sections);
        assertEquals(0, inserted);
        assertEquals(courses, jdbc.queryForObject("SELECT COUNT(*) FROM catalog_courses", Integer.class));
        assertEquals("Ada Lovelace, Alan Turing", jdbc.queryForObject(
                "SELECT instructor FROM catalog_sections WHERE crn = '90001'", String.class));
    }

    @Test
    void anEmptyTableIsFilledFromTheResource() throws Exception {
        // Arrange
        jdbc.update("DELETE FROM catalog_courses");

        // Act
        int inserted = importer.importIfMissing();

        // Assert
        assertEquals(3, inserted);
        assertEquals(3, jdbc.queryForObject("SELECT COUNT(*) FROM catalog_sections", Integer.class));
        assertEquals(1, jdbc.queryForObject(
                "SELECT COUNT(*) FROM catalog_courses WHERE credits IS NULL", Integer.class));
    }
}
