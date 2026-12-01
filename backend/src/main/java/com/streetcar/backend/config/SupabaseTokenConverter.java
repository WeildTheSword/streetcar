package com.streetcar.backend.config;

import com.streetcar.backend.service.SupabaseUserService;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Turns a token that has already passed the JWKS check into our own signed-in
 * user, whichever way they signed in, with ROLE_ plus the role on their users row.
 */
@Component
public class SupabaseTokenConverter implements Converter<Jwt, AbstractAuthenticationToken> {
    private final SupabaseUserService accounts;

    public SupabaseTokenConverter(SupabaseUserService accounts) {
        this.accounts = accounts;
    }

    @Override
    public AbstractAuthenticationToken convert(Jwt token) {
        return accounts.userFor(token.getSubject(), token.getClaims())
                .map(user -> new UsernamePasswordAuthenticationToken(
                        user, null, List.of(new SimpleGrantedAuthority("ROLE_" + user.role()))))
                .orElseThrow(() -> new InvalidBearerTokenException("The token does not stand for an account."));
    }
}
