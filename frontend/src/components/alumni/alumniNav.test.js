import { describe, expect, test } from "vitest";
import { alumniSections } from "./alumniNav";
import { MessageSquare, UserRound } from "@/components/icons/navIcons";

const items = (sections) => sections.flatMap((section) => section.items);

describe("alumniSections", () => {
  test("Messages, then Me at /account, in one group with no label", () => {
    // Arrange
    const active = "messages";

    // Act
    const sections = alumniSections(active);

    // Assert
    expect(sections).toHaveLength(1);
    expect(sections[0].label).toBeUndefined();
    expect(items(sections).map((item) => [item.key, item.label, item.to, item.icon])).toEqual([
      ["messages", "Messages", "/messages", MessageSquare],
      ["me", "Me", "/account", UserRound],
    ]);
  });

  test.each([
    ["messages", "Messages"],
    ["me", "Me"],
  ])("%s marks %s and nothing else", (active, label) => {
    // Arrange / Act
    const all = items(alumniSections(active));

    // Assert
    expect(all.filter((item) => item.active).map((item) => item.label)).toEqual([label]);
  });

  test("an alum's Messages has no sub-items", () => {
    // Arrange / Act
    const messages = items(alumniSections("messages")).find((item) => item.key === "messages");

    // Assert
    expect(messages.children).toBeUndefined();
  });
});
