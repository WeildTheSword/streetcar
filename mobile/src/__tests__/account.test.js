import { screen, waitFor } from "@testing-library/react-native";
import { ADVISOR, STUDENT, json, mockApi, renderApp } from "../testing/renderApp";

const ACCOUNT = {
  name: "Morgan Lee",
  role: "STUDENT",
  email: "morgan@tulane.edu",
  classYear: 2027,
  submissionCount: 2,
  appointments: [],
  conversations: [],
};
const STUDENT_ROUTES = { "GET /students/morgan": json({ targetRole: "Banker" }), "GET /account": json(ACCOUNT) };
const ADVISOR_ROUTES = {
  "GET /account": json({ ...ACCOUNT, role: "ADVISOR", email: "bill@tulane.edu" }),
  "GET /advisors/bill/dashboard": json({}),
};

/* the account's old pages are now the account sheet (SCRUM-254) */
describe("the account's old addresses", () => {
  test.each([
    ["a student's", STUDENT, STUDENT_ROUTES, "/student/account", "morgan@tulane.edu"],
    ["an advisor's", ADVISOR, ADVISOR_ROUTES, "/advisor/account", "bill@tulane.edu"],
  ])("%s old Account tab opens the account sheet", async (_who, session, routes, url, email) => {
    // Arrange
    mockApi(routes);

    // Act
    await renderApp({ session, url });

    // Assert
    expect(await screen.findByText(email)).toBeOnTheScreen();
    expect(screen.getByText("YOUR ACCOUNT")).toBeOnTheScreen();
    await waitFor(() => expect(screen).toHavePathname("/account"));
  });

  test("the old Profiles tab opens the sheet on Academic profile", async () => {
    // Arrange
    mockApi({ ...STUDENT_ROUTES, "GET /submissions": json([]) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/profiles" });

    // Assert
    expect(await screen.findByRole("header", { name: "ACADEMIC PROFILE." })).toBeOnTheScreen();
    await waitFor(() => expect(screen).toHavePathname("/account"));
    expect(screen).toHaveSearchParams({ view: "academic" });
  });

  test("there is no Restart demo: Streetcar is live, not a demo", async () => {
    // Arrange
    mockApi(STUDENT_ROUTES);

    // Act
    await renderApp({ session: STUDENT, url: "/account" });
    await screen.findByRole("button", { name: "Sign out" });

    // Assert
    expect(screen.queryByRole("button", { name: "Restart demo" })).toBeNull();
    expect(screen.queryByText("Demo")).toBeNull();
  });
});
