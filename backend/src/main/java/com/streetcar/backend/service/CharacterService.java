package com.streetcar.backend.service;

import com.streetcar.backend.model.CharacterEntry;
import com.streetcar.backend.model.User;
import com.streetcar.backend.model.UserCharacter;
import com.streetcar.backend.repository.UserCharacterRepository;
import com.streetcar.backend.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.NoSuchElementException;
import java.util.Optional;
import java.util.regex.Pattern;

/** The person a user made when they created their account, read and saved by that user in any role. */
@Service
public class CharacterService {
    /** The drawings a user can pick. Keep in step with mobile/src/components/crowd/tints.js. */
    static final List<Integer> PEEP_IDS = List.of(1, 2, 4, 13, 20, 22, 23, 26, 35, 37, 42, 44, 45, 48, 54, 68,
        69, 71, 78, 81, 91, 94, 98, 102, 105);

    private static final Pattern COLOUR = Pattern.compile("^#[0-9a-fA-F]{6}$");

    private final UserCharacterRepository characters;
    private final UserRepository users;
    private final Clock clock;

    public CharacterService(UserCharacterRepository characters, UserRepository users, Clock clock) {
        this.characters = characters;
        this.users = users;
        this.clock = clock;
    }

    /** The saved character, if the user has made one. */
    @Transactional(readOnly = true)
    public Optional<CharacterEntry> find(long userId) {
        return characters.findById(userId)
            .map(saved -> new CharacterEntry(saved.getPeepId(), saved.getSkin(), saved.getClothes()));
    }

    /** Creates or replaces the user's character. */
    @Transactional
    public CharacterEntry save(long userId, CharacterEntry request) {
        if (request == null || request.peepId() == null) {
            throw new IllegalArgumentException("A character is required.");
        }
        int peepId = request.peepId();
        if (!PEEP_IDS.contains(peepId)) {
            throw new IllegalArgumentException("That character is not one of the street crowd.");
        }
        String skin = colour(request.skin(), "Skin");
        String clothes = colour(request.clothes(), "Clothes");
        User user = users.findById(userId).orElseThrow(() -> new NoSuchElementException("Account not found."));
        OffsetDateTime now = OffsetDateTime.now(clock).truncatedTo(ChronoUnit.MICROS);
        if (characters.replace(userId, peepId, skin, clothes, now) == 0) {
            characters.save(new UserCharacter(user, peepId, skin, clothes, now));
        }
        return new CharacterEntry(peepId, skin, clothes);
    }

    private static String colour(String value, String field) {
        if (value == null) {
            return null;
        }
        if (!COLOUR.matcher(value).matches()) {
            throw new IllegalArgumentException(field + " must be a colour like #e3b394.");
        }
        return value.toLowerCase(Locale.ROOT);
    }
}
