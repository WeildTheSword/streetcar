package com.streetcar.backend.repository;

import com.streetcar.backend.model.UserCharacter;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.OffsetDateTime;

public interface UserCharacterRepository extends JpaRepository<UserCharacter, Long> {

    /**
     * Overwrites the user's character in place and returns how many rows changed,
     * 0 when they have none yet. UserCharacter has no setters, so this is how a
     * second save replaces the first.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update UserCharacter c set c.peepId = :peepId, c.skin = :skin, c.clothes = :clothes, "
            + "c.updatedAt = :updatedAt where c.userId = :userId")
    int replace(@Param("userId") Long userId, @Param("peepId") int peepId, @Param("skin") String skin,
                @Param("clothes") String clothes, @Param("updatedAt") OffsetDateTime updatedAt);
}
