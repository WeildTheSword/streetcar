package com.streetcar.backend.service;

import com.streetcar.backend.model.CharacterEntry;
import com.streetcar.backend.model.User;
import com.streetcar.backend.model.UserCharacter;
import com.streetcar.backend.repository.UserCharacterRepository;
import com.streetcar.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.NoSuchElementException;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class CharacterServiceTest {
    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-06T15:00:00Z"), ZoneId.of("America/Chicago"));
    private static final OffsetDateTime NOW = OffsetDateTime.now(CLOCK);

    private UserCharacterRepository characters;
    private UserRepository users;
    private CharacterService service;
    private User morgan;

    @BeforeEach
    void setUp() {
        characters = mock(UserCharacterRepository.class);
        users = mock(UserRepository.class);
        service = new CharacterService(characters, users, CLOCK);
        morgan = new User("morgan@tulane.edu", "not-a-real-hash", "STUDENT", "Morgan A. Thibodaux");
        ReflectionTestUtils.setField(morgan, "id", 5L);
        when(users.findById(5L)).thenReturn(Optional.of(morgan));
    }

    @Test
    void findIsEmptyBeforeTheUserMakesOne() {
        // Arrange
        when(characters.findById(5L)).thenReturn(Optional.empty());

        // Act and Assert
        assertTrue(service.find(5).isEmpty());
    }

    @Test
    void findReturnsTheSavedCharacter() {
        // Arrange
        when(characters.findById(5L))
            .thenReturn(Optional.of(new UserCharacter(morgan, 45, "#e3b394", "#bfddf3", NOW)));

        // Act
        Optional<CharacterEntry> found = service.find(5);

        // Assert
        assertEquals(Optional.of(new CharacterEntry(45, "#e3b394", "#bfddf3")), found);
    }

    @Test
    void saveInsertsANewRowWithLowerCaseColours() {
        // Arrange
        when(characters.replace(eq(5L), anyInt(), any(), any(), any())).thenReturn(0);
        ArgumentCaptor<UserCharacter> saved = ArgumentCaptor.forClass(UserCharacter.class);

        // Act
        CharacterEntry result = service.save(5, new CharacterEntry(45, "#E3B394", null));

        // Assert
        assertEquals(new CharacterEntry(45, "#e3b394", null), result);
        verify(characters).save(saved.capture());
        assertEquals(45, saved.getValue().getPeepId());
        assertEquals("#e3b394", saved.getValue().getSkin());
        assertNull(saved.getValue().getClothes());
        assertEquals(NOW.toInstant(), saved.getValue().getUpdatedAt().toInstant());
    }

    @Test
    void saveReplacesAnExistingRowInsteadOfInsertingAnother() {
        // Arrange
        when(characters.replace(eq(5L), eq(2), eq("#e3b394"), eq("#bfddf3"), any())).thenReturn(1);

        // Act
        CharacterEntry result = service.save(5, new CharacterEntry(2, "#e3b394", "#bfddf3"));

        // Assert
        assertEquals(2, result.peepId());
        verify(characters, never()).save(any());
    }

    @Test
    void saveRefusesAMissingRequestOrPeepId() {
        // Act and Assert
        assertThrows(IllegalArgumentException.class, () -> service.save(5, null));
        assertThrows(IllegalArgumentException.class, () -> service.save(5, new CharacterEntry(null, null, null)));
        verify(characters, never()).save(any());
    }

    @Test
    void saveRefusesADrawingThatIsNotInTheCrowd() {
        // Act
        IllegalArgumentException error = assertThrows(IllegalArgumentException.class,
            () -> service.save(5, new CharacterEntry(3, null, null)));

        // Assert
        assertEquals("That character is not one of the street crowd.", error.getMessage());
        verify(characters, never()).replace(any(), anyInt(), anyString(), anyString(), any());
    }

    @Test
    void saveRefusesABadSkinOrClothesColour() {
        // Act
        IllegalArgumentException skin = assertThrows(IllegalArgumentException.class,
            () -> service.save(5, new CharacterEntry(45, "red", null)));
        IllegalArgumentException clothes = assertThrows(IllegalArgumentException.class,
            () -> service.save(5, new CharacterEntry(45, null, "#12345")));

        // Assert
        assertEquals("Skin must be a colour like #e3b394.", skin.getMessage());
        assertEquals("Clothes must be a colour like #e3b394.", clothes.getMessage());
    }

    @Test
    void saveRefusesAnUnknownAccount() {
        // Act and Assert
        assertThrows(NoSuchElementException.class, () -> service.save(99, new CharacterEntry(45, null, null)));
    }
}
