import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { StudentApplicationsPage } from "./StudentApplicationsPage";
import { todayIsoDate } from "@/lib/format";
import {
  createApplication,
  deleteApplication,
  fetchApplications,
  fetchSummary,
  updateApplication,
} from "@/services/studentService";

vi.mock("@/services/studentService");
vi.mock("@/auth/useAuth", () => ({
  useAuth: () => ({
    session: { displayName: "Morgan Thibodaux", subtitle: "Finance + CS · Junior", initials: "MT" },
    logout: vi.fn(),
  }),
}));

const GOLDMAN = {
  id: 1, company: "Goldman Sachs", roleTitle: "IB Summer Analyst", status: "interview",
  appliedOn: "2025-10-06", notes: "Round 2 Thursday", updatedAt: "2025-10-20T15:00:00Z",
};
const JPM = {
  id: 2, company: "JPMorgan", roleTitle: "IB Summer Analyst", status: "applied",
  appliedOn: "2025-10-01", notes: null, updatedAt: "2025-10-01T15:00:00Z",
};
const LAZARD = {
  id: 3, company: "Lazard", roleTitle: "Financial Advisory Analyst", status: "rejected",
  appliedOn: "2025-09-21", notes: null, updatedAt: "2025-09-30T15:00:00Z",
};

const renderPage = () =>
  render(
    <MemoryRouter>
      <StudentApplicationsPage />
    </MemoryRouter>,
  );

const tile = (label) => within(screen.getByLabelText("Applications by status")).getByText(label).parentElement;

describe("StudentApplicationsPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    fetchSummary.mockResolvedValue({ alumni: 0, appointments: 0, applications: 2 });
  });

  test("renders the Applications place: hero, tiles by status, the tracker and the add form", async () => {
    // Arrange
    fetchApplications.mockResolvedValue([GOLDMAN, JPM, LAZARD]);

    // Act
    renderPage();

    // Assert
    expect(await screen.findByText("Goldman Sachs")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "APPLICATIONS." })).toBeInTheDocument();
    expect(screen.getByText("EVERY JOB YOU HAVE APPLIED TO, AND WHERE IT STANDS.")).toBeInTheDocument();
    expect(screen.getByText("Every firm you applied to, and where each one stands. Add, edit or delete one here.")).toBeInTheDocument();
    expect(tile("Total")).toHaveTextContent("3");
    expect(tile("Applied")).toHaveTextContent("1");
    expect(tile("Interview")).toHaveTextContent("1");
    expect(tile("Offer")).toHaveTextContent("0");
    expect(tile("Rejected")).toHaveTextContent("1");
    expect(screen.getByRole("heading", { name: "Tracker" })).toBeInTheDocument();
    expect(screen.getByText("3 applications")).toBeInTheDocument();
    expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
      "Company and role", "Status", "Applied", "",
    ]);
    const goldman = screen.getByText("Goldman Sachs").closest("tr");
    expect(within(goldman).getByText("Interview")).toBeInTheDocument();
    expect(within(goldman).getByText("Round 2 Thursday")).toBeInTheDocument();
    expect(within(screen.getByText("Lazard").closest("tr")).getByText("Rejected")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Add an application" })).toBeInTheDocument();
    expect(screen.getByText("Applications are added here, and only here.")).toBeInTheDocument();
    expect(screen.getByLabelText("Applied on")).toHaveValue(todayIsoDate());
    expect(screen.getByRole("link", { name: /Applications\s*2/ })).toHaveAttribute("aria-current", "page");
  });

  test("says how many more rows sit below the first seven", async () => {
    // Arrange
    const many = Array.from({ length: 10 }, (_, index) => ({
      ...JPM, id: index + 10, company: `Firm ${index + 1}`, appliedOn: `2025-10-${String(20 - index).padStart(2, "0")}`,
    }));
    fetchApplications.mockResolvedValue(many);

    // Act
    renderPage();

    // Assert
    expect(await screen.findByText("3 more below.")).toBeInTheDocument();
    expect(screen.getByText("10 applications")).toBeInTheDocument();
  });

  test("one application is counted in the singular and has no more-below line", async () => {
    // Arrange
    fetchApplications.mockResolvedValue([JPM]);

    // Act
    renderPage();

    // Assert
    expect(await screen.findByText("1 application")).toBeInTheDocument();
    expect(screen.queryByText(/more below\./)).not.toBeInTheDocument();
  });

  test("with none tracked it says so", async () => {
    // Arrange
    fetchApplications.mockResolvedValue([]);

    // Act
    renderPage();

    // Assert
    expect(await screen.findByText("No applications tracked yet. Add your first one with the form.")).toBeInTheDocument();
  });

  test("a failed load shows the reason and Try again", async () => {
    // Arrange
    fetchApplications.mockRejectedValue(new Error("Unable to load your applications. Please try again."));

    // Act
    renderPage();

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to load your applications. Please try again.");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  test("adding an application sends it and lists it", async () => {
    // Arrange
    fetchApplications.mockResolvedValue([JPM]);
    createApplication.mockResolvedValue({
      id: 3, company: "Evercore", roleTitle: "M&A Summer Analyst", status: "offer",
      appliedOn: "2025-10-10", notes: null, updatedAt: "2025-11-01T15:00:00Z",
    });
    renderPage();
    await screen.findByText("JPMorgan");

    // Act
    fireEvent.change(screen.getByLabelText("Company"), { target: { value: " Evercore " } });
    fireEvent.change(screen.getByLabelText("Role"), { target: { value: "M&A Summer Analyst" } });
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "offer" } });
    fireEvent.change(screen.getByLabelText("Applied on"), { target: { value: "2025-10-10" } });
    fireEvent.click(screen.getByRole("button", { name: "Add application" }));

    // Assert
    expect(await screen.findByText("Evercore")).toBeInTheDocument();
    expect(createApplication).toHaveBeenCalledWith({
      company: "Evercore", roleTitle: "M&A Summer Analyst", status: "offer", appliedOn: "2025-10-10", notes: null,
    });
    expect(screen.getAllByRole("row")[1]).toHaveTextContent("Evercore");
    expect(screen.getByLabelText("Company")).toHaveValue("");
    await waitFor(() => expect(fetchSummary).toHaveBeenCalledTimes(2));
  });

  test("a missing company, a missing date or a future date is caught before anything is sent", async () => {
    // Arrange
    fetchApplications.mockResolvedValue([]);
    renderPage();
    await screen.findByText(/No applications tracked yet/);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Add application" }));
    const missingCompany = screen.getByRole("alert").textContent;
    fireEvent.change(screen.getByLabelText("Company"), { target: { value: "Lazard" } });
    fireEvent.change(screen.getByLabelText("Role"), { target: { value: "Restructuring Analyst" } });
    fireEvent.change(screen.getByLabelText("Applied on"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Add application" }));
    const missingDate = screen.getByRole("alert").textContent;
    fireEvent.change(screen.getByLabelText("Applied on"), { target: { value: "2099-01-01" } });
    fireEvent.click(screen.getByRole("button", { name: "Add application" }));

    // Assert
    expect(missingCompany).toBe("Enter the company.");
    expect(missingDate).toBe("Choose the date you applied.");
    expect(screen.getByRole("alert")).toHaveTextContent("The applied date cannot be in the future.");
    expect(createApplication).not.toHaveBeenCalled();
  });

  test("editing loads the row into the Edit application form and Save changes saves it", async () => {
    // Arrange
    fetchApplications.mockResolvedValue([GOLDMAN]);
    updateApplication.mockResolvedValue({ ...GOLDMAN, status: "offer" });
    renderPage();
    const edit = await screen.findByRole("button", { name: "Edit Goldman Sachs" });

    // Act
    fireEvent.click(edit);
    const editing = {
      heading: screen.queryByRole("heading", { name: "Edit application" }),
      pressed: edit.getAttribute("aria-pressed"),
      company: screen.getByLabelText("Company").value,
      cancel: screen.queryByRole("button", { name: "Cancel" }),
    };
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "offer" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    // Assert
    expect(editing.heading).toBeInTheDocument();
    expect(editing.pressed).toBe("true");
    expect(editing.company).toBe("Goldman Sachs");
    expect(editing.cancel).toBeInTheDocument();
    const row = (await screen.findByText("Offer", { selector: "td span" })).closest("tr");
    expect(row).toHaveTextContent("Goldman Sachs");
    expect(updateApplication).toHaveBeenCalledWith(1, {
      company: "Goldman Sachs", roleTitle: "IB Summer Analyst", status: "offer",
      appliedOn: "2025-10-06", notes: "Round 2 Thursday",
    });
    expect(screen.getByRole("heading", { name: "Add an application" })).toBeInTheDocument();
  });

  test("Cancel leaves the edit without saving", async () => {
    // Arrange
    fetchApplications.mockResolvedValue([GOLDMAN]);
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Edit Goldman Sachs" }));

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    // Assert
    expect(screen.getByRole("heading", { name: "Add an application" })).toBeInTheDocument();
    expect(screen.getByLabelText("Company")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Add application" })).toBeInTheDocument();
    expect(updateApplication).not.toHaveBeenCalled();
  });

  test("deleting asks once more with Confirm delete, then removes the row", async () => {
    // Arrange
    fetchApplications.mockResolvedValue([GOLDMAN, JPM]);
    deleteApplication.mockResolvedValue(null);
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Delete Goldman Sachs" }));

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Confirm delete" }));

    // Assert
    await waitFor(() => expect(screen.queryByText("Goldman Sachs")).not.toBeInTheDocument());
    expect(deleteApplication).toHaveBeenCalledWith(1);
    expect(screen.getByText("JPMorgan")).toBeInTheDocument();
  });

  test("Cancel on the delete confirm keeps the row", async () => {
    // Arrange
    fetchApplications.mockResolvedValue([GOLDMAN, JPM]);
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Delete Goldman Sachs" }));
    const row = screen.getByText("Goldman Sachs").closest("tr");

    // Act
    fireEvent.click(within(row).getByRole("button", { name: "Cancel" }));

    // Assert
    expect(within(row).queryByRole("button", { name: "Confirm delete" })).not.toBeInTheDocument();
    expect(within(row).getByRole("button", { name: "Delete Goldman Sachs" })).toBeInTheDocument();
    expect(deleteApplication).not.toHaveBeenCalled();
  });

  test("a server error on save shows in the form", async () => {
    // Arrange
    fetchApplications.mockResolvedValue([]);
    createApplication.mockRejectedValue(new Error("status must be one of applied, interview, offer, rejected"));
    renderPage();
    await screen.findByText(/No applications tracked yet/);

    // Act
    fireEvent.change(screen.getByLabelText("Company"), { target: { value: "Moelis" } });
    fireEvent.change(screen.getByLabelText("Role"), { target: { value: "Summer Analyst" } });
    fireEvent.change(screen.getByLabelText("Applied on"), { target: { value: "2025-10-02" } });
    fireEvent.click(screen.getByRole("button", { name: "Add application" }));

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent("status must be one of");
  });
});
