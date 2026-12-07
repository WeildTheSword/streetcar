package com.streetcar.backend.service;

import com.streetcar.backend.model.AuthenticatedUser;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class SupabaseUserServiceTest {
    private static final UUID SUB = UUID.fromString("6f1d4a0e-58a5-4c55-9d7e-0a1b2c3d4e5f");

    private UserRepository users;
    private SupabaseUserService service;

    @BeforeEach
    void setUp() {
        users = mock(UserRepository.class);
        service = new SupabaseUserService(users);
    }

    private static User account(long id, String role) {
        User user = User.fromSupabase(SUB, "alex@tulane.edu", role, "Alex Rivera");
        ReflectionTestUtils.setField(user, "id", id);
        return user;
    }

    private static Map<String, Object> claims(String email, Object metadata) {
        Map<String, Object> claims = new HashMap<>();
        claims.put("email", email);
        claims.put("user_metadata", metadata);
        return claims;
    }

    private User createdFrom(Map<String, Object> claims) {
        when(users.saveAndFlush(any())).thenAnswer(call -> {
            ReflectionTestUtils.setField(call.<User>getArgument(0), "id", 8L);
            return call.getArgument(0);
        });
        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        service.userFor(SUB.toString(), claims);
        verify(users).saveAndFlush(saved.capture());
        return saved.getValue();
    }

    @Test
    void aKnownSubjectGivesThatAccountsIdAndRole() {
        // Arrange
        when(users.findBySupabaseId(SUB)).thenReturn(Optional.of(account(7, "ADVISOR")));

        // Act
        Optional<AuthenticatedUser> who = service.userFor(SUB.toString(), claims("alex@tulane.edu", Map.of()));

        // Assert
        assertEquals(Optional.of(new AuthenticatedUser(7, "ADVISOR")), who);
        verify(users, never()).saveAndFlush(any());
    }

    @Test
    void aSubjectSeenForTheFirstTimeBecomesAStudent() {
        // Act
        User created = createdFrom(claims(" Alex@Tulane.edu ", Map.of("full_name", "Alex Rivera")));

        // Assert
        assertEquals(SUB, created.getSupabaseId());
        assertEquals("alex@tulane.edu", created.getEmail());
        assertEquals("STUDENT", created.getRole());
        assertEquals("Alex Rivera", created.getDisplayName());
        assertNull(created.getPasswordHash());
    }

    @Test
    void aRoleTheUserWroteIntoTheirOwnMetadataIsIgnored() {
        // Act: Supabase lets a signed-in user edit user_metadata
        User created = createdFrom(claims("alex@tulane.edu", Map.of("role", "ADVISOR")));

        // Assert
        assertEquals("STUDENT", created.getRole());
    }

    @Test
    void withNoNameTheEmailNamesTheAccount() {
        // Act
        User created = createdFrom(claims("alex.rivera@tulane.edu", null));

        // Assert
        assertEquals("alex.rivera", created.getDisplayName());
    }

    @Test
    void anAppleRelayEmailWithNoNameIsCalledNewStudent() {
        // Act
        User created = createdFrom(claims("x7k2q9@PrivateRelay.AppleID.com", null));

        // Assert
        assertEquals("New student", created.getDisplayName());
    }

    @Test
    void anAppleRelayEmailWithAGivenNameKeepsThatName() {
        // Act
        User created = createdFrom(claims("x7k2q9@privaterelay.appleid.com", Map.of("full_name", "Alex Rivera")));

        // Assert
        assertEquals("Alex Rivera", created.getDisplayName());
    }

    @Test
    void aNormalEmailWithNoNameStillUsesTheLocalPart() {
        // Act
        User created = createdFrom(claims("alex@gmail.com", Map.of()));

        // Assert
        assertEquals("alex", created.getDisplayName());
    }

    @Test
    void aNameTooLongForTheColumnIsShortened() {
        // Act
        User created = createdFrom(claims("alex@tulane.edu", Map.of("name", "x".repeat(500))));

        // Assert
        assertEquals(120, created.getDisplayName().length());
    }

    @Test
    void anEmailThatBelongsToAnotherAccountIsNotTakenOver() {
        // Arrange: an advisor whose row is not linked to this Supabase user
        when(users.existsByEmail("bill.hudlow@tulane.edu")).thenReturn(true);

        // Act
        Optional<AuthenticatedUser> who = service.userFor(SUB.toString(), claims("bill.hudlow@tulane.edu", Map.of()));

        // Assert
        assertTrue(who.isEmpty());
        verify(users, never()).saveAndFlush(any());
    }

    @Test
    void twoFirstRequestsAtOnceShareTheOneAccount() {
        // Arrange: the other request inserts between this one's lookup and its save
        when(users.findBySupabaseId(SUB)).thenReturn(Optional.empty(), Optional.of(account(9, "STUDENT")));
        when(users.saveAndFlush(any())).thenThrow(new DataIntegrityViolationException("duplicate supabase_id"));

        // Act
        Optional<AuthenticatedUser> who = service.userFor(SUB.toString(), claims("alex@tulane.edu", Map.of()));

        // Assert
        assertEquals(Optional.of(new AuthenticatedUser(9, "STUDENT")), who);
    }

    @Test
    void aSubjectThatIsNotASupabaseIdIsRefused() {
        // Act + Assert
        assertTrue(service.userFor("42", claims("alex@tulane.edu", Map.of())).isEmpty());
        assertTrue(service.userFor(null, claims("alex@tulane.edu", Map.of())).isEmpty());
    }

    @Test
    void aTokenWithNoEmailIsRefused() {
        // Act + Assert: an anonymous Supabase sign-in has none
        assertTrue(service.userFor(SUB.toString(), claims(null, Map.of())).isEmpty());
        assertTrue(service.userFor(SUB.toString(), claims(" ", Map.of())).isEmpty());
        verify(users, never()).saveAndFlush(any());
    }
}
