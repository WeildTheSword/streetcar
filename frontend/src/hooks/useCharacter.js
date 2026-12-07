import { useContext, useEffect, useState } from "react";
import { AuthContext } from "@/auth/authContext";
import { fetchCharacter } from "@/services/characterService";

// One read per session token, shared by every component that shows the figure.
const reads = new Map();

const toCharacter = (c) =>
  c && typeof c.peepId === "number"
    ? { peepId: c.peepId, skin: c.skin ?? null, clothes: c.clothes ?? null }
    : null;

function read(token) {
  if (!reads.has(token)) {
    reads.set(
      token,
      fetchCharacter()
        .then(toCharacter)
        .catch(() => {
          // Offline or refused: show the initials for now, and ask again next time.
          reads.delete(token);
          return null;
        }),
    );
  }
  return reads.get(token);
}

/** Remembers a character just saved, so everything that shows it shows the new one. */
export function rememberCharacter(token, character) {
  if (token) reads.set(token, Promise.resolve(toCharacter(character)));
}

/**
 * The signed-in user's character from GET /me/character, or null while it
 * loads, when they have none, and for the offline demo sessions (whose
 * tokens start with "demo-" and which no API knows).
 */
export function useCharacter() {
  const session = useContext(AuthContext)?.session;
  const token = session?.token ?? null;
  const live = Boolean(token) && !token.startsWith("demo-");
  const [loaded, setLoaded] = useState({ token: null, character: null });

  useEffect(() => {
    if (!live) return undefined;
    let cancelled = false;
    read(token).then((character) => {
      if (!cancelled) setLoaded({ token, character });
    });
    return () => {
      cancelled = true;
    };
  }, [token, live]);

  return live && loaded.token === token ? loaded.character : null;
}
