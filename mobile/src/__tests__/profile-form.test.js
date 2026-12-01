import { fireEvent, screen } from "@testing-library/react-native";
import { STUDENT, json, mockApi, renderApp } from "../testing/renderApp";

const GPA_RULE = "GPA must be between 0 and 4, with at most two decimals.";
const API_RULES =
  "Provide GPA (0–4, at most two decimals), completed courses (up to 2000 characters), major (up to 120), and career goal (up to 200).";

const fields = {
  gpa: () => screen.getByPlaceholderText("3.50"),
  completedCourses: () => screen.getByPlaceholderText("CMPS 1500, FINE 3010"),
  major: () => screen.getByPlaceholderText("Finance + CS"),
  careerGoal: () => screen.getByPlaceholderText("Investment Banking"),
};

async function fill(values = {}) {
  const typed = {
    gpa: "3.5",
    completedCourses: "CMPS 1500",
    major: "Computer Science",
    careerGoal: "Data analyst",
    ...values,
  };
  for (const [name, text] of Object.entries(typed)) await fireEvent.changeText(fields[name](), text);
}

/** Opens the form the way a student does, from the list, so saving has somewhere to return to. */
async function openNewForm() {
  await renderApp({ session: STUDENT, url: "/student/profiles" });
  await fireEvent.press(await screen.findByRole("button", { name: "New profile" }));
  await screen.findByRole("button", { name: "Create profile" });
}

const create = () => fireEvent.press(screen.getByRole("button", { name: "Create profile" }));
const posts = (fetch) => fetch.mock.calls.filter(([, options]) => options.method === "POST");

describe("Profile form", () => {
  test("renders every field, empty, and the create button", async () => {
    // Arrange and Act
    await renderApp({ session: STUDENT, url: "/profile/new" });

    // Assert
    expect(await screen.findByRole("button", { name: "Create profile" })).toBeOnTheScreen();
    for (const label of ["GPA", "Completed courses", "Major", "Career goal"]) {
      expect(screen.getByText(label)).toBeOnTheScreen();
    }
    for (const field of Object.values(fields)) expect(field()).toHaveDisplayValue("");
  });

  test("creating sends the typed values through POST /submissions once and returns to the list", async () => {
    // Arrange
    const fetch = mockApi({
      "GET /submissions": json([]),
      "POST /submissions": json({ id: 8 }, 201),
    });
    await openNewForm();
    await fill({ major: "  Computer Science  " });

    // Act
    await create();

    // Assert
    expect(posts(fetch)).toHaveLength(1);
    const [url, options] = posts(fetch)[0];
    expect(url).toBe("http://api.test/submissions");
    expect(options.headers).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer student-token",
    });
    expect(JSON.parse(options.body)).toEqual({
      gpa: 3.5,
      completedCourses: "CMPS 1500",
      major: "Computer Science",
      careerGoal: "Data analyst",
    });
    expect(await screen.findByText("My profiles")).toBeOnTheScreen();
    expect(screen).toHavePathname("/student/profiles");
  });

  test.each(["4.5", "-1", "3.555", "four", ""])("a GPA of '%s' shows a message and sends nothing", async (gpa) => {
    // Arrange
    const fetch = mockApi({ "GET /submissions": json([]) });
    await openNewForm();
    await fill({ gpa });

    // Act
    await create();

    // Assert
    expect(screen.getByText(GPA_RULE)).toBeOnTheScreen();
    expect(posts(fetch)).toHaveLength(0);
  });

  test("a validation error from the API is shown on the form, which keeps what was typed", async () => {
    // Arrange
    mockApi({
      "GET /submissions": json([]),
      "POST /submissions": json({ message: API_RULES }, 400),
    });
    await openNewForm();
    await fill();

    // Act
    await create();

    // Assert
    expect(await screen.findByText(API_RULES)).toBeOnTheScreen();
    expect(fields.major()).toHaveDisplayValue("Computer Science");
    expect(screen).toHavePathname("/profile/new");
  });
});
