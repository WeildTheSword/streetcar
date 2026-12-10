import { fireEvent, screen } from "@testing-library/react-native";
import { ALUMNI, json, mockApi, renderApp } from "../testing/renderApp";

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
describe("an alum's account, in the Me tab", () => {
  test("an alum's conversations link only to students who have a resume", async () => {
    // Arrange
    const account = {
      name: "Sarah Kim",
      role: "ALUMNI",
      email: "sarah@alumni.tulane.edu",
      alumni: { school: "Freeman", gradYear: 2016, currentRole: "VP", city: "New York, NY" },
      submissionCount: 0,
      appointments: [],
      conversations: [
        { id: 1, withId: 3, withName: "Alex Park", statusLabel: "Replied", snippet: "Hello.", hasResume: true },
        { id: 2, withId: 4, withName: "Chris Boudreaux", statusLabel: "Replied", snippet: "Hi.", hasResume: false },
      ],
    };
    mockApi({ "GET /account": json(account), "GET /me/character": json(null, 204), "GET /resumes/3": json(READ) });
    await renderApp({ session: ALUMNI, url: "/alumni/me" });

    // Act
    const links = await screen.findAllByRole("button", { name: "View resume" });
    fireEvent.press(links[0]);

    // Assert
    expect(links).toHaveLength(1);
    expect(await screen.findByText("Freeman Finance")).toBeOnTheScreen();
  });
});
