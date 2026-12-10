import { fireEvent, screen, within } from "@testing-library/react-native";
import { formatDate, todayIsoDate } from "../components/student/StudentPage";
import { STUDENT, bodiesSent, json, mockApi, renderApp } from "../testing/renderApp";

const GS = { id: 1, company: "Goldman Sachs", roleTitle: "IB Summer Analyst", status: "interview", appliedOn: "2026-10-03", notes: "Referral", updatedAt: null };

/** A stateful stand-in for /me/applications. */
function api() {
  let rows = [GS];
  const fetch = mockApi({
    "GET /me/applications": () => json(rows),
    "POST /me/applications": (init) => {
      const sent = JSON.parse(init.body);
      rows = [{ ...sent, id: 2, updatedAt: null }, ...rows];
      return json(rows[0], 201);
    },
    "PUT /me/applications/1": (init) => {
      rows = [{ ...GS, ...JSON.parse(init.body) }];
      return json(rows[0]);
    },
    "DELETE /me/applications/1": () => {
      rows = [];
      return json(null, 204);
    },
  });
  return fetch;
}

const sheet = () => screen.getByTestId("sheet");

describe("the Applications tab", () => {
  test("opens on its hero, the five status tiles as one strip, and the tracker rows", async () => {
    // Arrange
    api();

    // Act
    await renderApp({ session: STUDENT, url: "/student/applications" });

    // Assert
    expect(await screen.findByRole("header", { name: "APPLICATIONS." })).toBeOnTheScreen();
    expect(screen.getByText("EVERY JOB YOU HAVE APPLIED TO, AND WHERE IT STANDS.")).toBeOnTheScreen();
    const strip = await screen.findByTestId("status-strip");
    expect(within(strip).getAllByTestId("status-tile").map((tile) => tile.props.accessibilityLabel)).toEqual([
      "Total, 1",
      "Applied, 0",
      "Interview, 1",
      "Offer, 0",
      "Rejected, 0",
    ]);
    const row = screen.getByTestId("application-1");
    expect(within(row).getByText("Goldman Sachs")).toBeOnTheScreen();
    expect(within(row).getByText("IB Summer Analyst")).toBeOnTheScreen();
    expect(within(row).getByText("Interview")).toBeOnTheScreen();
    expect(within(row).getByText("Applied Oct 3, 2026")).toBeOnTheScreen();
    expect(within(row).getByRole("button", { name: "Edit Goldman Sachs" })).toBeOnTheScreen();
    expect(within(row).getByRole("button", { name: "Delete Goldman Sachs" })).toBeOnTheScreen();
    expect(screen.getByText("Tracker")).toBeOnTheScreen();
    expect(screen.getByText("1 application")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Back to the portal" })).not.toBeOnTheScreen();
  });

  test("Add application opens a sheet whose Applied on starts at today", async () => {
    // Arrange
    api();
    await renderApp({ session: STUDENT, url: "/student/applications" });
    await screen.findByText("Goldman Sachs");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Add application" }));

    // Assert
    expect(within(sheet()).getByRole("header", { name: "Add an application" })).toBeOnTheScreen();
    expect(within(sheet()).getByRole("button", { name: `Applied on, ${formatDate(todayIsoDate())}` })).toBeOnTheScreen();
    expect(within(sheet()).getByRole("button", { name: "Applied" })).toBeSelected();
    expect(within(sheet()).getByText("Applications are added here, and only here.")).toBeOnTheScreen();
  });

  test("the sheet adds an application through POST and the row appears", async () => {
    // Arrange
    const fetch = api();
    await renderApp({ session: STUDENT, url: "/student/applications" });
    await screen.findByText("Goldman Sachs");
    await fireEvent.press(screen.getByRole("button", { name: "Add application" }));

    // Act
    await fireEvent.changeText(within(sheet()).getByPlaceholderText("Goldman Sachs"), "Evercore");
    await fireEvent.changeText(within(sheet()).getByPlaceholderText("IB Summer Analyst"), "Analyst");
    await fireEvent.press(within(sheet()).getByRole("button", { name: "Add application" }));

    // Assert
    expect(await screen.findByText("Evercore")).toBeOnTheScreen();
    expect(screen.queryByTestId("sheet")).not.toBeOnTheScreen();
    expect(bodiesSent(fetch, "POST", "/me/applications")).toEqual([
      { company: "Evercore", roleTitle: "Analyst", status: "applied", appliedOn: todayIsoDate(), notes: null },
    ]);
  });

  test("a missing company is refused before sending", async () => {
    // Arrange
    const fetch = api();
    await renderApp({ session: STUDENT, url: "/student/applications" });
    await screen.findByText("Goldman Sachs");
    await fireEvent.press(screen.getByRole("button", { name: "Add application" }));

    // Act
    await fireEvent.press(within(sheet()).getByRole("button", { name: "Add application" }));

    // Assert
    expect(await within(sheet()).findByText("Enter the company.")).toBeOnTheScreen();
    expect(bodiesSent(fetch, "POST", "/me/applications")).toEqual([]);
  });

  test("Edit opens the same sheet filled, and Save changes puts the change", async () => {
    // Arrange
    const fetch = api();
    await renderApp({ session: STUDENT, url: "/student/applications" });
    await fireEvent.press(await screen.findByRole("button", { name: "Edit Goldman Sachs" }));
    expect(within(sheet()).getByRole("header", { name: "Edit application" })).toBeOnTheScreen();
    expect(within(sheet()).getByDisplayValue("Goldman Sachs")).toBeOnTheScreen();
    expect(within(sheet()).getByDisplayValue("IB Summer Analyst")).toBeOnTheScreen();
    expect(within(sheet()).getByRole("button", { name: "Applied on, Oct 3, 2026" })).toBeOnTheScreen();

    // Act
    await fireEvent.press(within(sheet()).getByRole("button", { name: "Offer" }));
    await fireEvent.press(within(sheet()).getByRole("button", { name: "Save changes" }));

    // Assert
    expect(await screen.findByLabelText("Offer, 1")).toBeOnTheScreen();
    expect(bodiesSent(fetch, "PUT", "/me/applications/1")).toEqual([
      { company: "Goldman Sachs", roleTitle: "IB Summer Analyst", status: "offer", appliedOn: "2026-10-03", notes: "Referral" },
    ]);
  });

  test("Cancel closes the edit sheet without saving", async () => {
    // Arrange
    const fetch = api();
    await renderApp({ session: STUDENT, url: "/student/applications" });
    await fireEvent.press(await screen.findByRole("button", { name: "Edit Goldman Sachs" }));

    // Act
    await fireEvent.press(within(sheet()).getByRole("button", { name: "Cancel" }));

    // Assert
    expect(screen.queryByTestId("sheet")).not.toBeOnTheScreen();
    expect(bodiesSent(fetch, "PUT", "/me/applications/1")).toEqual([]);
  });

  test("Delete turns the row into Confirm delete and Cancel, and Cancel brings the row back", async () => {
    // Arrange
    api();
    await renderApp({ session: STUDENT, url: "/student/applications" });
    await fireEvent.press(await screen.findByRole("button", { name: "Delete Goldman Sachs" }));
    const row = screen.getByTestId("application-1");
    expect(within(row).getByRole("button", { name: "Confirm delete" })).toBeOnTheScreen();
    expect(within(row).queryByRole("button", { name: "Edit Goldman Sachs" })).not.toBeOnTheScreen();

    // Act
    await fireEvent.press(within(row).getByRole("button", { name: "Cancel" }));

    // Assert
    expect(within(row).getByRole("button", { name: "Delete Goldman Sachs" })).toBeOnTheScreen();
  });

  test("Confirm delete removes the application through DELETE", async () => {
    // Arrange
    const fetch = api();
    await renderApp({ session: STUDENT, url: "/student/applications" });
    await fireEvent.press(await screen.findByRole("button", { name: "Delete Goldman Sachs" }));

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Confirm delete" }));

    // Assert
    expect(await screen.findByText("No applications tracked yet. Add your first one with the form.")).toBeOnTheScreen();
    expect(fetch).toHaveBeenCalledWith("http://api.test/me/applications/1", expect.objectContaining({ method: "DELETE" }));
  });

  test("Add application, Edit and Delete are at least 44 points", async () => {
    // Arrange
    api();

    // Act
    await renderApp({ session: STUDENT, url: "/student/applications" });

    // Assert
    expect(await screen.findByRole("button", { name: "Add application" })).toHaveStyle({ minHeight: 44 });
    expect(screen.getByRole("button", { name: "Edit Goldman Sachs" })).toHaveStyle({ minHeight: 44, minWidth: 44 });
    expect(screen.getByRole("button", { name: "Delete Goldman Sachs" })).toHaveStyle({ minHeight: 44, minWidth: 44 });
  });

  test("the old applications page now opens the Applications tab", async () => {
    // Arrange
    api();

    // Act
    await renderApp({ session: STUDENT, url: "/student-records/applications" });

    // Assert
    expect(await screen.findByRole("header", { name: "APPLICATIONS." })).toBeOnTheScreen();
    expect(screen).toHavePathname("/student/applications");
  });
});
