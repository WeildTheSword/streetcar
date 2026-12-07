import { fireEvent, screen } from "@testing-library/react-native";
import { STUDENT, json, mockApi, renderApp } from "../testing/renderApp";

const GS = { id: 1, company: "Goldman Sachs", roleTitle: "IB Summer Analyst", status: "interview", appliedOn: "2026-10-03", notes: "Referral", updatedAt: null };

/** A stateful stand-in for /me/applications. */
function api() {
  let rows = [GS];
  const fetch = mockApi({
    "GET /me/applications": () => json(rows),
    "POST /me/applications": () => {
      rows = [...rows, { ...GS, id: 2, company: "Evercore", roleTitle: "Analyst", status: "applied", notes: null }];
      return json(rows[1], 201);
    },
    "PUT /me/applications/1": () => {
      rows = [{ ...GS, status: "offer" }];
      return json(rows[0]);
    },
    "DELETE /me/applications/1": () => {
      rows = [];
      return json(null, 204);
    },
  });
  return fetch;
}

describe("student applications page", () => {
  test("lists the tracked applications with their status and a tally", async () => {
    // Arrange
    api();

    // Act
    await renderApp({ session: STUDENT, url: "/student-records/applications" });

    // Assert
    expect(await screen.findByText("Goldman Sachs")).toBeOnTheScreen();
    expect(screen.getAllByText("Interview")).toHaveLength(2); // the row's pill and the form's chip
    expect(screen.getByText("Applied Oct 3, 2026")).toBeOnTheScreen();
    expect(screen.getByText("Total 1 · Applied 0 · Interview 1 · Offer 0 · Rejected 0")).toBeOnTheScreen();
  });

  test("the form adds an application", async () => {
    // Arrange
    const fetch = api();
    await renderApp({ session: STUDENT, url: "/student-records/applications" });
    await screen.findByText("Goldman Sachs");

    // Act
    await fireEvent.changeText(screen.getByPlaceholderText("Goldman Sachs"), "Evercore");
    await fireEvent.changeText(screen.getByPlaceholderText("IB Summer Analyst"), "Analyst");
    await fireEvent.changeText(screen.getByPlaceholderText("YYYY-MM-DD"), "2026-11-01");
    await fireEvent.press(screen.getByRole("button", { name: "Add application" }));

    // Assert
    expect(await screen.findByText("Evercore")).toBeOnTheScreen();
    expect(fetch).toHaveBeenCalledWith(
      "http://api.test/me/applications",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ company: "Evercore", roleTitle: "Analyst", status: "applied", appliedOn: "2026-11-01", notes: null }),
      }),
    );
  });

  test("a missing company is refused before sending", async () => {
    // Arrange
    api();
    await renderApp({ session: STUDENT, url: "/student-records/applications" });
    await screen.findByText("Goldman Sachs");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Add application" }));

    // Assert
    expect(await screen.findByText("Enter the company.")).toBeOnTheScreen();
  });

  test("Edit loads the row into the form and saving puts the change", async () => {
    // Arrange
    const fetch = api();
    await renderApp({ session: STUDENT, url: "/student-records/applications" });
    await fireEvent.press(await screen.findByRole("button", { name: "Edit Goldman Sachs" }));
    expect(screen.getByDisplayValue("IB Summer Analyst")).toBeOnTheScreen();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Status Offer" }));
    await fireEvent.press(screen.getByRole("button", { name: "Save changes" }));

    // Assert
    expect(await screen.findByText("Total 1 · Applied 0 · Interview 0 · Offer 1 · Rejected 0")).toBeOnTheScreen();
    expect(fetch).toHaveBeenCalledWith(
      "http://api.test/me/applications/1",
      expect.objectContaining({ method: "PUT", body: expect.stringContaining('"status":"offer"') }),
    );
  });

  test("Delete asks to confirm, then removes the application", async () => {
    // Arrange
    const fetch = api();
    await renderApp({ session: STUDENT, url: "/student-records/applications" });
    await fireEvent.press(await screen.findByRole("button", { name: "Delete Goldman Sachs" }));

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Confirm delete" }));

    // Assert
    expect(await screen.findByText("No applications tracked yet. Add your first one with the form below.")).toBeOnTheScreen();
    expect(fetch).toHaveBeenCalledWith("http://api.test/me/applications/1", expect.objectContaining({ method: "DELETE" }));
  });
});
