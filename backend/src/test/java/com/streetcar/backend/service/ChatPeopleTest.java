package com.streetcar.backend.service;

import com.streetcar.backend.model.AlumniProfile;
import com.streetcar.backend.model.CharacterEntry;
import com.streetcar.backend.model.ChatOpenRequest;
import com.streetcar.backend.model.ChatPerson;
import com.streetcar.backend.model.StudentProfile;
import com.streetcar.backend.model.User;
import com.streetcar.backend.model.UserCharacter;
import com.streetcar.backend.repository.AlumniProfileRepository;
import com.streetcar.backend.repository.StudentProfileRepository;
import com.streetcar.backend.repository.UserCharacterRepository;
import com.streetcar.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Sort;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Optional;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class ChatPeopleTest {
    private UserRepository users;
    private AlumniProfileRepository alumniProfiles;
    private StudentProfileRepository studentProfiles;
    private UserCharacterRepository characters;
    private ChatPeople people;

    private final User morgan = user(5, "STUDENT", "Morgan A. Thibodaux");
    private final User sarah = user(20, "ALUMNI", "Sarah Kim");
    private final User bill = user(30, "ADVISOR", "Bill Hudlow");
    private final AlumniProfile sarahProfile = alumni(sarah, "Goldman Sachs IBD");
    private final StudentProfile morganProfile = student(morgan, "Junior");

    @BeforeEach
    void setUp() {
        users = mock(UserRepository.class);
        alumniProfiles = mock(AlumniProfileRepository.class);
        studentProfiles = mock(StudentProfileRepository.class);
        characters = mock(UserCharacterRepository.class);
        people = new ChatPeople(users, alumniProfiles, studentProfiles, characters);
        when(users.findById(anyLong())).thenReturn(Optional.empty());
        when(users.findById(5L)).thenReturn(Optional.of(morgan));
        when(users.findById(20L)).thenReturn(Optional.of(sarah));
        when(users.findById(30L)).thenReturn(Optional.of(bill));
        when(alumniProfiles.findById(anyLong())).thenReturn(Optional.empty());
        when(studentProfiles.findById(anyLong())).thenReturn(Optional.empty());
        when(characters.findById(anyLong())).thenReturn(Optional.empty());
    }

    private static User user(long id, String role, String name) {
        User user = new User("u" + id + "@tulane.edu", null, role, name);
        ReflectionTestUtils.setField(user, "id", id);
        return user;
    }

    private static AlumniProfile alumni(User user, String job) {
        AlumniProfile profile = new AlumniProfile(user, "Freeman", 2016, job, "New York, NY");
        ReflectionTestUtils.setField(profile, "userId", user.getId());
        return profile;
    }

    private static StudentProfile student(User user, String classYear) {
        StudentProfile profile = new StudentProfile(user, classYear);
        ReflectionTestUtils.setField(profile, "userId", user.getId());
        return profile;
    }

    private static UserCharacter drawing(User user, int peepId) {
        UserCharacter saved = new UserCharacter(user, peepId, "#e3b394", null, OffsetDateTime.now());
        ReflectionTestUtils.setField(saved, "userId", user.getId());
        return saved;
    }

    @Test
    void aUsersIdNamesThatAccountWhateverItsRole() {
        // Act
        User found = people.resolve(new ChatOpenRequest(30, null, null));

        // Assert
        assertEquals(bill, found);
    }

    @Test
    void anAlumnusIdMustNameAnAlum() {
        // Act and Assert
        assertEquals(sarah, people.resolve(new ChatOpenRequest(null, 20, null)));
        assertThrows(NoSuchElementException.class, () -> people.resolve(new ChatOpenRequest(null, 5, null)));
    }

    @Test
    void aStudentIdMustNameAStudentAndMayBeAStringOfDigits() {
        // Act and Assert
        assertEquals(morgan, people.resolve(new ChatOpenRequest(null, null, "5")));
        assertThrows(NoSuchElementException.class, () -> people.resolve(new ChatOpenRequest(null, null, 20L)));
    }

    @Test
    void anIdThatIsNotANumberOrNamesNobodyIsNotFound() {
        // Act and Assert
        assertThrows(NoSuchElementException.class,
                () -> people.resolve(new ChatOpenRequest(null, null, "morgan-thibodaux")));
        assertThrows(NoSuchElementException.class, () -> people.resolve(new ChatOpenRequest(404, null, null)));
        assertThrows(NoSuchElementException.class, () -> people.resolve(new ChatOpenRequest(true, null, null)));
    }

    @Test
    void aRequestNamingNobodyIsRefused() {
        // Act and Assert
        assertThrows(IllegalArgumentException.class, () -> people.resolve(null));
        assertThrows(IllegalArgumentException.class, () -> people.resolve(new ChatOpenRequest(null, null, null)));
    }

    @Test
    void anAlumIsShownWithTheirJobAndDrawing() {
        // Arrange
        when(alumniProfiles.findById(20L)).thenReturn(Optional.of(sarahProfile));
        when(characters.findById(20L)).thenReturn(Optional.of(drawing(sarah, 13)));

        // Act
        Optional<ChatPerson> found = people.find(20);

        // Assert
        assertEquals(Optional.of(new ChatPerson(20, "Sarah Kim", "ALUMNI", "Goldman Sachs IBD",
                new CharacterEntry(13, "#e3b394", null))), found);
    }

    @Test
    void eachRoleHasASubtitle() {
        // Act and Assert
        assertEquals("Student · Junior", ChatPeople.subtitle("STUDENT", null, morganProfile));
        assertEquals("Student", ChatPeople.subtitle("STUDENT", null, null));
        assertEquals("Tulane alum", ChatPeople.subtitle("ALUMNI", null, null));
        assertEquals("Career advisor", ChatPeople.subtitle("ADVISOR", null, null));
        assertNull(ChatPeople.subtitle("OTHER", null, null));
    }

    @Test
    void anUnknownAccountIsNobody() {
        // Act and Assert
        assertTrue(people.find(404).isEmpty());
    }

    @Test
    void contactsAreEveryoneButTheCallerMatchingNameOrSubtitleInAnyCase() {
        // Arrange
        when(users.findAll(any(Sort.class))).thenReturn(List.of(bill, morgan, sarah));
        when(alumniProfiles.findAll()).thenReturn(List.of(sarahProfile));
        when(studentProfiles.findAll()).thenReturn(List.of(morganProfile));
        when(characters.findAll()).thenReturn(List.of(drawing(sarah, 13)));

        // Act
        List<ChatPerson> everyone = people.contacts(5, null);
        List<ChatPerson> byName = people.contacts(5, "  KIM ");
        List<ChatPerson> bySubtitle = people.contacts(20, "junior");

        // Assert
        assertEquals(List.of(30L, 20L), everyone.stream().map(ChatPerson::userId).toList());
        assertEquals(List.of(20L), byName.stream().map(ChatPerson::userId).toList());
        assertEquals(new CharacterEntry(13, "#e3b394", null), byName.get(0).character());
        assertEquals(List.of(5L), bySubtitle.stream().map(ChatPerson::userId).toList());
    }

    @Test
    void contactsStopAtThirty() {
        // Arrange
        List<User> many = new ArrayList<>();
        IntStream.range(100, 140).forEach(id -> many.add(user(id, "STUDENT", "Student " + id)));
        when(users.findAll(any(Sort.class))).thenReturn(many);
        when(alumniProfiles.findAll()).thenReturn(List.of());
        when(studentProfiles.findAll()).thenReturn(List.of());
        when(characters.findAll()).thenReturn(List.of());

        // Act
        List<ChatPerson> found = people.contacts(5, "");

        // Assert
        assertEquals(ChatPeople.CONTACT_LIMIT, found.size());
    }
}
