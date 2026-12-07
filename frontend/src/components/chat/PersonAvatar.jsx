import { CharacterAvatar } from "@/components/character/CharacterFigure";
import { initialsOf } from "@/lib/format";

/** A chat person's round picture: their character when they have one, otherwise their initials. */
export function PersonAvatar({ person, size = 40 }) {
  return <CharacterAvatar character={person.character} initials={initialsOf(person.name)} size={size} />;
}
