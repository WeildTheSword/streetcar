package com.streetcar.backend.service;

import com.streetcar.backend.model.AccountInfo.AccountConversation;
import com.streetcar.backend.model.AlumniConversation;
import com.streetcar.backend.model.AlumniEntry;
import com.streetcar.backend.model.AlumniProfile;
import com.streetcar.backend.model.AlumniRadarRow;
import com.streetcar.backend.model.CharacterEntry;
import com.streetcar.backend.model.Conversation;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.AlumniProfileRepository;
import com.streetcar.backend.repository.ChatParticipantRepository;
import com.streetcar.backend.repository.ConversationRepository;
import com.streetcar.backend.repository.StudentResumeRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Stream;

/**
 * Alumni accounts and their conversations with students, read from the
 * alumni_profiles and conversations tables; how many students an alum is
 * talking to also counts live chat. Each read runs in a transaction
 * because the users on either side of a conversation load lazily.
 */
@Service
public class AlumniService {
    private final AlumniProfileRepository profiles;
    private final ConversationRepository conversations;
    private final CharacterService characters;
    private final StudentResumeRepository resumes;
    private final ChatParticipantRepository chatParticipants;
    private final Clock clock;

    public AlumniService(AlumniProfileRepository profiles, ConversationRepository conversations,
                         CharacterService characters, StudentResumeRepository resumes,
                         ChatParticipantRepository chatParticipants, Clock clock) {
        this.profiles = profiles;
        this.conversations = conversations;
        this.characters = characters;
        this.resumes = resumes;
        this.chatParticipants = chatParticipants;
        this.clock = clock;
    }

    /** A student's threads with alumni, newest first, in the shape the dashboards render. */
    @Transactional(readOnly = true)
    public List<AlumniConversation> conversationsFor(long studentId) {
        return conversations.findByStudentIdOrderByUpdatedAtDesc(studentId).stream()
                .map(this::toAlumniConversation)
                .toList();
    }

    /** Every alumni account, with how many students it is talking to. */
    @Transactional(readOnly = true)
    public List<AlumniRadarRow> radar() {
        return profiles.findAllByOrderByGradYearDescUserDisplayNameAsc().stream()
                .map(profile -> {
                    int students = studentCount(profile.getUserId());
                    return new AlumniRadarRow(Names.initials(profile.getUser().getDisplayName()),
                            profile.nameWithClass(), profile.getSchool(), profile.getJobTitle(),
                            profile.getCity(), students, matchLabel(students),
                            characterOf(profile.getUserId()));
                })
                .toList();
    }

    /** The advisor's alumni database: every alumni account and its profile. */
    @Transactional(readOnly = true)
    public List<AlumniEntry> directory() {
        return profiles.findAllByOrderByGradYearDescUserDisplayNameAsc().stream()
                .map(profile -> {
                    User user = profile.getUser();
                    return new AlumniEntry(user.getId(), user.getDisplayName(), Names.initials(user.getDisplayName()),
                            user.getEmail(), profile.getSchool(), profile.getGradYear(), profile.getJobTitle(),
                            profile.getCity(), studentCount(user.getId()), characterOf(user.getId()));
                })
                .toList();
    }

    public Optional<AlumniProfile> profile(long userId) {
        return profiles.findById(userId);
    }

    /** A student's threads for their account page, each named by the alum. */
    @Transactional(readOnly = true)
    public List<AccountConversation> accountConversationsForStudent(long studentId) {
        return conversations.findByStudentIdOrderByUpdatedAtDesc(studentId).stream()
                .map(c -> accountConversation(c, c.getAlumnus(), false))
                .toList();
    }

    /** An alum's threads for their account page, each named by the student. */
    @Transactional(readOnly = true)
    public List<AccountConversation> accountConversationsForAlumnus(long alumnusId) {
        List<Conversation> threads = conversations.findByAlumnusIdOrderByUpdatedAtDesc(alumnusId);
        List<Long> studentIds = threads.stream().map(c -> c.getStudent().getId()).distinct().toList();
        // One query for the whole list, so a row can offer "View resume" only when there is one to open.
        Set<Long> withResume = studentIds.isEmpty() ? Set.of() : Set.copyOf(resumes.findUserIdsWithResume(studentIds));
        return threads.stream()
                .map(c -> accountConversation(c, c.getStudent(), withResume.contains(c.getStudent().getId())))
                .toList();
    }

    private AccountConversation accountConversation(Conversation conversation, User other, boolean hasResume) {
        return new AccountConversation(conversation.getId(), other.getId(), other.getDisplayName(), conversation.getStatus(),
                statusLabel(conversation.getStatus()), conversation.getSnippet(), hasResume);
    }

    private AlumniConversation toAlumniConversation(Conversation conversation) {
        User alum = conversation.getAlumnus();
        Optional<AlumniProfile> profile = profiles.findById(alum.getId());
        String role = profile
                .map(p -> schoolName(p) + " '" + String.format("%02d", p.getGradYear() % 100) + " · " + p.getJobTitle())
                .orElse("Tulane alum");
        String status = conversation.getStatus();
        return new AlumniConversation(Names.initials(alum.getDisplayName()), alum.getDisplayName(), role,
                conversation.getSnippet(), prefix(status), status, statusLabel(status),
                profile.map(AlumniProfile::getCity).orElse(""), ago(conversation.getUpdatedAt()),
                conversation.isUnread(), characterOf(alum.getId()));
    }

    /** The alum's saved character, or null when they have not drawn one. */
    private CharacterEntry characterOf(long alumnusId) {
        return characters.find(alumnusId).orElse(null);
    }

    /**
     * The students talking to this alum, each once: those with an older conversation and those who share a
     * live chat with them, whoever opened it and even before anyone writes (SCRUM-224). Both are users ids,
     * so one student in both counts once.
     */
    private int studentCount(long alumnusId) {
        return (int) Stream.concat(
                        conversations.findByAlumnusIdOrderByUpdatedAtDesc(alumnusId).stream()
                                .map(c -> c.getStudent().getId()),
                        chatParticipants.studentsInChatWith(alumnusId).stream())
                .distinct()
                .count();
    }

    /** "Freeman · Finance" is shown as "Freeman" next to a class year. */
    private static String schoolName(AlumniProfile profile) {
        return profile.getSchool().split(" · ")[0];
    }

    static String statusLabel(String status) {
        return switch (status) {
            case "reply" -> "Replied";
            case "sent" -> "Sent";
            case "draft" -> "Draft ready";
            case "warm" -> "Reply owed";
            case StudentWorkspaceService.CHAT_OPEN -> "Chat open";
            default -> status;
        };
    }

    private static String prefix(String status) {
        return switch (status) {
            case "sent" -> "You:";
            case "draft" -> "Draft:";
            default -> null;
        };
    }

    private static String matchLabel(int students) {
        return switch (students) {
            case 0 -> "0 matches";
            case 1 -> "1 student";
            default -> students + " students";
        };
    }

    /** "12 min", "4h", "Yesterday", "3d": how long ago, the way the inbox shows it. */
    String ago(OffsetDateTime when) {
        Duration elapsed = Duration.between(when, OffsetDateTime.now(clock));
        if (elapsed.toMinutes() < 1) return "Just now";
        if (elapsed.toHours() < 1) return elapsed.toMinutes() + " min";
        if (elapsed.toDays() < 1) return elapsed.toHours() + "h";
        if (elapsed.toDays() == 1) return "Yesterday";
        return elapsed.toDays() + "d";
    }
}
