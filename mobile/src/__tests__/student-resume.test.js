import { fireEvent, screen } from "@testing-library/react-native";
import { STUDENT, json, mockApi, renderApp } from "../testing/renderApp";

const HEADLINE = "Finance + CS at Tulane, targeting investment banking";
const BLANK = { headline: "", summary: "", experience: "", skills: "", updatedAt: null };

describe("student resume page", () => {
  test("shows the saved resume in editable fields", async () => {
    // Arrange
    mockApi({ "GET /me/resume": json({ ...BLANK, headline: "Junior at Tulane", skills: "Excel", updatedAt: "2026-10-03T15:30:00Z" }) });

    // Act
    await renderApp({ session: STUDENT, url: "/student-records/resume" });

    // Assert
    expect(await screen.findByDisplayValue("Junior at Tulane")).toBeOnTheScreen();
    expect(screen.getByDisplayValue("Excel")).toBeOnTheScreen();
    expect(screen.getByText(/^Last updated /)).toBeOnTheScreen();
  });

  test("editing the headline and saving puts the resume and shows Saved", async () => {
    // Arrange
    const fetch = mockApi({
      "GET /me/resume": json(BLANK),
      "PUT /me/resume": json({ ...BLANK, headline: "New headline", updatedAt: "2026-12-06T12:00:00Z" }),
    });
    await renderApp({ session: STUDENT, url: "/student-records/resume" });
    expect(await screen.findByText("Not saved yet")).toBeOnTheScreen();

    // Act
    await fireEvent.changeText(screen.getByPlaceholderText(HEADLINE), "  New headline ");
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));

    // Assert
    expect(await screen.findByText("Saved")).toBeOnTheScreen();
    expect(screen.getByText(/^Last updated /)).toBeOnTheScreen();
    expect(fetch).toHaveBeenCalledWith(
      "http://api.test/me/resume",
      expect.objectContaining({ method: "PUT", body: JSON.stringify({ headline: "New headline", summary: "", experience: "", skills: "" }) }),
    );
  });

  test("a blank headline is refused before saving", async () => {
    // Arrange
    mockApi({ "GET /me/resume": json(BLANK) });
    await renderApp({ session: STUDENT, url: "/student-records/resume" });
    await screen.findByText("Not saved yet");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));

    // Assert
    expect(await screen.findByText("Enter a headline.")).toBeOnTheScreen();
  });
});
