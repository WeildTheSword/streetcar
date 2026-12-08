package com.streetcar.backend.config;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** The importer on H2 with the tiny fixture in src/test/resources/catalog. */
@SpringBootTest
class CatalogImporterTest {
    @Autowired
    private CatalogImporter importer;
    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private PlatformTransactionManager transactions;

    private static final String SPRING = """
            {"term":"202710","termName":"Spring 2027","courses":[
            {"code":"TEST 4000","title":"Spring Only","credits":3,"creditsText":"3","description":null,"sections":[
            {"crn":"10001","section":"01","instructor":"Grace Hopper","meeting":"TR 9:30-10:45 am","location":null,"rating":null}]}]}
            """;

    @AfterEach
    void removeOtherTerms() {
        jdbc.update("DELETE FROM catalog_courses WHERE term <> '202630'");
    }

    private static Resource json(String name, String body) {
        return new ByteArrayResource(body.getBytes(StandardCharsets.UTF_8), name) {
            @Override
            public String getFilename() {
                return name;
            }
        };
    }

    private CatalogImporter importerOf(Resource... resources) {
        return new CatalogImporter(jdbc, transactions, resources);
    }

    private List<Map<String, Object>> fallRows() {
        return jdbc.queryForList("SELECT c.id, c.code, c.title, s.id AS section_id, s.crn FROM catalog_courses c "
                + "LEFT JOIN catalog_sections s ON s.course_id = c.id WHERE c.term = '202630' ORDER BY c.id, s.id");
    }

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

    @Test
    void theDefaultPatternFindsEveryTulaneCatalogueOnTheClasspath() throws Exception {
        // Arrange
        PathMatchingResourcePatternResolver resolver = new PathMatchingResourcePatternResolver();

        // Act
        List<String> names = Arrays.stream(resolver.getResources(CatalogImporter.DEFAULT_RESOURCES))
                .map(Resource::getFilename).toList();

        // Assert
        assertTrue(names.contains("tulane-202630.json"), names.toString());
        assertTrue(names.contains("tulane-202710.json"), names.toString());
    }

    @Test
    void aSecondTermImportsBesideFallAndASecondRunLeavesFallUntouched() {
        // Arrange
        CatalogImporter importer = importerOf(new ClassPathResource("catalog/test-catalog.json"),
                json("tulane-202710.json", SPRING));
        List<Map<String, Object>> fallBefore = fallRows();

        // Act
        int first = importer.importIfMissing();
        int second = importer.importIfMissing();

        // Assert
        assertEquals(1, first);
        assertEquals(0, second);
        assertEquals(fallBefore, fallRows());
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM catalog_courses WHERE term = '202710'", Integer.class));
        assertEquals("Grace Hopper", jdbc.queryForObject("SELECT s.instructor FROM catalog_sections s "
                + "JOIN catalog_courses c ON c.id = s.course_id WHERE c.term = '202710'", String.class));
    }

    @Test
    void theCommittedSpringFileImportsEveryCourseAndSection() throws Exception {
        // Arrange
        Resource spring = new ClassPathResource("catalog/tulane-202710.json");
        JsonNode courses;
        try (var in = spring.getInputStream()) {
            courses = JsonMapper.builder().build().readTree(in).path("courses");
        }
        int sections = 0;
        for (JsonNode c : courses) {
            sections += c.path("sections").size();
        }

        // Act
        int inserted = importerOf(spring).importIfMissing();

        // Assert
        assertTrue(inserted > 0);
        assertEquals(courses.size(), inserted);
        assertEquals(sections, jdbc.queryForObject("SELECT COUNT(*) FROM catalog_sections s "
                + "JOIN catalog_courses c ON c.id = s.course_id WHERE c.term = '202710'", Integer.class));
    }

    @Test
    void aMalformedFileIsSkippedAndTheOthersStillLoad() {
        // Arrange
        CatalogImporter importer = importerOf(new ClassPathResource("catalog/malformed-catalog.json"),
                json("tulane-202710.json", SPRING));
        List<Map<String, Object>> fallBefore = fallRows();

        // Act
        int inserted = assertDoesNotThrow(() -> importer.importIfMissing());

        // Assert
        assertEquals(1, inserted);
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM catalog_courses WHERE term = '202799'", Integer.class));
        assertEquals(fallBefore, fallRows());
    }

    @Test
    void aFileWithoutATermOrOneTooLargeIsSkippedAndStartupGoesOn() {
        // Arrange
        Resource noTerm = json("tulane-none.json", "{\"courses\":[{\"code\":\"NOPE 1000\",\"title\":\"x\"}]}");
        Resource huge = new ByteArrayResource(SPRING.getBytes(StandardCharsets.UTF_8), "huge") {
            @Override
            public long contentLength() {
                return CatalogImporter.MAX_BYTES + 1;
            }
        };
        CatalogImporter importer = importerOf(noTerm, huge);

        // Act + Assert
        assertDoesNotThrow(() -> importer.run(null));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM catalog_courses WHERE term <> '202630'", Integer.class));
    }
}
