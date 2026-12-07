package com.streetcar.backend.controller;

import com.jayway.jsonpath.JsonPath;
import com.streetcar.backend.TestTokens;
import com.streetcar.backend.model.AlumniProfile;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.AlumniProfileRepository;
import com.streetcar.backend.repository.ChatConversationRepository;
import com.streetcar.backend.repository.ConversationRepository;
import com.streetcar.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Live chat through the real mappings, security, schema.sql and stream. */
@SpringBootTest
@AutoConfigureMockMvc
class ChatApiTest {
    @Autowired
    private MockMvc mvc;
    @Autowired
    private UserRepository users;
    @Autowired
    private AlumniProfileRepository alumniProfiles;
    @Autowired
    private ConversationRepository conversations;
    @Autowired
    private ChatConversationRepository chats;

    private long alexId;
    private long sarahId;
    private long billId;
    private String alex;
    private String sarah;
    private String bill;
    private String dana;

    @BeforeEach
    void seed() {
        conversations.deleteAll();
        chats.deleteAll();
        users.deleteAll();
        User alexUser = users.save(new User("alex@tulane.edu", null, "STUDENT", "Alex Rivera"));
        User sarahUser = users.save(new User("sarah@tulane.edu", null, "ALUMNI", "Sarah Kim"));
        User billUser = users.save(new User("bill@tulane.edu", null, "ADVISOR", "Bill Hudlow"));
        User danaUser = users.save(new User("dana@tulane.edu", null, "ALUMNI", "Dana Lee"));
        alumniProfiles.save(new AlumniProfile(sarahUser, "Freeman", 2016, "Goldman Sachs IBD", "New York, NY"));
        alexId = alexUser.getId();
        sarahId = sarahUser.getId();
        billId = billUser.getId();
        alex = TestTokens.bearer(alexId, "STUDENT");
        sarah = TestTokens.bearer(sarahId, "ALUMNI");
        bill = TestTokens.bearer(billId, "ADVISOR");
        dana = TestTokens.bearer(danaUser.getId(), "ALUMNI");
    }

    private long open(String token, String body) throws Exception {
        MvcResult result = mvc.perform(post("/chat/conversations").header(HttpHeaders.AUTHORIZATION, token)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andReturn();
        return ((Number) JsonPath.read(result.getResponse().getContentAsString(), "$.id")).longValue();
    }

    private void send(String token, long conversationId, String body) throws Exception {
        mvc.perform(post("/chat/conversations/" + conversationId + "/messages")
                        .header(HttpHeaders.AUTHORIZATION, token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"body\":\"" + body + "\"}"))
                .andExpect(status().isCreated());
    }

    @Test
    void aStudentOpensAChatWithAnAlumAndGetsTheSameOneBack() throws Exception {
        // Act
        long first = open(alex, "{\"alumnusId\":" + sarahId + "}");
        long again = open(alex, "{\"userId\":\"" + sarahId + "\"}");

        // Assert
        assertEquals(first, again);
        mvc.perform(get("/chat/conversations").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].other.userId").value(sarahId))
                .andExpect(jsonPath("$[0].other.name").value("Sarah Kim"))
                .andExpect(jsonPath("$[0].other.role").value("ALUMNI"))
                .andExpect(jsonPath("$[0].other.subtitle").value("Goldman Sachs IBD"))
                .andExpect(jsonPath("$[0].lastMessage").value(nullValue()))
                .andExpect(jsonPath("$[0].unreadCount").value(0));
    }

    @Test
    void anAdvisorOpensAChatWithAStudentFromTheirList() throws Exception {
        // Act and Assert
        mvc.perform(post("/chat/conversations").header(HttpHeaders.AUTHORIZATION, bill)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"studentId\":" + alexId + "}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.other.userId").value(alexId))
                .andExpect(jsonPath("$.other.subtitle").value("Student"));
    }

    @Test
    void openingWithYourselfNobodyOrADemoProfileIsRefused() throws Exception {
        // Act and Assert
        mvc.perform(post("/chat/conversations").header(HttpHeaders.AUTHORIZATION, alex)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"userId\":" + alexId + "}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("You cannot start a chat with yourself."));
        mvc.perform(post("/chat/conversations").header(HttpHeaders.AUTHORIZATION, bill)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"studentId\":\"morgan-thibodaux\"}"))
                .andExpect(status().isNotFound());
        mvc.perform(post("/chat/conversations").header(HttpHeaders.AUTHORIZATION, alex)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"alumnusId\":" + billId + "}"))
                .andExpect(status().isNotFound());
        mvc.perform(post("/chat/conversations").header(HttpHeaders.AUTHORIZATION, alex)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void theParticipantsReadTheMessagesAndAnOutsiderIsForbidden() throws Exception {
        // Arrange
        long id = open(alex, "{\"alumnusId\":" + sarahId + "}");
        send(alex, id, "  Could I ask about IBD?  ");

        // Act and Assert
        mvc.perform(get("/chat/conversations/" + id + "/messages").header(HttpHeaders.AUTHORIZATION, sarah))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].body").value("Could I ask about IBD?"))
                .andExpect(jsonPath("$[0].senderId").value(alexId))
                .andExpect(jsonPath("$[0].conversationId").value(id))
                .andExpect(jsonPath("$[0].mine").value(false));
        mvc.perform(get("/chat/conversations/" + id + "/messages").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(jsonPath("$[0].mine").value(true));
        mvc.perform(get("/chat/conversations/" + id + "/messages").header(HttpHeaders.AUTHORIZATION, dana))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("You do not have permission to do that."));
        mvc.perform(post("/chat/conversations/" + id + "/messages").header(HttpHeaders.AUTHORIZATION, dana)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"body\":\"Hi\"}"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/chat/conversations/" + id + "/read").header(HttpHeaders.AUTHORIZATION, dana))
                .andExpect(status().isForbidden());
        mvc.perform(get("/chat/conversations/9999999/messages").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isForbidden());
    }

    @Test
    void messagesAfterAnIdAreOnlyTheNewerOnes() throws Exception {
        // Arrange
        long id = open(alex, "{\"alumnusId\":" + sarahId + "}");
        send(alex, id, "First");
        MvcResult first = mvc.perform(get("/chat/conversations/" + id + "/messages")
                .header(HttpHeaders.AUTHORIZATION, sarah)).andReturn();
        long firstId = ((Number) JsonPath.read(first.getResponse().getContentAsString(), "$[0].id")).longValue();
        send(sarah, id, "Second");

        // Act and Assert
        mvc.perform(get("/chat/conversations/" + id + "/messages").param("after", String.valueOf(firstId))
                        .header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].body").value("Second"));
    }

    @Test
    void anEmptyMessageIsABadRequest() throws Exception {
        // Arrange
        long id = open(alex, "{\"alumnusId\":" + sarahId + "}");

        // Act and Assert
        mvc.perform(post("/chat/conversations/" + id + "/messages").header(HttpHeaders.AUTHORIZATION, alex)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"body\":\"   \"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Write a message of 1 to 4000 characters."));
    }

    @Test
    void unreadCountsUntilTheConversationIsRead() throws Exception {
        // Arrange
        long id = open(alex, "{\"alumnusId\":" + sarahId + "}");
        send(alex, id, "One");
        send(alex, id, "Two");

        // Act and Assert
        mvc.perform(get("/chat/unread").header(HttpHeaders.AUTHORIZATION, sarah))
                .andExpect(jsonPath("$.count").value(2));
        mvc.perform(get("/chat/unread").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(jsonPath("$.count").value(0));
        mvc.perform(post("/chat/conversations/" + id + "/read").header(HttpHeaders.AUTHORIZATION, sarah))
                .andExpect(status().isNoContent());
        mvc.perform(get("/chat/unread").header(HttpHeaders.AUTHORIZATION, sarah))
                .andExpect(jsonPath("$.count").value(0));
        mvc.perform(get("/chat/conversations").header(HttpHeaders.AUTHORIZATION, sarah))
                .andExpect(jsonPath("$[0].unreadCount").value(0))
                .andExpect(jsonPath("$[0].lastMessage.body").value("Two"));
    }

    @Test
    void contactsAreEveryoneButTheCallerMatchingTheSearch() throws Exception {
        // Act and Assert
        mvc.perform(get("/chat/contacts").param("q", "goldman").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].userId").value(sarahId));
        mvc.perform(get("/chat/contacts").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(jsonPath("$", hasSize(3)));
    }

    @Test
    void aStudentsOpeningMessageToAnAlumLandsInTheirChat() throws Exception {
        // Act
        mvc.perform(post("/me/alumni/" + sarahId + "/conversations").header(HttpHeaders.AUTHORIZATION, alex)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"message\":\"Hello from the alumni page\"}"))
                .andExpect(status().isCreated());

        // Assert
        mvc.perform(get("/chat/conversations").header(HttpHeaders.AUTHORIZATION, sarah))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].other.userId").value(alexId))
                .andExpect(jsonPath("$[0].lastMessage.body").value("Hello from the alumni page"))
                .andExpect(jsonPath("$[0].unreadCount").value(1));
    }

    @Test
    void aSentMessageIsPushedOnTheOtherPersonsStream() throws Exception {
        // Arrange
        long id = open(alex, "{\"alumnusId\":" + sarahId + "}");
        MvcResult stream = mvc.perform(get("/chat/stream").header(HttpHeaders.AUTHORIZATION, sarah)
                        .accept(MediaType.TEXT_EVENT_STREAM))
                .andExpect(request().asyncStarted())
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, containsString("no-cache")))
                .andExpect(header().string("X-Accel-Buffering", "no"))
                .andReturn();

        // Act
        send(alex, id, "Live hello");

        // Assert
        String events = stream.getResponse().getContentAsString();
        assertTrue(stream.getResponse().getContentType().startsWith(MediaType.TEXT_EVENT_STREAM_VALUE),
                stream.getResponse().getContentType());
        assertTrue(events.contains(": ping"), events);
        assertTrue(events.contains("event:message"), events);
        assertTrue(events.contains("\"body\":\"Live hello\""), events);
        assertTrue(events.contains("\"mine\":false"), events);
        assertTrue(events.contains("\"conversationId\":" + id), events);
    }

    @Test
    void chatNeedsASignedInUser() throws Exception {
        // Act and Assert
        mvc.perform(get("/chat/conversations")).andExpect(status().isUnauthorized());
        mvc.perform(get("/chat/stream")).andExpect(status().isUnauthorized());
    }
}
