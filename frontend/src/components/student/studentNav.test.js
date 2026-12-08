import { describe, expect, test } from "vitest";
import { studentSections, studentShellUser } from "./studentNav";
import {
  BookOpen,
  Briefcase,
  GraduationCap,
  Home,
  MessageSquare,
  ScrollText,
  UserCheck,
} from "@/components/icons/navIcons";

const items = (sections) => sections.flatMap((section) => section.items);

const MESSAGES = {
  filter: "alumni",
  alumniCount: 4,
  alumniUnread: 1,
  advisorsCount: 1,
  advisorsUnread: 0,
  unread: 1,
};

describe("studentSections", () => {
  test("five places in order, with their icons, in one group with no label", () => {
    // Arrange
    const active = "path";

    // Act
    const sections = studentSections(active);

    // Assert
    expect(sections).toHaveLength(1);
    expect(sections[0].label).toBeUndefined();
    const all = items(sections);
    expect(all.map((item) => [item.key, item.label, item.to, item.icon])).toEqual([
      ["path", "My Path", "/student", Home],
      ["courses", "Courses", "/student/courses", BookOpen],
      ["messages", "Messages", "/messages", MessageSquare],
      ["resume", "Resume", "/student/resume", ScrollText],
      ["applications", "Applications", "/student/applications", Briefcase],
    ]);
    expect(all.filter((item) => item.active).map((item) => item.label)).toEqual(["My Path"]);
  });

  test.each([
    ["schedule", "Courses"],
    ["alumni", "Messages"],
    ["appointments", "My Path"],
    ["fingerprint", "My Path"],
    ["resume", "Resume"],
  ])("the old key %s marks %s", (active, label) => {
    // Arrange / Act
    const all = items(studentSections(active));

    // Assert
    expect(all.filter((item) => item.active).map((item) => item.label)).toEqual([label]);
  });

  test("Messages carries Alumni and Advisors, with their counts, unread and the filter marked", () => {
    // Arrange
    const messages = MESSAGES;

    // Act
    const item = items(studentSections("messages", undefined, messages)).find((i) => i.key === "messages");

    // Assert
    expect(item.active).toBe(true);
    expect(item.count).toBe(1);
    expect(item.urgent).toBe(true);
    expect(item.children.map((c) => [c.key, c.label, c.to, c.icon, c.count, c.unread, c.active])).toEqual([
      ["alumni", "Alumni", "/messages/alumni", GraduationCap, 4, 1, true],
      ["advisors", "Advisors", "/messages/advisors", UserCheck, 1, 0, false],
    ]);
  });

  test("the Messages badge is the unread total, 99+ above 99, and absent at 0", () => {
    // Arrange
    const of = (unread) =>
      items(studentSections("path", undefined, { ...MESSAGES, unread })).find((i) => i.key === "messages").count;

    // Act / Assert
    expect(of(0)).toBeUndefined();
    expect(of(7)).toBe(7);
    expect(of(99)).toBe(99);
    expect(of(100)).toBe("99+");
  });

  test("the old alumni page marks the Alumni sub-item", () => {
    // Arrange / Act
    const item = items(studentSections("alumni")).find((i) => i.key === "messages");

    // Assert
    expect(item.children.filter((c) => c.active).map((c) => c.label)).toEqual(["Alumni"]);
  });

  test("the applications count is left off until the summary has loaded", () => {
    // Arrange
    const counts = { alumni: 3, appointments: 0, applications: 6 };

    // Act
    const before = items(studentSections("path"));
    const after = items(studentSections("path", counts));

    // Assert
    expect(before.every((item) => item.count === undefined)).toBe(true);
    expect(after.find((item) => item.label === "Applications").count).toBe(6);
    expect(after.find((item) => item.label === "Courses").count).toBeUndefined();
  });
});

describe("studentShellUser", () => {
  test("uses the session's email when it has one", () => {
    // Arrange
    const session = { displayName: "Alex Rivera", subtitle: "CS · Senior", initials: "AR", email: "alex@tulane.edu" };

    // Act
    const user = studentShellUser(session);

    // Assert
    expect(user).toEqual({ name: "Alex Rivera", subtitle: "CS · Senior", initials: "AR", email: "alex@tulane.edu" });
  });

  test("never shows a demo account's email in place of a missing one", () => {
    // Arrange
    const session = { displayName: "Alex Rivera", subtitle: "CS · Senior", initials: "AR" };

    // Act
    const user = studentShellUser(session);

    // Assert
    expect(user.email).toBeUndefined();
  });
});
