package com.streetcar.backend.config;

import com.streetcar.backend.model.Rating;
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
 * Loads every term schedule in catalog/tulane-*.json into catalog_courses and
 * catalog_sections at startup, each only when the database holds none of its term.
 * A file that cannot be read is logged on one line and skipped, so startup goes on.
 * Safe to run on every start.
 */
@Component
public class CatalogImporter implements ApplicationRunner {
    static final String DEFAULT_RESOURCES = "classpath*:catalog/tulane-*.json";
    /** Larger than any real term (Fall 2026 is about 2 MB); a bigger file is skipped rather than read. */
    static final long MAX_BYTES = 16L * 1024 * 1024;
    private static final Logger log = LoggerFactory.getLogger(CatalogImporter.class);
    private static final int BATCH = 500;

    private final JdbcTemplate jdbc;
    private final TransactionTemplate transaction;
    private final Resource[] resources;

    public CatalogImporter(JdbcTemplate jdbc, PlatformTransactionManager transactions,
                           @Value("${catalog.resource:" + DEFAULT_RESOURCES + "}") Resource[] resources) {
        this.jdbc = jdbc;
        this.transaction = new TransactionTemplate(transactions);
        this.resources = resources;
    }

    @Override
    public void run(ApplicationArguments args) {
        importIfMissing();
    }

    /** Returns the number of courses inserted across every file, 0 when each term was already there. */
    int importIfMissing() {
        int inserted = 0;
        for (Resource resource : resources) {
            try {
                inserted += importIfMissing(resource);
            } catch (Exception e) {
                String reason = String.valueOf(e.getMessage()).lines().findFirst().orElse("");
                log.warn("Catalogue file {} not imported: {}: {}", resource.getFilename(),
                        e.getClass().getSimpleName(), reason);
            }
        }
        return inserted;
    }

    private int importIfMissing(Resource resource) throws IOException {
        long bytes = resource.contentLength();
        if (bytes > MAX_BYTES) {
            throw new IOException(bytes + " bytes is over the " + MAX_BYTES + " byte limit");
        }
        long started = System.nanoTime();
        JsonNode root;
        try (InputStream in = resource.getInputStream()) {
            root = JsonMapper.builder().build().readTree(in);
        }
        String term = root.path("term").asString("");
        if (term.isBlank()) {
            throw new IOException("no term in the file");
        }
        Integer existing = jdbc.queryForObject(
                "SELECT COUNT(*) FROM catalog_courses WHERE term = ?", Integer.class, term);
        if (existing != null && existing > 0) {
            log.info("Catalogue {} already holds {} courses; not importing", term, existing);
            return 0;
        }
        JsonNode courses = root.path("courses");
        int[] sections = new int[1];
        transaction.executeWithoutResult(status -> sections[0] = insert(term, courses));
        log.info("Imported catalogue {}: {} courses, {} sections in {} ms", term,
                courses.size(), sections[0], (System.nanoTime() - started) / 1_000_000);
        return courses.size();
    }

    private int insert(String term, JsonNode courses) {
        List<Object[]> rows = new ArrayList<>();
        for (JsonNode c : courses) {
            rows.add(new Object[]{term, c.path("code").asString(), c.path("title").asString(),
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
                rs -> { ids.put(rs.getString("code"), rs.getLong("id")); }, term);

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
