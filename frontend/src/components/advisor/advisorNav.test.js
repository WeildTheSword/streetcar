import { describe, expect, test } from "vitest";
import { advisorSections, advisorShellUser } from "./advisorNav";
import { Backpack, GraduationCap, MessageSquare, Sun, Users } from "@/components/icons/navIcons";

const items = (sections) => sections.flatMap((section) => section.items);

describe("advisorSections", () => {
  test("three places in order, with their icons, in one group with no label", () => {
    // Arrange
    const active = "today";

    // Act
    const sections = advisorSections(active);

    // Assert
    expect(sections).toHaveLength(1);
    expect(sections[0].label).toBeUndefined();
    const all = items(sections);
    expect(all.map((item) => [item.key, item.label, item.to, item.icon])).toEqual([
      ["today", "Today", "/advisor", Sun],
      ["students", "Students", "/advisor/students", Users],
      ["messages", "Messages", "/messages", MessageSquare],
    ]);
    expect(all.filter((item) => item.active).map((item) => item.label)).toEqual(["Today"]);
  });

  test.each([
    ["portal", "Today"],
    ["appointments", "Today"],
    ["logs", "Today"],
    ["performance", "Today"],
    ["account", "Today"],
    ["trends", "Students"],
    ["outcomes", "Students"],
    ["reports", "Students"],
    ["students", "Students"],
    ["alumni", "Messages"],
  ])("the old key %s marks %s", (active, label) => {
    // Arrange / Act
    const all = items(advisorSections(active));

    // Assert
    expect(all.filter((item) => item.active).map((item) => item.label)).toEqual([label]);
  });

  test("Messages carries Students and Alumni, with their counts, unread and the filter marked", () => {
    // Arrange
    const messages = { filter: "students", studentsCount: 3, studentsUnread: 1, alumniCount: 2, alumniUnread: 1, unread: 2 };

    // Act
    const item = items(advisorSections("messages", messages)).find((i) => i.key === "messages");

    // Assert
    expect(item.active).toBe(true);
    expect(item.count).toBe(2);
    expect(item.children.map((c) => [c.key, c.label, c.to, c.icon, c.count, c.unread, c.active])).toEqual([
      ["students", "Students", "/messages/students", Backpack, 3, 1, true],
      ["alumni", "Alumni", "/messages/alumni", GraduationCap, 2, 1, false],
    ]);
  });

  test("the Messages badge reads 99+ above 99", () => {
    // Arrange / Act
    const item = items(advisorSections("today", { filter: null, unread: 140 })).find((i) => i.key === "messages");

    // Assert
    expect(item.count).toBe("99+");
  });
});

describe("advisorShellUser", () => {
  test("uses the session's email, and never a demo account's in place of a missing one", () => {
    // Arrange
    const withEmail = { displayName: "Dana Reyes", subtitle: "Freeman · Consultant", initials: "DR", email: "dana@tulane.edu" };
    const without = { displayName: "Dana Reyes", subtitle: "Freeman · Consultant", initials: "DR" };

    // Act
    const shown = advisorShellUser(withEmail);
    const missing = advisorShellUser(without);

    // Assert
    expect(shown.email).toBe("dana@tulane.edu");
    expect(missing.email).toBeUndefined();
  });

  test("carries only the advisor's own details, with no team logo badge", () => {
    // Arrange
    const session = { displayName: "Bill Hudlow", subtitle: "Advisor · Freeman", initials: "BH", email: "bill@tulane.edu" };

    // Act
    const user = advisorShellUser(session);

    // Assert
    expect(user).toEqual({
      name: "Bill Hudlow",
      subtitle: "Advisor · Freeman",
      initials: "BH",
      email: "bill@tulane.edu",
    });
  });
});
