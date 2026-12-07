package com.streetcar.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapsId;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;

import java.time.OffsetDateTime;

/**
 * A user's character: one-to-one with their users row, sharing its id. Getters
 * only; saving again replaces the row through UserCharacterRepository.replace.
 * The API returns {@link CharacterEntry}.
 */
@Entity
@Table(name = "user_characters")
public class UserCharacter {
    @Id
    @Column(name = "user_id")
    private Long userId;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @MapsId
    @JoinColumn(name = "user_id")
    private User user;

    @Column(name = "peep_id", nullable = false)
    private int peepId;

    @Column(name = "skin", length = 7)
    private String skin;

    @Column(name = "clothes", length = 7)
    private String clothes;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    /** For Hibernate only. */
    protected UserCharacter() {}

    public UserCharacter(User user, int peepId, String skin, String clothes, OffsetDateTime updatedAt) {
        this.user = user;
        this.peepId = peepId;
        this.skin = skin;
        this.clothes = clothes;
        this.updatedAt = updatedAt;
    }

    public Long getUserId() { return userId; }
    public User getUser() { return user; }
    public int getPeepId() { return peepId; }
    public String getSkin() { return skin; }
    public String getClothes() { return clothes; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
}
