package com.streetcar.backend.config;

import com.streetcar.backend.model.Rating;
import com.streetcar.backend.service.CatalogService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.Resource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Loads the term schedule in catalog/tulane-202630.json into catalog_courses and
 * catalog_sections at startup, only when the database holds none of that term.
 * Safe to run on every start.
 */
@Component
public class CatalogImporter implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(CatalogImporter.class);
    private static final int BATCH = 500;

    private final JdbcTemplate jdbc;
    private final TransactionTemplate transaction;
    private final Resource resource;

    public CatalogImporter(JdbcTemplate jdbc, PlatformTransactionManager transactions,
                           @Value("${catalog.resource:classpath:catalog/tulane-202630.json}") Resource resource) {
        this.jdbc = jdbc;
        this.transaction = new TransactionTemplate(transactions);
        this.resource = resource;
    }

    @Override
    public void run(ApplicationArguments args) throws IOException {
        importIfMissing();
    }

    /** Returns the number of courses inserted, 0 when the term was already there. */
    int importIfMissing() throws IOException {
        Integer existing = jdbc.queryForObject(
                "SELECT COUNT(*) FROM catalog_courses WHERE term = ?", Integer.class, CatalogService.TERM);
        if (existing != null && existing > 0) {
            log.info("Catalogue {} already holds {} courses; not importing", CatalogService.TERM, existing);
            return 0;
        }
        long started = System.nanoTime();
        JsonNode courses;
        try (InputStream in = resource.getInputStream()) {
            courses = JsonMapper.builder().build().readTree(in).path("courses");
        }
        int[] sections = new int[1];
        transaction.executeWithoutResult(status -> sections[0] = insert(courses));
        log.info("Imported catalogue {}: {} courses, {} sections in {} ms", CatalogService.TERM,
                courses.size(), sections[0], (System.nanoTime() - started) / 1_000_000);
        return courses.size();
    }

    private int insert(JsonNode courses) {
        List<Object[]> rows = new ArrayList<>();
        for (JsonNode c : courses) {
            rows.add(new Object[]{CatalogService.TERM, c.path("code").asString(), c.path("title").asString(),
                    c.hasNonNull("credits") ? BigDecimal.valueOf(c.get("credits").asDouble()) : null,
                    text(c, "creditsText"), text(c, "description")});
        }
        jdbc.batchUpdate("INSERT INTO catalog_courses (term, code, title, credits, credits_text, description) "
                + "VALUES (?, ?, ?, ?, ?, ?)", rows, BATCH, (ps, row) -> {
            for (int i = 0; i < row.length; i++) {
                ps.setObject(i + 1, row[i]);
            }
        });
        Map<String, Long> ids = new HashMap<>();
        jdbc.query("SELECT id, code FROM catalog_courses WHERE term = ?",
                rs -> { ids.put(rs.getString("code"), rs.getLong("id")); }, CatalogService.TERM);

        List<Object[]> sectionRows = new ArrayList<>();
        for (JsonNode c : courses) {
            long courseId = ids.get(c.path("code").asString());
            for (JsonNode s : c.path("sections")) {
                sectionRows.add(new Object[]{courseId, s.path("crn").asString(), text(s, "section"),
                        text(s, "instructor"), text(s, "meeting"), text(s, "location"),
                        number(s, "rating", "score"), number(s, "rating", "count"), number(s, "rating", "difficulty"),
                        number(s, "rating", "wouldTakeAgain"), ratingId(s)});
            }
        }
        jdbc.batchUpdate("INSERT INTO catalog_sections (course_id, crn, section, instructor, meeting, location, "
                + "rmp_score, rmp_count, rmp_difficulty, rmp_would_take_again, rmp_id) "
                + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", sectionRows, BATCH, (ps, row) -> {
            for (int i = 0; i < row.length; i++) {
                ps.setObject(i + 1, row[i]);
            }
        });
        return sectionRows.size();
    }

    private static Object number(JsonNode node, String object, String field) {
        JsonNode value = node.path(object).path(field);
        if (value.isNull() || value.isMissingNode()) {
            return null;
        }
        return value.isIntegralNumber() ? (Object) value.asInt() : BigDecimal.valueOf(value.asDouble());
    }

    private static Long ratingId(JsonNode section) {
        String url = section.path("rating").path("url").asString("");
        return url.startsWith(Rating.PROFILE_URL) ? Long.valueOf(url.substring(Rating.PROFILE_URL.length())) : null;
    }

    private static String text(JsonNode node, String field) {
        return node.hasNonNull(field) ? node.get(field).asString() : null;
    }
}
