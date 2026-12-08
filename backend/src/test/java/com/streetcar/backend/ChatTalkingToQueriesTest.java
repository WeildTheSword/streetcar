package com.streetcar.backend;

import com.streetcar.backend.model.ChatConversation;
import com.streetcar.backend.model.ChatMessage;
import com.streetcar.backend.model.ChatParticipant;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.ChatConversationRepository;
import com.streetcar.backend.repository.ChatMessageRepository;
import com.streetcar.backend.repository.ChatParticipantRepository;
import com.streetcar.backend.repository.ConversationRepository;
import com.streetcar.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.time.OffsetDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * Who is talking to whom in live chat (SCRUM-224), read straight from the chat tables: any conversation an
 * alum and a student share counts, whoever opened it and even before anyone writes. Both sides are users ids.
 */
@SpringBootTest
class ChatTalkingToQueriesTest {
    private static final OffsetDateTime AT = OffsetDateTime.parse("2026-12-07T10:00:00Z");

    @Autowired
    private UserRepository users;
    @Autowired
    private ConversationRepository conversations;
    @Autowired
    private ChatConversationRepository chats;
    @Autowired
    private ChatParticipantRepository participants;
    @Autowired
    private ChatMessageRepository messages;

    private User alex;
    private User chris;
    private User jordan;
    private User sarah;
    private User dana;
    private User bill;

    @BeforeEach
    void seed() {
        conversations.deleteAll();
        chats.deleteAll();
        users.deleteAll();
        alex = users.save(new User("alex@tulane.edu", null, "STUDENT", "Alex Rivera"));
        chris = users.save(new User("chris@tulane.edu", null, "STUDENT", "Chris Boudreaux"));
        jordan = users.save(new User("jordan@tulane.edu", null, "STUDENT", "Jordan Lee"));
        sarah = users.save(new User("sarah@alumni.tulane.edu", null, "ALUMNI", "Sarah Kim"));
        dana = users.save(new User("dana@alumni.tulane.edu", null, "ALUMNI", "Dana Lee"));
        bill = users.save(new User("bill@tulane.edu", null, "ADVISOR", "Bill Hudlow"));
    }

    /** A conversation between the two under this pair key, with a message from each sender in turn. */
    private long chatKeyed(User one, User other, String pairKey, User... senders) {
        long id = chats.save(new ChatConversation(AT, null, pairKey)).getId();
        participants.save(new ChatParticipant(id, one.getId()));
        participants.save(new ChatParticipant(id, other.getId()));
        for (User sender : senders) {
            messages.save(new ChatMessage(id, sender.getId(), "Hello", AT));
        }
        return id;
    }

    private long chat(User one, User other, User... senders) {
        return chatKeyed(one, other, ChatConversation.pairKey(one.getId(), other.getId()), senders);
    }

    @Test
    void anAlumsStudentsAreEveryStudentTheyShareAChatWithEachOnce() {
        // Arrange
        chat(alex, sarah, alex, sarah);
        chatKeyed(alex, sarah, null, alex);     // a second conversation of the same pair
        chat(chris, sarah, sarah);              // only the alum wrote
        chat(jordan, sarah);                    // opened, nothing written
        chatKeyed(jordan, sarah, null);         // and a second empty one of the same pair
        chat(bill, sarah, bill);                // an advisor is not a student
        chat(dana, sarah, dana);                // nor is another alum

        // Act
        List<Long> students = participants.studentsInChatWith(sarah.getId());

        // Assert
        assertEquals(List.of(alex.getId(), chris.getId(), jordan.getId()), students);
    }

    @Test
    void anAlumWithNoChatsHasNoStudents() {
        // Arrange
        chat(alex, dana, alex);

        // Act
        List<Long> students = participants.studentsInChatWith(sarah.getId());

        // Assert
        assertEquals(List.of(), students);
    }

    @Test
    void aStudentsAlumniAreEveryAlumTheyShareAChatWithEachOnce() {
        // Arrange
        chat(alex, sarah, sarah, alex);
        chatKeyed(alex, sarah, null, alex);     // a second conversation of the same pair
        chat(alex, dana);                       // opened, nothing written
        chat(alex, bill, alex);                 // an advisor is not an alum
        chat(jordan, sarah, jordan);            // another student's conversation

        // Act
        List<Long> alumni = participants.alumniInChatWith(alex.getId());

        // Assert
        assertEquals(List.of(sarah.getId(), dana.getId()), alumni);
    }

    @Test
    void aStudentWithNoChatsHasNoAlumni() {
        // Arrange
        chat(chris, dana, dana);

        // Act
        List<Long> alumni = participants.alumniInChatWith(alex.getId());

        // Assert
        assertEquals(List.of(), alumni);
    }
}
