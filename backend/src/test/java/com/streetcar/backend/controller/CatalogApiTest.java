package com.streetcar.backend.controller;

import com.streetcar.backend.TestTokens;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** GET /catalog through the real tables, filled at startup from the small test fixture. */
@SpringBootTest
@AutoConfigureMockMvc
class CatalogApiTest {
    @Autowired
    private MockMvc mvc;
    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void withoutATokenTheCatalogIsRefused() throws Exception {
        mvc.perform(get("/catalog")).andExpect(status().isUnauthorized());
    }

    @Test
    void noQueryListsEveryCourseByCodeWithItsSections() throws Exception {
        // Arrange
        String student = TestTokens.bearer(1L, "STUDENT");

        // Act + Assert
        mvc.perform(get("/catalog").header(HttpHeaders.AUTHORIZATION, student))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(3)))
                .andExpect(jsonPath("$[0].code").value("TEST 1000"))
                .andExpect(jsonPath("$[0].term").value("Fall 2026"))
                .andExpect(jsonPath("$[0].credits").value(3.0))
                .andExpect(jsonPath("$[0].sections", hasSize(2)))
                .andExpect(jsonPath("$[0].sections[0].crn").value("90001"))
                .andExpect(jsonPath("$[0].sections[0].meeting").value("MW 3:30-4:45 pm"))
                .andExpect(jsonPath("$[0].rating.score").value(4.5))
                .andExpect(jsonPath("$[0].sections[0].rating.url").value("https://www.ratemyprofessors.com/professor/12345"))
                .andExpect(jsonPath("$[0].sections[0].rating.wouldTakeAgain").value(90))
                .andExpect(jsonPath("$[0].sections[1].rating").doesNotExist())
                .andExpect(jsonPath("$[1].rating").doesNotExist())
                .andExpect(jsonPath("$[2].rating.wouldTakeAgain").doesNotExist())
                .andExpect(jsonPath("$[0].sections[1].instructor").doesNotExist())
                .andExpect(jsonPath("$[2].creditsText").value("1-3"));
    }

    @Test
    void theQueryMatchesTitleOrCodeIgnoringCaseAndLimitCaps() throws Exception {
        String student = TestTokens.bearer(1L, "STUDENT");

        mvc.perform(get("/catalog").param("q", "SEMINAR").header(HttpHeaders.AUTHORIZATION, student))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].code").value("TEST 2000"));
        mvc.perform(get("/catalog").param("q", "test 3").header(HttpHeaders.AUTHORIZATION, student))
                .andExpect(jsonPath("$", hasSize(1)));
        mvc.perform(get("/catalog").param("limit", "2").header(HttpHeaders.AUTHORIZATION, student))
                .andExpect(jsonPath("$", hasSize(2)));
        mvc.perform(get("/catalog").param("q", "%").header(HttpHeaders.AUTHORIZATION, student))
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void theTermParameterPicksTheTermAndFallIsTheDefault() throws Exception {
        // Arrange
        String student = TestTokens.bearer(1L, "STUDENT");
        jdbc.update("INSERT INTO catalog_courses (term, code, title) VALUES ('202810', 'TEST 4000', 'Spring Only')");
        try {
            // Act + Assert
            mvc.perform(get("/catalog").param("term", "202810").header(HttpHeaders.AUTHORIZATION, student))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$", hasSize(1)))
                    .andExpect(jsonPath("$[0].code").value("TEST 4000"))
                    .andExpect(jsonPath("$[0].term").value("Spring 2028"))
                    .andExpect(jsonPath("$[0].sections", hasSize(0)));
            mvc.perform(get("/catalog").param("term", "202630").header(HttpHeaders.AUTHORIZATION, student))
                    .andExpect(jsonPath("$", hasSize(3)))
                    .andExpect(jsonPath("$[0].term").value("Fall 2026"));
            mvc.perform(get("/catalog").header(HttpHeaders.AUTHORIZATION, student))
                    .andExpect(jsonPath("$", hasSize(3)));
        } finally {
            jdbc.update("DELETE FROM catalog_courses WHERE term = '202810'");
        }
    }

    @Test
    void anUnknownTermIsAnEmptyList() throws Exception {
        String student = TestTokens.bearer(1L, "STUDENT");

        mvc.perform(get("/catalog").param("term", "209910").header(HttpHeaders.AUTHORIZATION, student))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void springTwentySevenIsNotInYetSoItIsAnEmptyList() throws Exception {
        // Arrange
        String student = TestTokens.bearer(1L, "STUDENT");

        // Act + Assert
        mvc.perform(get("/catalog").param("term", "202710").header(HttpHeaders.AUTHORIZATION, student))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }
}
