import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { PICTURES } from "@/components/character/peeps";
import { StudentAlumniPage } from "./StudentAlumniPage";
import { fetchMyAlumni, fetchSummary, startConversation } from "@/services/studentService";

vi.mock("@/services/studentService");
vi.mock("@/auth/useAuth", () => ({
  useAuth: () => ({
    session: { displayName: "Morgan Thibodaux", subtitle: "Finance + CS · Junior", initials: "MT" },
    logout: vi.fn(),
  }),
}));

const SARAH = {
  id: 10, name: "Sarah Kim", initials: "SK", school: "Freeman", gradYear: 2016,
  currentRole: "VP · Goldman Sachs", city: "New York, NY",
  status: "reply", statusLabel: "Replied", snippet: "Happy to chat Thursday.",
};
const DEV = {
  id: 11, name: "Dev Patel", initials: "DP", school: "Freeman", gradYear: 2019,
  currentRole: "Associate · Evercore", city: "New York, NY",
  status: null, statusLabel: null, snippet: null,
};

const ALEX = {
  id: 12, name: "Alex Rivera", initials: "AR", school: "Newcomb", gradYear: 2018,
  currentRole: "Analyst · JPMorgan", city: "Chicago, IL",
  status: null, statusLabel: null, snippet: null,
};

const renderPage = () =>
  render(
    <MemoryRouter>
      <StudentAlumniPage />
    </MemoryRouter>,
  );

const rowOf = (name) => screen.getByText(new RegExp(`^${name}`)).closest("li");

/** Drawings whose whole outfit the clothes mask covers. */
const CHOSEN_PEEPS = [13, 71, 1, 48];

describe("StudentAlumniPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    fetchSummary.mockResolvedValue({ alumni: 1, appointments: 0, applications: 0 });
  });

  test("a whole magnolia sits on each bottom corner of the page, apart from the top backdrop", async () => {
    // Arrange
    fetchMyAlumni.mockResolvedValue([SARAH]);

    // Act
    renderPage();
    await screen.findByText(/Sarah Kim/);

    // Assert
    const corners = screen.getAllByTestId("magnolia-corner");
    expect(corners).toHaveLength(2);
    expect(corners[0].className).toMatch(/bottom-0/);
    expect(corners[1].className).toMatch(/right-0/);
  });

  test("the backdrop is a sized WebP with the SVG as its fallback, decoded off the main thread", async () => {
    // Arrange
    fetchMyAlumni.mockResolvedValue([SARAH]);

    // Act
    const { container } = renderPage();
    await screen.findByText(/Sarah Kim/);

    // Assert
    const source = container.querySelector('picture source[type="image/webp"]');
    const image = container.querySelector("picture img");
    expect(source.getAttribute("srcset")).toMatch(/alumni-backdrop.*\.webp/);
    expect(image.getAttribute("src")).toMatch(/alumni-backdrop.*\.svg/);
    expect(image).toHaveAttribute("width", "1280");
    expect(image).toHaveAttribute("height", "1310");
    expect(image).toHaveAttribute("decoding", "async");
  });

  test("typing in the search box leaves the art and the standing group untouched", async () => {
    // Arrange
    fetchMyAlumni.mockResolvedValue([SARAH, DEV]);
    const { container } = renderPage();
    await screen.findByText(/Sarah Kim/);
    const group = screen.getByTestId("alumni-group");
    const backdrop = container.querySelector("picture img");
    const figures = within(group).getAllByTestId("character-figure");

    // Act
    fireEvent.change(screen.getByLabelText("Search alumni"), { target: { value: "dev" } });

    // Assert
    expect(screen.queryByText(/Sarah Kim/)).not.toBeInTheDocument();
    expect(screen.getByTestId("alumni-group")).toBe(group);
    expect(container.querySelector("picture img")).toBe(backdrop);
    expect(within(group).getAllByTestId("character-figure")).toEqual(figures);
  });

  test("lists alumni with a status pill, or a Reach out button when there is no conversation", async () => {
    // Arrange
    fetchMyAlumni.mockResolvedValue([SARAH, DEV]);

    // Act
    renderPage();

    // Assert
    await screen.findByText(/Sarah Kim/);
    expect(within(rowOf("Sarah Kim")).getByText("Replied")).toBeInTheDocument();
    expect(within(rowOf("Sarah Kim")).getByText("Happy to chat Thursday.")).toBeInTheDocument();
    expect(within(rowOf("Dev Patel")).getByRole("button", { name: "Reach out" })).toBeInTheDocument();
    expect(screen.getByText("2 alumni · talking to 1")).toBeInTheDocument();
  });

  test("an alum you already talk to has a Message button that opens the chat", async () => {
    // Arrange
    fetchMyAlumni.mockResolvedValue([SARAH, DEV]);

    // Act
    renderPage();

    // Assert
    await screen.findByText(/Sarah Kim/);
    expect(within(rowOf("Sarah Kim")).getByRole("button", { name: "Message" })).toBeInTheDocument();
    expect(within(rowOf("Dev Patel")).queryByRole("button", { name: "Message" })).not.toBeInTheDocument();
  });

  test("each alum is an icon labelled with their name, and a reach out keeps it", async () => {
    // Arrange
    fetchMyAlumni.mockResolvedValue([{ ...SARAH, character: { peepId: 13, skin: "#cf9a7a", clothes: null } }, DEV]);
    startConversation.mockResolvedValue({ ...DEV, status: "sent", statusLabel: "Sent", snippet: "Hi" });
    renderPage();
    const sarah = await screen.findByRole("img", { name: "Sarah Kim" });

    // Act
    fireEvent.click(within(rowOf("Dev Patel")).getByRole("button", { name: "Reach out" }));

    // Assert
    expect(sarah.querySelectorAll("span[style*='background-color']")).toHaveLength(1);
    expect(screen.getByRole("img", { name: "Dev Patel" })).toBeInTheDocument();
  });

  test("reaching out sends the message and updates the row in place", async () => {
    // Arrange
    fetchMyAlumni.mockResolvedValue([SARAH, DEV]);
    startConversation.mockResolvedValue({ ...DEV, status: "sent", statusLabel: "Sent", snippet: "Hi Dev, could we talk?" });
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Reach out" }));

    // Act
    fireEvent.change(screen.getByLabelText("Message to Dev Patel"), { target: { value: "  Hi Dev, could we talk?  " } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    // Assert
    expect(await within(rowOf("Dev Patel")).findByText("Sent")).toBeInTheDocument();
    expect(startConversation).toHaveBeenCalledWith(11, "Hi Dev, could we talk?");
    expect(within(rowOf("Dev Patel")).getByText("Hi Dev, could we talk?")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reach out" })).not.toBeInTheDocument();
  });

  test("a conflict from the server shows inline under the alum", async () => {
    // Arrange
    fetchMyAlumni.mockResolvedValue([DEV]);
    startConversation.mockRejectedValue(new Error("You are already talking to Dev Patel."));
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Reach out" }));

    // Act
    fireEvent.change(screen.getByLabelText("Message to Dev Patel"), { target: { value: "Hello" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent("You are already talking to Dev Patel.");
    expect(screen.getByLabelText("Message to Dev Patel")).toBeInTheDocument();
  });

  test("an empty message is caught before anything is sent", async () => {
    // Arrange
    fetchMyAlumni.mockResolvedValue([DEV]);
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Reach out" }));

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    // Assert
    expect(screen.getByRole("alert")).toHaveTextContent("Write a message first.");
    expect(startConversation).not.toHaveBeenCalled();
  });

  test("the hero names the page and invites a search", async () => {
    // Arrange
    fetchMyAlumni.mockResolvedValue([SARAH]);

    // Act
    renderPage();

    // Assert
    expect(await screen.findByRole("heading", { level: 1, name: "Alumni Center" })).toBeInTheDocument();
    expect(screen.getByText("the job you want.")).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Search alumni" })).toHaveAttribute(
      "placeholder",
      "Search by firm, role or city",
    );
  });

  test("typing filters the list by firm and by city", async () => {
    // Arrange
    fetchMyAlumni.mockResolvedValue([SARAH, DEV, ALEX]);
    renderPage();
    const search = await screen.findByRole("searchbox", { name: "Search alumni" });

    // Act
    fireEvent.change(search, { target: { value: "evercore" } });

    // Assert
    expect(screen.getByText(/Dev Patel/)).toBeInTheDocument();
    expect(screen.queryByText(/Sarah Kim/)).not.toBeInTheDocument();

    // Act
    fireEvent.change(search, { target: { value: "CHICAGO" } });

    // Assert
    expect(screen.getByText(/Alex Rivera/)).toBeInTheDocument();
    expect(screen.queryByText(/Dev Patel/)).not.toBeInTheDocument();
  });

  test("a search with no match says so", async () => {
    // Arrange
    fetchMyAlumni.mockResolvedValue([SARAH, DEV]);
    renderPage();
    const search = await screen.findByRole("searchbox", { name: "Search alumni" });

    // Act
    fireEvent.change(search, { target: { value: "zzz" } });

    // Assert
    expect(screen.getByText("No alumni match that search.")).toBeInTheDocument();
    expect(screen.queryByText(/Sarah Kim/)).not.toBeInTheDocument();
  });

  test("Find an alum moves focus to the list", async () => {
    // Arrange
    fetchMyAlumni.mockResolvedValue([SARAH, DEV]);
    renderPage();
    await screen.findByText(/Sarah Kim/);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Find an alum" }));

    // Assert
    expect(screen.getByRole("region", { name: "Alumni" })).toHaveFocus();
  });

  test("the alumni group above the list is decorative", async () => {
    // Arrange
    fetchMyAlumni.mockResolvedValue([{ ...SARAH, character: { peepId: 13, skin: "#cf9a7a", clothes: null } }, DEV]);

    // Act
    renderPage();

    // Assert
    await screen.findByText(/Sarah Kim/);
    const group = screen.getByTestId("alumni-group");
    expect(group).toHaveAttribute("aria-hidden", "true");
    expect(group.querySelectorAll("[data-testid='character-figure']").length).toBeGreaterThan(0);
  });

  test("draws the four chosen people, whose outfits the clothes mask covers", async () => {
    // Arrange
    const many = ["a", "b", "c", "d", "e"].map((id) => ({ ...DEV, id, name: `Alum ${id}`, character: null }));
    fetchMyAlumni.mockResolvedValue(many);

    // Act
    renderPage();

    // Assert
    await screen.findByText(/Alum a/);
    const group = screen.getByTestId("alumni-group");
    const pictures = [...group.querySelectorAll("[data-testid='character-figure'] img")].map((img) => img.getAttribute("src"));
    expect(pictures).toHaveLength(CHOSEN_PEEPS.length);
    CHOSEN_PEEPS.forEach((peepId, index) => expect(pictures[index]).toBe(PICTURES[peepId]));
  });
});
