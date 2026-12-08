package com.streetcar.backend.service;

import com.streetcar.backend.model.AccountInfo.AccountAppointment;
import com.streetcar.backend.model.AlumniContact;
import com.streetcar.backend.model.AlumniProfile;
import com.streetcar.backend.model.CharacterEntry;
import com.streetcar.backend.model.ChatMessageEntry;
import com.streetcar.backend.model.ChatSummary;
import com.streetcar.backend.model.Conversation;
import com.streetcar.backend.model.StudentWorkspaceSummary;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.AlumniProfileRepository;
import com.streetcar.backend.repository.AppointmentRepository;
import com.streetcar.backend.repository.ChatParticipantRepository;
import com.streetcar.backend.repository.ConversationRepository;
import com.streetcar.backend.repository.JobApplicationRepository;
import com.streetcar.backend.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * The signed-in student's own tabs: the home counts, their appointments, and
 * the alumni they can browse and write to. Applications and the resume have
 * services of their own.
 */
@Service
public class StudentWorkspaceService {
    /** The status of a live chat with an alum that nobody has written in yet. */
    static final String CHAT_OPEN = "open";

    private static final String ALUMNI = AccountRole.ALUMNI.name();

    private final UserRepository users;
    private final AlumniProfileRepository alumniProfiles;
    private final ConversationRepository conversations;
    private final AppointmentRepository appointmentRows;
    private final JobApplicationRepository applications;
    private final AppointmentService appointments;
    private final CharacterService characters;
    private final ChatService chat;
    private final ChatParticipantRepository chatParticipants;
    private final Clock clock;

    public StudentWorkspaceService(UserRepository users, AlumniProfileRepository alumniProfiles,
                                   ConversationRepository conversations, AppointmentRepository appointmentRows,
                                   JobApplicationRepository applications, AppointmentService appointments,
                                   CharacterService characters, ChatService chat,
                                   ChatParticipantRepository chatParticipants, Clock clock) {
        this.users = users;
        this.alumniProfiles = alumniProfiles;
        this.conversations = conversations;
        this.appointmentRows = appointmentRows;
        this.applications = applications;
        this.appointments = appointments;
        this.characters = characters;
        this.chat = chat;
        this.chatParticipants = chatParticipants;
        this.clock = clock;
    }

    /**
     * How many alumni the student is talking to, appointments still to come, and applications. The alumni
     * are their older conversations plus each alum they share only a live chat with, even an empty one
     * (SCRUM-224), the same alumni {@link #alumni} gives a status.
     */
    @Transactional(readOnly = true)
    public StudentWorkspaceSummary summary(long studentId) {
        long chatOnly = chatParticipants.alumniInChatWith(studentId).stream()
                .filter(alumId -> !conversations.existsByStudentIdAndAlumnusId(studentId, alumId))
                .count();
        return new StudentWorkspaceSummary(
                (int) (conversations.countByStudentId(studentId) + chatOnly),
                (int) appointmentRows.countByStudentIdAndStartsAtGreaterThanEqual(studentId, OffsetDateTime.now(clock)),
                (int) applications.countByStudentId(studentId));
    }

    /** The student's appointments, oldest first, each named by the advisor. */
    @Transactional(readOnly = true)
    public List<AccountAppointment> appointments(long studentId) {
        return appointments.forAccount(student(studentId));
    }

    /**
     * Every alum, most recent graduates first, with this student's conversation if there is one: the older
     * conversation, or else a live chat they share, shown by its newest message, or as an open chat with no
     * snippet when nobody has written yet (SCRUM-224).
     */
    @Transactional(readOnly = true)
    public List<AlumniContact> alumni(long studentId) {
        Map<Long, Conversation> threads = conversations.findByStudentIdOrderByUpdatedAtDesc(studentId).stream()
                .collect(Collectors.toMap(c -> c.getAlumnus().getId(), Function.identity(), (newer, older) -> newer));
        Set<Long> chatOnly = chatParticipants.alumniInChatWith(studentId).stream()
                .filter(alumId -> !threads.containsKey(alumId))
                .collect(Collectors.toSet());
        Map<Long, ChatMessageEntry> newest = newestChatMessages(studentId, chatOnly);
        return alumniProfiles.findAllByOrderByGradYearDescUserDisplayNameAsc().stream()
                .map(profile -> {
                    Conversation thread = threads.get(profile.getUserId());
                    if (thread != null) {
                        return contact(profile, thread.getStatus(), thread.getSnippet());
                    }
                    if (!chatOnly.contains(profile.getUserId())) {
                        return contact(profile, null, null);
                    }
                    ChatMessageEntry last = newest.get(profile.getUserId());
                    return last == null ? contact(profile, CHAT_OPEN, null)
                            : contact(profile, last.mine() ? "sent" : "reply", last.body());
                })
                .toList();
    }

    /**
     * The newest message the student shares with each of these alumni in chat, by the alum's users id; an
     * alum whose chats are all still empty is left out. The chat list comes newest first, so a pair's newest
     * message wins.
     */
    private Map<Long, ChatMessageEntry> newestChatMessages(long studentId, Set<Long> alumni) {
        if (alumni.isEmpty()) {
            return Map.of();
        }
        return chat.conversations(studentId).stream()
                .filter(summary -> alumni.contains(summary.other().userId()) && summary.lastMessage() != null)
                .collect(Collectors.toMap(summary -> summary.other().userId(), ChatSummary::lastMessage,
                        (newer, older) -> newer));
    }

    /** Opens a thread with an alum the student is not yet talking to; the message lands in their live chat too. */
    @Transactional
    public AlumniContact startConversation(long studentId, long alumId, String message) {
        String text = message == null ? "" : message.strip();
        if (text.isEmpty() || text.length() > 500) {
            throw new IllegalArgumentException("Write a message of 1 to 500 characters.");
        }
        User alum = users.findById(alumId)
                .filter(user -> ALUMNI.equals(user.getRole()))
                .orElseThrow(() -> new NoSuchElementException("Alum not found."));
        AlumniProfile profile = alumniProfiles.findById(alumId)
                .orElseThrow(() -> new NoSuchElementException("Alum not found."));
        if (conversations.existsByStudentIdAndAlumnusId(studentId, alumId)) {
            throw new ConflictException("You are already talking to " + alum.getDisplayName() + ".");
        }
        Conversation saved = conversations.save(new Conversation(student(studentId), alum, "sent", text,
                OffsetDateTime.now(clock).truncatedTo(ChronoUnit.MICROS), false));
        chat.deliverOpeningMessage(studentId, alumId, text, saved.getId(), saved.getUpdatedAt());
        return contact(profile, saved.getStatus(), saved.getSnippet());
    }

    private User student(long studentId) {
        return users.findById(studentId).orElseThrow(() -> new NoSuchElementException("Account not found."));
    }

    /** The alum as a row, with the conversation's status and snippet, or nulls when there is none. */
    private AlumniContact contact(AlumniProfile profile, String status, String snippet) {
        User alum = profile.getUser();
        CharacterEntry character = characters.find(alum.getId()).orElse(null);
        return new AlumniContact(alum.getId(), alum.getDisplayName(), Names.initials(alum.getDisplayName()),
                profile.getSchool(), profile.getGradYear(), profile.getJobTitle(), profile.getCity(), status,
                status == null ? null : AlumniService.statusLabel(status), snippet, character);
    }
}
