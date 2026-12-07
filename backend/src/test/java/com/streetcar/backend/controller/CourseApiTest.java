package com.streetcar.backend.controller;

import com.streetcar.backend.TestTokens;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** GET /courses through the real entity mapping and the rows schema.sql seeds. */
@SpringBootTest
@AutoConfigureMockMvc
class CourseApiTest {

    /** The response GET /courses gave when the catalogue was held in memory. */
    private static final String CATALOGUE_BEFORE_THE_DATABASE = """
            [{"id":1,"code":"CMPS 1500","title":"Intro to Computer Science I",\
            "description":"Computational tools are a critical part of our everyday lives. Software is the driving force behind cutting-edge scientific discovery, blockbuster entertainment, and today's fast-paced marketplace. This course is an introduction to techniques, ideas, and problem-solving approaches that are used to develop some of these tools. At a high level, we focus on developing \\"computational thinking\\", which is the practice of using abstraction to design and implement algorithms and software to solve problems that arise in many different areas of our daily lives, such as networks, social media, and scientific computing, to name just a few."},\
            {"id":2,"code":"CMPS 2200","title":"Intro to Algorithms",\
            "description":"This course is an introduction to the design and analysis of algorithms, and covers several basic algorithmic paradigms and their application to core computational problems in graph theory and optimization, as well as analysis of time and space complexity. The primary focus of the course will be on understanding the divide-and-conquer, greedy and dynamic programming paradigms for algorithm design as well as the problem areas to which they can be applied. Example application areas include graph theory, discrete optimization, numeric and scientific computing and machine learning. Topics usually include: asymptotic analysis and big-O notation; divide-and-conquer algorithms; recurrences and the master method; greedy algorithms; graph algorithms (Breadth-First Search, Depth-First Search, Connectivity and Shortest Paths); dynamic programming; linear programming; lower bounds and computational complexity."},\
            {"id":3,"code":"MGSC 3010","title":"Introduction to Business Analytics",\
            "description":"This course introduces students to using the computer as a business-modeling tool. The overarching goal is to teach students to use computers to analyze models and interpret data for integrated decision-making across multiple domains, including finance, marketing, accounting, strategy and operations. The course material consists of four modules. The first module concerns data modeling and builds on INFO 1010 by reviewing data modeling in Excel. The second module focuses on deterministic modeling, including decision-making under certainty, and the use of optimization models such as linear programming. This module also covers topics such as portfolio optimization, transportation and assignment, and introduces students to the concepts of problem formulation and sensitivity analysis. The third module focuses on spreadsheet automation, including concepts for programming in Excel. The fourth module covers probabilistic modeling."}]""";

    @Autowired
    private MockMvc mvc;

    @Test
    void getCoursesReturnsTheSameCatalogueAsBeforeReadFromTheDatabase() throws Exception {
        // Arrange: schema.sql seeded the courses table at startup, and every route outside /auth needs a token
        String student = TestTokens.bearer(1L, "STUDENT");

        // Act + Assert
        mvc.perform(get("/courses").header(HttpHeaders.AUTHORIZATION, student))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(3)))
                .andExpect(content().json(CATALOGUE_BEFORE_THE_DATABASE, JsonCompareMode.STRICT));
    }
}
