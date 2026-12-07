package com.streetcar.backend.service;

import com.streetcar.backend.model.AuthRequest;
import com.streetcar.backend.model.AuthResponse;
import com.streetcar.backend.model.AuthenticatedUser;
import com.streetcar.backend.model.SessionInfo;
import com.streetcar.backend.model.SignupRequest;
import com.streetcar.backend.model.SupabaseSession;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.AdvisorAllowlist;
import com.streetcar.backend.repository.UserCharacterRepository;
import com.streetcar.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class AuthServiceTest {
    private static final String TOKEN = "supabase.access.token";
    private static final UUID SUB = UUID.fromString("6f1d4a0e-58a5-4c55-9d7e-0a1b2c3d4e5f");

    private UserRepository users;
    private SupabaseAuthClient supabase;
    private SupabaseUserService accounts;
    private AdvisorAllowlist advisors;
    private UserCharacterRepository characters;
    private AuthService service;

    @BeforeEach
    void setUp() {
        users = mock(UserRepository.class);
        supabase = mock(SupabaseAuthClient.class);
        accounts = mock(SupabaseUserService.class);
        when(users.saveAndFlush(any())).thenAnswer(call -> call.getArgument(0));
        advisors = mock(AdvisorAllowlist.class);
        characters = mock(UserCharacterRepository.class);
        service = new AuthService(users, supabase, accounts, advisors,
            characters);
    }

    private static SupabaseSession supabaseSession(String token, String email) {
        return new SupabaseSession(SUB, token, Map.of("email", email));
    }

    private void supabaseSignsUp() {
        when(supabase.signUp(anyString(), anyString(), anyString()))
                .thenAnswer(call -> supabaseSession(TOKEN, call.getArgument(0)));
    }

    /** Supabase accepts this password, and the users row for its user is this one. */
    private User signsInAs(String email, String password, String role, String name) {
        User user = User.fromSupabase(SUB, email, role, name);
        ReflectionTestUtils.setField(user, "id", 7L);
        SupabaseSession found = supabaseSession(TOKEN, email);
        when(supabase.signIn(email, password)).thenReturn(Optional.of(found));
        when(accounts.userFor(SUB.toString(), found.claims())).thenReturn(Optional.of(new AuthenticatedUser(7, role)));
        when(users.findById(7L)).thenReturn(Optional.of(user));
        return user;
    }

    @Test
    void signUpSavesTheSupabaseIdNameAndRoleAndNoPassword() {
        // Arrange
        supabaseSignsUp();
        SignupRequest request = new SignupRequest(" Alex Rivera ", "Alex@Tulane.edu", "secret", "student");
        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);

        // Act
        Optional<AuthResponse> created = service.signUp(request);

        // Assert
        verify(supabase).signUp("alex@tulane.edu", "secret", "Alex Rivera");
        verify(users).saveAndFlush(saved.capture());
        User user = saved.getValue();
        assertEquals(SUB, user.getSupabaseId());
        assertEquals("alex@tulane.edu", user.getEmail());
        assertEquals("STUDENT", user.getRole());
        assertEquals("Alex Rivera", user.getDisplayName());
        assertNull(user.getPasswordHash());
        assertTrue(created.isPresent());
        assertEquals(TOKEN, created.get().token());
        assertEquals("AR", created.get().initials());
        assertEquals("Alex Rivera", created.get().displayName());
        assertFalse(created.get().onboarded());
    }

    @Test
    void signUpCreatesAdvisorAccountWithSingleNameInitial() {
        // Arrange
        supabaseSignsUp();
        when(advisors.allows("cher@tulane.edu")).thenReturn(true);
        SignupRequest request = new SignupRequest("Cher", "cher@tulane.edu", "secret", "ADVISOR");

        // Act
        Optional<AuthResponse> created = service.signUp(request);

        // Assert
        assertTrue(created.isPresent());
        assertEquals("ADVISOR", created.get().role());
        assertEquals(DemoFixtures.BILL_ID, created.get().profileId());
        assertEquals("C", created.get().initials());
        assertTrue(created.get().onboarded());
    }

    @Test
    void signUpMakesAStudentForAnEmailNotOnTheAdvisorListWhateverRoleItAsksFor() {
        // Arrange
        supabaseSignsUp();
        when(advisors.allows("dana@tulane.edu")).thenReturn(false);

        // Act
        Optional<AuthResponse> created = service.signUp(new SignupRequest("Dana Roy", "Dana@Tulane.edu ", "secret", "ADVISOR"));

        // Assert
        assertEquals("STUDENT", created.orElseThrow().role());
    }

    @Test
    void signUpMakesAnAdvisorForAReservedEmailWithNoRoleAskedFor() {
        // Arrange
        supabaseSignsUp();
        when(advisors.allows("cher@tulane.edu")).thenReturn(true);

        // Act
        Optional<AuthResponse> created = service.signUp(new SignupRequest("Cher Vail", "cher@tulane.edu", "secret", null));

        // Assert
        assertEquals("ADVISOR", created.orElseThrow().role());
    }

    @Test
    void signUpRejectsBlankFieldsAndTakenEmailWithoutAskingSupabase() {
        // Arrange
        when(users.existsByEmail("morgan@tulane.edu")).thenReturn(true);
        SignupRequest blankName = new SignupRequest(" ", "new@tulane.edu", "secret", "STUDENT");
        SignupRequest takenEmail = new SignupRequest("Morgan", " Morgan@Tulane.edu", "secret", "STUDENT");

        // Act + Assert
        assertTrue(service.signUp(null).isEmpty());
        assertTrue(service.signUp(blankName).isEmpty());
        assertTrue(service.signUp(takenEmail).isEmpty());
        verifyNoInteractions(supabase);
        verify(users, never()).saveAndFlush(any());
    }

    @Test
    void signUpRejectsDetailsTooLongToStoreWithoutAskingSupabase() {
        // Arrange: Supabase would keep a user whose row could then not be saved
        SignupRequest longName = new SignupRequest("x".repeat(121), "new@tulane.edu", "secret", "STUDENT");
        SignupRequest longEmail = new SignupRequest("Alex", "x".repeat(250) + "@tulane.edu", "secret", "STUDENT");

        // Act + Assert
        assertThrows(IllegalArgumentException.class, () -> service.signUp(longName));
        assertThrows(IllegalArgumentException.class, () -> service.signUp(longEmail));
        verifyNoInteractions(supabase);
    }

    @Test
    void signUpTreatsAnEmailSupabaseAlreadyHasAsTaken() {
        // Arrange
        when(supabase.signUp(anyString(), anyString(), anyString())).thenThrow(new ConflictException("taken"));

        // Act
        Optional<AuthResponse> created = service.signUp(
            new SignupRequest("Alex Rivera", "alex@tulane.edu", "secret", "STUDENT"));

        // Assert
        assertTrue(created.isEmpty());
        verify(users, never()).saveAndFlush(any());
    }

    @Test
    void signUpTreatsAnEmailClaimedMeanwhileAsTaken() {
        // Arrange
        supabaseSignsUp();
        when(users.saveAndFlush(any())).thenThrow(new DataIntegrityViolationException("duplicate email"));

        // Act
        Optional<AuthResponse> created = service.signUp(
            new SignupRequest("Alex Rivera", "alex@tulane.edu", "secret", "STUDENT"));

        // Assert
        assertTrue(created.isEmpty());
    }

    @Test
    void signUpWithAnEmailToConfirmSavesTheRowButStartsNoSession() {
        // Arrange
        when(supabase.signUp(anyString(), anyString(), anyString())).thenReturn(supabaseSession(null, "cher@tulane.edu"));
        when(advisors.allows("cher@tulane.edu")).thenReturn(true);
        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);

        // Act + Assert
        assertThrows(EmailNotConfirmedException.class, () -> service.signUp(
            new SignupRequest("Cher Vail", "cher@tulane.edu", "secret", "ADVISOR")));
        verify(users).saveAndFlush(saved.capture());
        assertEquals("ADVISOR", saved.getValue().getRole());
        assertEquals(SUB, saved.getValue().getSupabaseId());
    }

    @Test
    void signInReturnsSupabasesTokenForTheMatchingPassword() {
        // Arrange
        signsInAs("morgan@tulane.edu", "streetcar", "STUDENT", "Morgan A. Thibodaux");

        // Act
        Optional<AuthResponse> response = service.signIn(new AuthRequest("  Morgan@Tulane.edu ", "streetcar"));

        // Assert
        assertTrue(response.isPresent());
        assertEquals(TOKEN, response.get().token());
        assertEquals("STUDENT", response.get().role());
        assertEquals(DemoFixtures.MORGAN_ID, response.get().profileId());
        assertEquals("Morgan A. Thibodaux", response.get().displayName());
        assertEquals("MT", response.get().initials());
        assertFalse(response.get().onboarded());
    }

    @Test
    void signInNeverFindsTheAccountByEmail() {
        // Arrange: an advisor's row, and a Supabase user with the advisor's email that is not linked to it
        User bill = new User("bill.hudlow@tulane.edu", "hash", "ADVISOR", "Bill Hudlow");
        when(users.findByEmail("bill.hudlow@tulane.edu")).thenReturn(Optional.of(bill));
        SupabaseSession impostor = supabaseSession(TOKEN, "bill.hudlow@tulane.edu");
        when(supabase.signIn("bill.hudlow@tulane.edu", "secret")).thenReturn(Optional.of(impostor));
        when(accounts.userFor(SUB.toString(), impostor.claims())).thenReturn(Optional.empty());

        // Act
        Optional<AuthResponse> response = service.signIn(new AuthRequest("bill.hudlow@tulane.edu", "secret"));

        // Assert
        assertTrue(response.isEmpty());
        verify(users, never()).findByEmail(any());
    }

    @Test
    void signInMarksAdvisorAsOnboarded() {
        // Arrange
        signsInAs("bill.hudlow@tulane.edu", "streetcar", "ADVISOR", "Bill Hudlow");

        // Act
        Optional<AuthResponse> response = service.signIn(new AuthRequest("bill.hudlow@tulane.edu", "streetcar"));

        // Assert
        assertTrue(response.isPresent());
        assertEquals("ADVISOR", response.get().role());
        assertTrue(response.get().onboarded());
    }

    @Test
    void signInWearsTheSignedInNameOverTheFixtureProfile() {
        // Arrange
        signsInAs("alex@tulane.edu", "secret", "STUDENT", "Alex Rivera");

        // Act
        AuthResponse response = service.signIn(new AuthRequest("alex@tulane.edu", "secret")).orElseThrow();

        // Assert
        assertEquals("Alex Rivera", response.displayName());
        assertEquals("AR", response.initials());
    }

    @Test
    void aStudentIsOnboardedOnlyWhenTheirOwnAccountSaysSo() {
        // Arrange
        User alex = User.fromSupabase(SUB, "alex@tulane.edu", "STUDENT", "Alex Rivera");
        User blair = User.fromSupabase(UUID.randomUUID(), "blair@tulane.edu", "STUDENT", "Blair Chen");
        ReflectionTestUtils.setField(alex, "id", 7L);
        ReflectionTestUtils.setField(blair, "id", 8L);
        ReflectionTestUtils.setField(alex, "onboardedAt", java.time.OffsetDateTime.now());
        when(users.findById(7L)).thenReturn(Optional.of(alex));
        when(users.findById(8L)).thenReturn(Optional.of(blair));

        // Act
        boolean alexs = service.currentSession(new AuthenticatedUser(7, "STUDENT")).orElseThrow().onboarded();
        boolean blairs = service.currentSession(new AuthenticatedUser(8, "STUDENT")).orElseThrow().onboarded();

        // Assert
        assertTrue(alexs);
        assertFalse(blairs);
    }

    @Test
    void anotherStudentsNameIsNotWornOverMine() {
        // Arrange
        User alex = User.fromSupabase(SUB, "alex@tulane.edu", "STUDENT", "Alex Rivera");
        User blair = User.fromSupabase(UUID.randomUUID(), "blair@tulane.edu", "STUDENT", "Blair Chen");
        ReflectionTestUtils.setField(alex, "id", 7L);
        ReflectionTestUtils.setField(blair, "id", 8L);
        when(users.findById(7L)).thenReturn(Optional.of(alex));
        when(users.findById(8L)).thenReturn(Optional.of(blair));

        // Act
        service.currentSession(new AuthenticatedUser(8, "STUDENT"));
        SessionInfo alexs = service.currentSession(new AuthenticatedUser(7, "STUDENT")).orElseThrow();

        // Assert
        assertEquals("Alex Rivera", alexs.displayName());
    }

    @Test
    void signInRejectsAPasswordSupabaseDoesNotAccept() {
        // Arrange
        when(supabase.signIn("morgan@tulane.edu", "wrong")).thenReturn(Optional.empty());

        // Act
        Optional<AuthResponse> response = service.signIn(new AuthRequest("morgan@tulane.edu", "wrong"));

        // Assert
        assertTrue(response.isEmpty());
        verifyNoInteractions(accounts);
    }

    @Test
    void signInRejectsMissingCredentials() {
        // Arrange
        AuthRequest noEmail = new AuthRequest(null, "streetcar");
        AuthRequest noPassword = new AuthRequest("morgan@tulane.edu", null);

        // Act + Assert
        assertTrue(service.signIn(null).isEmpty());
        assertTrue(service.signIn(noEmail).isEmpty());
        assertTrue(service.signIn(noPassword).isEmpty());
        verifyNoInteractions(supabase);
    }

    @Test
    void theCurrentSessionIsTheAccountsRoleAndProfile() {
        // Arrange
        User bill = new User("bill@tulane.edu", null, "ADVISOR", "Bill Hudlow");
        when(users.findById(3L)).thenReturn(Optional.of(bill));

        // Act
        SessionInfo session = service.currentSession(new AuthenticatedUser(3, "ADVISOR")).orElseThrow();

        // Assert
        assertEquals("ADVISOR", session.role());
        assertEquals(DemoFixtures.BILL_ID, session.profileId());
        assertEquals("BH", session.initials());
        assertEquals("bill@tulane.edu", session.email());
        assertTrue(session.onboarded());
    }

    @Test
    void theSessionSaysWhetherTheUserHasMadeACharacter() {
        // Arrange
        User bill = new User("bill@tulane.edu", null, "ADVISOR", "Bill Hudlow");
        ReflectionTestUtils.setField(bill, "id", 3L);
        when(users.findById(3L)).thenReturn(Optional.of(bill));
        when(characters.existsById(3L)).thenReturn(false);
        AuthenticatedUser who = new AuthenticatedUser(3, "ADVISOR");

        // Act
        boolean before = service.currentSession(who).orElseThrow().hasCharacter();
        when(characters.existsById(3L)).thenReturn(true);
        boolean after = service.currentSession(who).orElseThrow().hasCharacter();

        // Assert
        assertFalse(before);
        assertTrue(after);
    }

    @Test
    void signInSaysWhetherTheUserHasMadeACharacter() {
        // Arrange
        signsInAs("morgan@tulane.edu", "streetcar", "STUDENT", "Morgan A. Thibodaux");
        AuthRequest request = new AuthRequest("morgan@tulane.edu", "streetcar");

        // Act
        boolean before = service.signIn(request).orElseThrow().hasCharacter();
        when(characters.existsById(any())).thenReturn(true);
        boolean after = service.signIn(request).orElseThrow().hasCharacter();

        // Assert
        assertFalse(before);
        assertTrue(after);
    }

    @Test
    void aNewSignUpHasNoCharacterYet() {
        // Arrange
        supabaseSignsUp();

        // Act
        AuthResponse created = service.signUp(
            new SignupRequest("Alex Rivera", "alex@tulane.edu", "secret", "STUDENT")).orElseThrow();

        // Assert
        assertFalse(created.hasCharacter());
    }
}
