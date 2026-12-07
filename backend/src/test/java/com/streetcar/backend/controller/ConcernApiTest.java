package com.streetcar.backend.controller;

import com.streetcar.backend.TestTokens;
import com.streetcar.backend.model.ConcernDraft;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.StudentConcernRepository;
import com.streetcar.backend.repository.UserRepository;
import com.streetcar.backend.service.AudioClip;
import com.streetcar.backend.service.ConcernSummarizer;
import com.streetcar.backend.service.FfmpegAudioConverter;
import com.streetcar.backend.service.TestAudio;
import com.streetcar.backend.service.Transcriber;
import com.streetcar.backend.service.VoiceException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Arrays;
import java.util.List;

import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * The concerns and voice endpoints through the real mappings, security and schema.sql, with the transcriber,
 * Claude and ffmpeg replaced by fakes: nothing here calls a transcription service or Anthropic.
 */
@SpringBootTest
@AutoConfigureMockMvc
class ConcernApiTest {
    private static final String TWO = """
            {"concerns":[{"title":"  Rent in New York ","detail":"No family help with the move."},
                         {"title":"The Goldman screen","detail":"I need more reps."}]}""";

    @Autowired
    private MockMvc mvc;
    @Autowired
    private UserRepository users;
    @Autowired
    private StudentConcernRepository stored;
    @MockitoBean
    private Transcriber transcriber;
    @MockitoBean
    private ConcernSummarizer summarizer;
    @MockitoBean
    private FfmpegAudioConverter converter;

    private long alexId;
    private String alex;
    private String chris;
    private String advisor;

    @BeforeEach
    void seed() {
        stored.deleteAll();
        users.deleteAll();
        User alexUser = users.save(new User("alex@tulane.edu", null, "STUDENT", "Alex Rivera"));
        User chrisUser = users.save(new User("chris@tulane.edu", null, "STUDENT", "Chris Boudreaux"));
        User bill = users.save(new User("bill@tulane.edu", null, "ADVISOR", "Bill Hudlow"));
        alexId = alexUser.getId();
        alex = TestTokens.bearer(alexId, "STUDENT");
        chris = TestTokens.bearer(chrisUser.getId(), "STUDENT");
        advisor = TestTokens.bearer(bill.getId(), "ADVISOR");
        when(transcriber.configured()).thenReturn(true);
        when(summarizer.configured()).thenReturn(true);
        when(transcriber.accepts(any())).thenAnswer(call -> ((AudioClip) call.getArgument(0)).isPcm16kMono());
        when(transcriber.transcribe(any())).thenReturn("I am worried about rent and the Goldman screen.");
        when(summarizer.summarize(anyString())).thenReturn(List.of(
                new ConcernDraft("Rent in New York", "No family help with the move — it adds up!"),
                new ConcernDraft("The Goldman screen", "I need more reps.")));
    }

    private static MockMultipartFile recording(byte[] bytes) {
        return new MockMultipartFile("file", "concerns.wav", "audio/wav", bytes);
    }

    @Test
    void aStudentWithNothingSavedGetsAnEmptyList() throws Exception {
        mvc.perform(get("/me/concerns").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void savingReplacesTheListAndTheDashboardShowsItToThatStudentOnly() throws Exception {
        // Act
        mvc.perform(put("/me/concerns").header(HttpHeaders.AUTHORIZATION, alex)
                        .contentType(MediaType.APPLICATION_JSON).content(TWO))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].title").value("Rent in New York"))
                .andExpect(jsonPath("$[1].tone").value("amber"));
        mvc.perform(put("/me/concerns").header(HttpHeaders.AUTHORIZATION, alex)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"concerns\":[{\"title\":\"Only one\",\"detail\":\"Now.\"}]}"))
                .andExpect(status().isOk());

        // Assert
        mvc.perform(get("/me/concerns").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].title").value("Only one"));
        mvc.perform(get("/students/morgan-thibodaux").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.concerns", hasSize(1)))
                .andExpect(jsonPath("$.concerns[0].detail").value("Now."));
        mvc.perform(get("/students/morgan-thibodaux").header(HttpHeaders.AUTHORIZATION, chris))
                .andExpect(jsonPath("$.concerns", hasSize(0)));
    }

    @Test
    void anAdvisorOpeningTheStudentsRecordSeesTheirSavedConcerns() throws Exception {
        // Arrange
        mvc.perform(put("/me/concerns").header(HttpHeaders.AUTHORIZATION, alex)
                .contentType(MediaType.APPLICATION_JSON).content(TWO)).andExpect(status().isOk());

        // Act and Assert
        mvc.perform(get("/advisor/students/" + alexId).header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.concerns", hasSize(2)))
                .andExpect(jsonPath("$.concerns[1].title").value("The Goldman screen"));
    }

    @Test
    void badListsAreRefusedWith400() throws Exception {
        // Arrange
        String seven = "{\"concerns\":[" + String.join(",",
                Arrays.stream(new String[7]).map(x -> "{\"title\":\"t\",\"detail\":\"d\"}").toList()) + "]}";

        // Act and Assert
        for (String body : List.of(seven, "{\"concerns\":[{\"title\":\"\",\"detail\":\"d\"}]}",
                "{\"concerns\":[{\"title\":\"" + "x".repeat(61) + "\",\"detail\":\"d\"}]}", "{}", "not json")) {
            mvc.perform(put("/me/concerns").header(HttpHeaders.AUTHORIZATION, alex)
                            .contentType(MediaType.APPLICATION_JSON).content(body))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.message").exists());
        }
    }

    @Test
    void advisorsHaveNoConcernsOrVoiceOfTheirOwn() throws Exception {
        mvc.perform(get("/me/concerns").header(HttpHeaders.AUTHORIZATION, advisor)).andExpect(status().isForbidden());
        mvc.perform(get("/me/voice").header(HttpHeaders.AUTHORIZATION, advisor)).andExpect(status().isForbidden());
        mvc.perform(multipart("/me/voice/concerns").file(recording(TestAudio.wav16k()))
                .header(HttpHeaders.AUTHORIZATION, advisor)).andExpect(status().isForbidden());
        mvc.perform(get("/me/voice")).andExpect(status().isUnauthorized());
        verify(transcriber, never()).transcribe(any());
    }

    @Test
    void voiceIsAvailableOnlyWithBothServices() throws Exception {
        mvc.perform(get("/me/voice").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.available").value(true));
        when(transcriber.configured()).thenReturn(false);
        mvc.perform(get("/me/voice").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(jsonPath("$.available").value(false));
    }

    @Test
    void aRecordingComesBackAsAProposalInTheCopyRulesAndIsNotSaved() throws Exception {
        // Act and Assert
        mvc.perform(multipart("/me/voice/concerns").file(recording(TestAudio.wav16k()))
                        .header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transcript").value("I am worried about rent and the Goldman screen."))
                .andExpect(jsonPath("$.concerns", hasSize(2)))
                .andExpect(jsonPath("$.concerns[0].detail").value("No family help with the move, it adds up."));
        assertEquals(0, stored.count());
    }

    @Test
    void withoutTheServicesARecordingAnswers503() throws Exception {
        // Arrange
        when(summarizer.configured()).thenReturn(false);

        // Act and Assert
        mvc.perform(multipart("/me/voice/concerns").file(recording(TestAudio.wav16k()))
                        .header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.message").value("Talking it through is not set up on this server."));
    }

    @Test
    void aRecordingOverTenMegabytesAnswers413() throws Exception {
        // Arrange
        byte[] big = Arrays.copyOf(TestAudio.wav16k(), 10 * 1024 * 1024 + 1);

        // Act and Assert
        mvc.perform(multipart("/me/voice/concerns").file(recording(big)).header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isPayloadTooLarge());
        verify(transcriber, never()).transcribe(any());
    }

    @Test
    void eachFailureAnswersItsStatus() throws Exception {
        // Empty or not audio: 400
        mvc.perform(multipart("/me/voice/concerns").file(recording(new byte[0])).header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isBadRequest());
        // No file part: 400
        mvc.perform(multipart("/me/voice/concerns").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isBadRequest());
        // An m4a with no way to take it: 415
        when(converter.toPcm16kMonoWav(any())).thenThrow(VoiceException.unsupportedAudio());
        mvc.perform(multipart("/me/voice/concerns").file(recording(TestAudio.m4a())).header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isUnsupportedMediaType());
        // Nothing said: 422
        when(transcriber.transcribe(any())).thenReturn(" ");
        mvc.perform(multipart("/me/voice/concerns").file(recording(TestAudio.wav16k())).header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isUnprocessableEntity());
        // The provider failed: 502
        when(transcriber.transcribe(any())).thenThrow(VoiceException.providerFailed());
        mvc.perform(multipart("/me/voice/concerns").file(recording(TestAudio.wav16k())).header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isBadGateway());
    }
}
