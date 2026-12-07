import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { CAREER_GOALS, DEFAULT_GRAD_TERM, MAJORS } from "../components/onboarding/data";
import { backToRealTimers, bodiesSent, json, mockApi, renderApp, STUDENT } from "../testing/renderApp";

const NEW_STUDENT = { ...STUDENT, onboarded: false };
const MORGAN = { name: "Morgan Lee", targetRole: "Investment Banking Analyst", transcript: [] };
const SAVED = { major: "Linguistics", expectedGraduation: "December 2029", careerGoal: "Museum curator", focus: "New Orleans only" };
const NEXT = "Next: upload your transcript";

afterEach(async () => {
  await backToRealTimers();
  jest.restoreAllMocks();
});

/** The onboarding profile form, opened with `routes` answering besides the student. */
async function openForm(routes = {}) {
  const fetchMock = mockApi({ "GET /students/morgan": json(MORGAN), ...routes });
  await renderApp({ session: NEW_STUDENT });
  await screen.findByRole("header", { name: "Load your student profile" });
  return fetchMock;
}

describe("saving the onboarding answers to the account (SCRUM-159)", () => {
  test("Next saves the major, graduation, goal and focus, and moves on to the upload", async () => {
    // Arrange
    const fetchMock = await openForm({
      "GET /me/onboarding": json(null, 204),
      "PUT /me/onboarding": (init) => json(JSON.parse(init.body)),
    });
    await fireEvent.changeText(screen.getByPlaceholderText("e.g. NYC only"), "  NYC only ");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: NEXT }));

    // Assert
    expect(await screen.findByRole("header", { name: "Upload your unofficial transcript" })).toBeOnTheScreen();
    await waitFor(() =>
      expect(bodiesSent(fetchMock, "PUT", "/me/onboarding")).toEqual([
        { major: MAJORS[0], expectedGraduation: DEFAULT_GRAD_TERM, careerGoal: CAREER_GOALS[0], focus: "NYC only" },
      ]),
    );
  });

  test("a major typed in that is not listed is saved as typed, and a blank focus as null", async () => {
    // Arrange
    const fetchMock = await openForm({
      "GET /me/onboarding": json(null, 204),
      "PUT /me/onboarding": (init) => json(JSON.parse(init.body)),
    });
    await fireEvent.press(screen.getByRole("button", { name: `Major / program: ${MAJORS[0]}` }));
    await fireEvent.changeText(screen.getByLabelText("Search Major / program"), "Marine Biology");
    await fireEvent.press(screen.getByRole("button", { name: 'Use "Marine Biology"' }));

    // Act
    await fireEvent.press(screen.getByRole("button", { name: NEXT }));

    // Assert
    await waitFor(() => expect(bodiesSent(fetchMock, "PUT", "/me/onboarding")).toHaveLength(1));
    expect(bodiesSent(fetchMock, "PUT", "/me/onboarding")[0]).toEqual({
      major: "Marine Biology",
      expectedGraduation: DEFAULT_GRAD_TERM,
      careerGoal: CAREER_GOALS[0],
      focus: null,
    });
  });

  test("a student coming back finds the form filled with what they saved", async () => {
    // Arrange, Act
    await openForm({ "GET /me/onboarding": json(SAVED) });

    // Assert
    expect(await screen.findByRole("button", { name: "Major / program: Linguistics" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Expected graduation: December 2029" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Where do you want to end up?: Museum curator" })).toBeOnTheScreen();
    expect(screen.getByPlaceholderText("e.g. NYC only")).toHaveDisplayValue("New Orleans only");
  });

  test("a save that does not get through is tried once more, and the upload opens with no error shown", async () => {
    // Arrange
    const fetchMock = await openForm({
      "GET /me/onboarding": json(null, 204),
      "PUT /me/onboarding": json({ message: "Down for a moment." }, 503),
    });

    // Act
    await fireEvent.press(screen.getByRole("button", { name: NEXT }));

    // Assert
    expect(await screen.findByRole("header", { name: "Upload your unofficial transcript" })).toBeOnTheScreen();
    await waitFor(() => expect(bodiesSent(fetchMock, "PUT", "/me/onboarding")).toHaveLength(2));
    expect(screen.queryByText("Down for a moment.")).toBeNull();
  });

  test("a save the server refuses is not sent again", async () => {
    // Arrange
    const fetchMock = await openForm({
      "GET /me/onboarding": json(null, 204),
      "PUT /me/onboarding": json({ message: "Major is required." }, 400),
    });

    // Act
    await fireEvent.press(screen.getByRole("button", { name: NEXT }));

    // Assert
    expect(await screen.findByRole("header", { name: "Upload your unofficial transcript" })).toBeOnTheScreen();
    await waitFor(() => expect(bodiesSent(fetchMock, "PUT", "/me/onboarding")).toHaveLength(1));
    expect(screen.queryByText("Major is required.")).toBeNull();
  });
});
