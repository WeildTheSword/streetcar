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
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * The people in live chat: how each one is shown (a {@link ChatPerson}), who
 * a request to open a chat means, and who a person may write to.
 */
@Service
public class ChatPeople {
    static final int CONTACT_LIMIT = 30;
    private static final Sort BY_NAME = Sort.by("displayName", "id");

    private final UserRepository users;
    private final AlumniProfileRepository alumniProfiles;
    private final StudentProfileRepository studentProfiles;
    private final UserCharacterRepository characters;

    public ChatPeople(UserRepository users, AlumniProfileRepository alumniProfiles,
                      StudentProfileRepository studentProfiles, UserCharacterRepository characters) {
        this.users = users;
        this.alumniProfiles = alumniProfiles;
        this.studentProfiles = studentProfiles;
        this.characters = characters;
    }

    /** The account with this users id, shown as a chat person. */
    @Transactional(readOnly = true)
    public Optional<ChatPerson> find(long userId) {
        return users.findById(userId).map(this::person);
    }

    /** One account as a chat person, reading its profile and drawing. */
    @Transactional(readOnly = true)
    public ChatPerson person(User user) {
        long id = user.getId();
        return person(user, alumniProfiles.findById(id).orElse(null), studentProfiles.findById(id).orElse(null),
                characters.findById(id).map(ChatPeople::entry).orElse(null));
    }

    /**
     * The account a request to open a chat names: a users id of any role, an
     * alum's id (the alumni lists use the users id) or a student's (so does the
     * advisor's student list). An id that is not a number, or that names
     * nobody of that role, is not found.
     */
    @Transactional(readOnly = true)
    public User resolve(ChatOpenRequest request) {
        if (request == null || (request.userId() == null && request.alumnusId() == null
                && request.studentId() == null)) {
            throw new IllegalArgumentException("Choose someone to chat with.");
        }
        if (request.userId() != null) {
            return account(request.userId(), null);
        }
        if (request.alumnusId() != null) {
            return account(request.alumnusId(), AccountRole.ALUMNI);
        }
        return account(request.studentId(), AccountRole.STUDENT);
    }

    /** Up to 30 people other than this one, by name, whose name or subtitle holds the text (any case). */
    @Transactional(readOnly = true)
    public List<ChatPerson> contacts(long userId, String query) {
        String needle = query == null ? "" : query.strip().toLowerCase(Locale.ROOT);
        Map<Long, AlumniProfile> alumni = alumniProfiles.findAll().stream()
                .collect(Collectors.toMap(AlumniProfile::getUserId, Function.identity()));
        Map<Long, StudentProfile> students = studentProfiles.findAll().stream()
                .collect(Collectors.toMap(StudentProfile::getUserId, Function.identity()));
        Map<Long, CharacterEntry> drawings = characters.findAll().stream()
                .collect(Collectors.toMap(UserCharacter::getUserId, ChatPeople::entry));
        return users.findAll(BY_NAME).stream()
                .filter(user -> user.getId() != userId)
                .map(user -> person(user, alumni.get(user.getId()), students.get(user.getId()),
                        drawings.get(user.getId())))
                .filter(person -> matches(person, needle))
                .limit(CONTACT_LIMIT)
                .toList();
    }

    private User account(Object rawId, AccountRole role) {
        Long id = idFrom(rawId);
        return Optional.ofNullable(id)
                .flatMap(users::findById)
                .filter(user -> role == null || role.name().equals(user.getRole()))
                .orElseThrow(() -> new NoSuchElementException("That person could not be found."));
    }

    /** A number, or a string of digits; anything else (a demo profile's id, say) is no id. */
    static Long idFrom(Object raw) {
        if (raw instanceof Number number) {
            return number.longValue();
        }
        if (raw instanceof String text && text.strip().matches("\\d{1,18}")) {
            return Long.parseLong(text.strip());
        }
        return null;
    }

    private static boolean matches(ChatPerson person, String needle) {
        return needle.isEmpty()
                || person.name().toLowerCase(Locale.ROOT).contains(needle)
                || (person.subtitle() != null && person.subtitle().toLowerCase(Locale.ROOT).contains(needle));
    }

    private static ChatPerson person(User user, AlumniProfile alum, StudentProfile student, CharacterEntry drawing) {
        return new ChatPerson(user.getId(), user.getDisplayName(), user.getRole(),
                subtitle(user.getRole(), alum, student), drawing);
    }

    /** An alum's job, a student's class year, or what the role is. */
    static String subtitle(String role, AlumniProfile alum, StudentProfile student) {
        if (AccountRole.ALUMNI.name().equals(role)) {
            return alum == null ? "Tulane alum" : alum.getJobTitle();
        }
        if (AccountRole.STUDENT.name().equals(role)) {
            return student == null ? "Student" : "Student · " + student.getClassYear();
        }
        if (AccountRole.ADVISOR.name().equals(role)) {
            return "Career advisor";
        }
        return null;
    }

    private static CharacterEntry entry(UserCharacter saved) {
        return new CharacterEntry(saved.getPeepId(), saved.getSkin(), saved.getClothes());
    }
}
