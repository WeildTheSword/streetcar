import { fireEvent, screen } from "@testing-library/react-native";
import { filterOptions } from "../components/onboarding/Combobox";
import { CAREER_GOALS, DEFAULT_GRAD_TERM, GRAD_TERMS, MAJORS, gradTerms } from "../components/onboarding/data";
import { backToRealTimers, json, mockApi, renderApp, STUDENT } from "../testing/renderApp";

const NEW_STUDENT = { ...STUDENT, onboarded: false };
const MORGAN = { name: "Morgan Lee", targetRole: "Investment Banking Analyst", transcript: [] };

afterEach(async () => {
  await backToRealTimers();
  jest.restoreAllMocks();
});

/** The onboarding profile form, opened for a student who has not onboarded. */
async function openForm() {
  mockApi({ "GET /students/morgan": json(MORGAN) });
  await renderApp({ session: NEW_STUDENT });
  await screen.findByRole("header", { name: "Load your student profile" });
}

describe("the onboarding dropdowns (SCRUM-152)", () => {
  test("each field opens on the value the form had before", async () => {
    // Arrange, Act
    await openForm();

    // Assert
    expect(screen.getByRole("button", { name: `Major / program: ${MAJORS[0]}` })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: `Expected graduation: ${DEFAULT_GRAD_TERM}` })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: `Where do you want to end up?: ${CAREER_GOALS[0]}` })).toBeOnTheScreen();
    expect(screen.queryByLabelText("Search Major / program")).toBeNull();
  });

  test("tapping the major opens a labelled sheet with a search box and every option, and Close keeps the value", async () => {
    // Arrange
    await openForm();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Major / program: Finance + Computer Science" }));

    // Assert
    expect(screen.getByRole("header", { name: "Major / program" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Search Major / program")).toBeOnTheScreen();
    for (const major of MAJORS) expect(screen.getByRole("button", { name: major })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Finance + Computer Science" })).toBeSelected();
    await fireEvent.press(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByLabelText("Search Major / program")).toBeNull();
    expect(screen.getByRole("button", { name: "Major / program: Finance + Computer Science" })).toBeOnTheScreen();
  });

  test("typing narrows the majors to those holding the text anywhere, ignoring case, and offers the text itself", async () => {
    // Arrange
    await openForm();
    await fireEvent.press(screen.getByRole("button", { name: "Major / program: Finance + Computer Science" }));

    // Act
    await fireEvent.changeText(screen.getByLabelText("Search Major / program"), "SCIENCE");

    // Assert
    expect(screen.getByRole("button", { name: "Finance + Computer Science" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Computer Science" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Finance" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Economics" })).toBeNull();
    expect(screen.getByRole("button", { name: 'Use "SCIENCE"' })).toBeOnTheScreen();
  });

  test("text that matches an option exactly is not offered a second time", async () => {
    // Arrange
    await openForm();
    await fireEvent.press(screen.getByRole("button", { name: "Major / program: Finance + Computer Science" }));

    // Act
    await fireEvent.changeText(screen.getByLabelText("Search Major / program"), "  economics ");

    // Assert
    expect(screen.getByRole("button", { name: "Economics" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^Use "/ })).toBeNull();
  });

  test("choosing a listed major sets the field and closes the sheet", async () => {
    // Arrange
    await openForm();
    await fireEvent.press(screen.getByRole("button", { name: "Major / program: Finance + Computer Science" }));
    await fireEvent.changeText(screen.getByLabelText("Search Major / program"), "acc");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Accounting" }));

    // Assert
    expect(screen.getByRole("button", { name: "Major / program: Accounting" })).toBeOnTheScreen();
    expect(screen.queryByLabelText("Search Major / program")).toBeNull();
  });

  test("a major that is not listed can be typed in, and is ticked when the sheet opens again with a fresh search", async () => {
    // Arrange
    await openForm();
    await fireEvent.press(screen.getByRole("button", { name: "Major / program: Finance + Computer Science" }));
    await fireEvent.changeText(screen.getByLabelText("Search Major / program"), "Marine Biology ");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: 'Use "Marine Biology"' }));

    // Assert
    expect(screen.getByRole("button", { name: "Major / program: Marine Biology" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Major / program: Marine Biology" }));
    expect(screen.getByLabelText("Search Major / program")).toHaveDisplayValue("");
    expect(screen.getByRole("button", { name: "Marine Biology" })).toBeSelected();
    expect(screen.getByRole("button", { name: "Finance + Computer Science" })).not.toBeSelected();
  });

  test("expected graduation lists May and December terms years ahead, and filtering picks a later one", async () => {
    // Arrange
    await openForm();
    const last = GRAD_TERMS[GRAD_TERMS.length - 1];
    await fireEvent.press(screen.getByRole("button", { name: `Expected graduation: ${DEFAULT_GRAD_TERM}` }));
    for (const term of GRAD_TERMS) expect(screen.getByRole("button", { name: term })).toBeOnTheScreen();

    // Act
    await fireEvent.changeText(screen.getByLabelText("Search Expected graduation"), last.split(" ")[1]);
    await fireEvent.press(screen.getByRole("button", { name: last }));

    // Assert
    expect(screen.getByRole("button", { name: `Expected graduation: ${last}` })).toBeOnTheScreen();
  });

  test("the goal keeps Still exploring, and the return key uses a goal typed in", async () => {
    // Arrange
    await openForm();
    await fireEvent.press(screen.getByRole("button", { name: "Where do you want to end up?: Investment Banking" }));
    await fireEvent.changeText(screen.getByLabelText("Search Where do you want to end up?"), "explor");
    await fireEvent.press(screen.getByRole("button", { name: "Still exploring" }));
    expect(screen.getByRole("button", { name: "Where do you want to end up?: Still exploring" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Where do you want to end up?: Still exploring" }));
    const search = screen.getByLabelText("Search Where do you want to end up?");
    await fireEvent.changeText(search, "Data Science");

    // Act
    await fireEvent(search, "submitEditing");

    // Assert
    expect(screen.getByRole("button", { name: "Where do you want to end up?: Data Science" })).toBeOnTheScreen();
    expect(screen.queryByLabelText("Search Where do you want to end up?")).toBeNull();
  });
});

describe("the dropdown's lists", () => {
  test("filterOptions matches anywhere in the name, ignoring case and outer spaces", () => {
    // Arrange
    const options = ["Finance", "Computer Science", "Public Health"];

    // Act
    const found = filterOptions(options, "  SCI ");

    // Assert
    expect(found).toEqual(["Computer Science"]);
    expect(filterOptions(options, "")).toEqual(options);
  });

  test("gradTerms runs May and December for six years and skips a May already gone", () => {
    // Arrange
    const december = new Date(2026, 11, 6);
    const march = new Date(2027, 2, 1);

    // Act
    const fromDecember = gradTerms(december);
    const fromMarch = gradTerms(march);

    // Assert
    expect(fromDecember[0]).toBe("December 2026");
    expect(fromDecember).toContain("May 2027");
    expect(fromDecember[fromDecember.length - 1]).toBe("December 2031");
    expect(fromDecember).toHaveLength(11);
    expect(fromMarch.slice(0, 2)).toEqual(["May 2027", "December 2027"]);
    expect(fromMarch).toHaveLength(12);
  });
});
