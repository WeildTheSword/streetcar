import { fireEvent, screen } from "@testing-library/react-native";
import { ALUMNI, json, mockApi, renderApp } from "../testing/renderApp";

jest.unmock("../lib/chatApi");
jest.mock("../lib/chatStream", () => ({ openStream: () => () => {} }));

const READ = {
  header: { name: "Alex Park", contactLine: "alex@tulane.edu" },
  sections: [
    {
      title: "Experience",
      entries: [
        {
          mark: "FF",
          heading: "Freeman Finance",
          role: "Analyst Intern",
          place: "New Orleans, LA",
          dates: "Jun 2026 - Aug 2026",
          bullets: [{ lead: "Built a model", rest: " that cut review time." }],
        },
      ],
    },
  ],
  fileName: "resume.pdf",
  updatedAt: "2026-12-07T15:00:00Z",
};
const michael = { userId: 5, name: "Alex Park", role: "STUDENT", subtitle: "Finance, Junior", character: null };
const thread = (resume) => ({
  "GET /chat/conversations": json([{ id: 1, other: michael, lastMessage: null, unreadCount: 0, updatedAt: "2026-12-07T15:07:00" }]),
  "GET /chat/conversations/1/messages": json([]),
  "POST /chat/conversations/1/read": json(null, 204),
  "GET /resumes/5": resume,
  "GET /me/character": json(null, 204),
});

describe("an alum reading a student's resume", () => {
  test("View resume in a thread with a student opens their resume", async () => {
    // Arrange
    mockApi(thread(json(READ)));
    await renderApp({ session: ALUMNI, url: "/messages/1" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "View resume" }));

    // Assert
    expect(screen).toHavePathname("/resumes/5");
    expect(await screen.findByText("Freeman Finance")).toBeOnTheScreen();
  });

  test("with no resume on file the viewer says so", async () => {
    // Arrange
    mockApi(thread(json(null, 204)));
    await renderApp({ session: ALUMNI, url: "/messages/1" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "View resume" }));

    // Assert
    expect(await screen.findByText("No resume on file")).toBeOnTheScreen();
  });
});
