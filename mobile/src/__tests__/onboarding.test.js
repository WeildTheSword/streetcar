import { act, fireEvent, screen } from "@testing-library/react-native";
import { ROW_MS, STAGE_MS } from "../components/onboarding/useTranscriptReveal";
import { backToRealTimers, json, mockApi, renderApp, savedSession, STUDENT } from "../testing/renderApp";

const NEW_STUDENT = { ...STUDENT, onboarded: false };
const MORGAN = {
  name: "Morgan Lee",
  targetRole: "Investment Banking Analyst",
  transcript: [
    { term: "Fall 2024", code: "FINE 3010", title: "Corporate Finance", credits: 3, grade: "A" },
    { term: "Spring 2025", code: "CMPS 2200", title: "Data Structures", credits: 4, grade: "A-" },
  ],
};

afterEach(async () => {
  await backToRealTimers();
  jest.restoreAllMocks();
});

/* each step of the reveal schedules the next after React renders, so time passes in steps */
async function advance(ms) {
  for (let spent = 0; spent < ms; spent += 50) await act(async () => jest.advanceTimersByTime(50));
  await act(async () => jest.advanceTimersByTime(0));
}

describe("a new student's onboarding", () => {
  test("a student who has not onboarded lands on the profile form", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(MORGAN) });

    // Act
    await renderApp({ session: NEW_STUDENT });

    // Assert
    expect(await screen.findByRole("header", { name: "Load your student profile" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Pull my transcript" })).toBeOnTheScreen();
  });

  test("What is FERPA? opens the plain-language explanation and Close dismisses it", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(MORGAN) });
    await renderApp({ session: NEW_STUDENT });
    await screen.findByRole("header", { name: "Load your student profile" });
    expect(screen.queryByText("FERPA, briefly")).toBeNull();

    // Act
    await fireEvent.press(screen.getByRole("link", { name: "What is FERPA?" }));

    // Assert
    expect(await screen.findByText("FERPA, briefly")).toBeOnTheScreen();
    expect(screen.getByText("The school-official exception")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByText("FERPA, briefly")).toBeNull();
  });

  test("an onboarded student goes straight to their side", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(MORGAN) });

    // Act
    await renderApp({ session: STUDENT });

    // Assert
    expect(await screen.findByRole("header", { name: "Investment Banking Analyst" })).toBeOnTheScreen();
  });

  test("the transcript streams in, then the scan, and continuing makes the fingerprint and opens /student", async () => {
    // Arrange
    const posted = [];
    mockApi({
      "GET /students/morgan": json(MORGAN),
      "POST /students/morgan/fingerprint": () => {
        posted.push(true);
        return json(null, 204);
      },
    });
    await renderApp({ session: NEW_STUDENT });
    await fireEvent.press(await screen.findByRole("button", { name: "Pull my transcript" }));

    // Act
    await advance(0);
    await advance(ROW_MS * 5);
    expect(screen.getByText("FINE 3010")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Build my fingerprint" }));
    await advance(STAGE_MS * 5);
    await fireEvent.press(screen.getByRole("button", { name: "Continue to my path" }));
    await advance(0);

    // Assert
    expect(posted).toHaveLength(1);
    expect(await screen.findByRole("header", { name: "Investment Banking Analyst" })).toBeOnTheScreen();
    expect((await savedSession()).onboarded).toBe(true);
  });
});
