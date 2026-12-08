import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ChatProvider } from "@/chat/ChatProvider";
import { AlumniCenter } from "./AlumniCenter";
import { useAuth } from "@/auth/useAuth";
import { fetchAdvisorDashboard } from "@/services/api";
import { fetchAlumni } from "@/services/advisorService";
import { connectChat, fetchConversations, openConversation, searchContacts, sendMessage } from "@/services/chatService";
import { fetchMyAlumni } from "@/services/studentService";

vi.mock("@/auth/useAuth");
vi.mock("@/services/api");
vi.mock("@/services/advisorService");
vi.mock("@/services/chatService");
vi.mock("@/services/studentService");

const ANNA = {
  id: 4, name: "Anna Chen", initials: "AC", school: "Freeman", gradYear: 2022,
  currentRole: "VP, Investment Banking · Goldman Sachs", city: "New York, NY",
  status: "reply", statusLabel: "Replied", snippet: "Happy to chat. Thursday works.",
};
const RAHUL = {
  id: 5, name: "Rahul Patel", initials: "RP", school: "SSE", gradYear: 2023,
  currentRole: "SWE-III · Anthropic", city: "San Francisco, CA",
  status: null, statusLabel: null, snippet: null,
};
const JAMES = {
  id: 6, name: "James Whitfield", initials: "JW", school: "Freeman", gradYear: 2022,
  currentRole: "Senior Manager · KPMG M&A", city: "Chicago, IL",
  status: null, statusLabel: null, snippet: null,
};
const annaPerson = { userId: 4, name: "Anna Chen", role: "ALUMNI", subtitle: "Goldman Sachs", character: null };
const ada = { userId: 2, name: "Ada Lovelace", role: "STUDENT", subtitle: "Freeman '27", character: null };
const annaThread = {
  id: 21,
  other: annaPerson,
  lastMessage: { id: 9, conversationId: 21, mine: false, body: "Happy to chat. Thursday 3pm ET works.", sentAt: "2026-12-07T15:00:00Z" },
  unreadCount: 1,
  updatedAt: "2026-12-07T15:00:00Z",
};

function Where() {
  const { pathname, search } = useLocation();
  return <p data-testid="where">{pathname + search}</p>;
}

const signedInAs = (role) =>
  useAuth.mockReturnValue({ session: { role, token: "tok", profileId: "advisor-1", displayName: "Bill Hudlow" }, logout: vi.fn() });

const renderCenter = (props) =>
  render(
    <MemoryRouter initialEntries={["/messages/alumni"]}>
      <ChatProvider>
        <Routes>
          <Route path="*" element={<><AlumniCenter {...props} /><Where /></>} />
        </Routes>
      </ChatProvider>
    </MemoryRouter>,
  );

const section = (name) => screen.findByRole("region", { name });

describe("AlumniCenter, student", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    signedInAs("STUDENT");
    connectChat.mockReturnValue(() => {});
    fetchConversations.mockResolvedValue([annaThread]);
    fetchMyAlumni.mockResolvedValue([ANNA, RAHUL, JAMES]);
  });

  test("the page puts Your alumni conversations first, then New to you, with today's row fields", async () => {
    // Arrange / Act
    renderCenter({ role: "STUDENT", variant: "page" });

    // Assert
    expect(screen.getByRole("heading", { name: "Alumni Center" })).toBeInTheDocument();
    expect(screen.getByText(/Meet the Tulane grads already doing/)).toBeInTheDocument();
    const yours = await section("Your alumni conversations");
    const fresh = await section("New to you");
    expect(yours.compareDocumentPosition(fresh) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(yours).getByText("Anna Chen '22")).toBeInTheDocument();
    expect(within(yours).getByText("VP, Investment Banking · Goldman Sachs · Freeman · New York, NY")).toBeInTheDocument();
    expect(within(yours).getByText("Replied")).toBeInTheDocument();
    expect(await within(yours).findByText("Happy to chat. Thursday 3pm ET works.")).toBeInTheDocument();
    expect(await within(yours).findByRole("img", { name: "1 unread" })).toBeInTheDocument();
    expect(within(yours).getByText("1 conversation · 1 new")).toBeInTheDocument();
    expect(within(fresh).getByText("Rahul Patel '23")).toBeInTheDocument();
    expect(within(fresh).getByText("2 alumni you have not written to")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reach out" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Message" })).toHaveLength(3);
  });

  test("Message opens or creates the thread and goes to it under Alumni", async () => {
    // Arrange
    openConversation.mockResolvedValue({ ...annaThread, id: 33, other: { ...annaPerson, userId: 5, name: "Rahul Patel" } });
    renderCenter({ role: "STUDENT", variant: "page" });
    const fresh = await section("New to you");

    // Act
    fireEvent.click(within(fresh).getAllByRole("button", { name: "Message" })[0]);

    // Assert
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("/messages/33?in=alumni"));
    expect(openConversation).toHaveBeenCalledWith({ alumnusId: 5 });
  });

  test("searching by firm, role or city narrows the rows", async () => {
    // Arrange
    renderCenter({ role: "STUDENT", variant: "panel" });
    await screen.findByText("Rahul Patel '23");
    const box = screen.getByRole("searchbox", { name: "Search alumni" });

    // Act
    fireEvent.change(box, { target: { value: "KPMG" } });

    // Assert
    expect(box).toHaveAttribute("placeholder", "Search by firm, role or city");
    expect(screen.getByText("James Whitfield '22")).toBeInTheDocument();
    expect(screen.queryByText("Rahul Patel '23")).not.toBeInTheDocument();
  });

  test("the panel beside the inbox is one Alumni list with the talking-to count", async () => {
    // Arrange / Act
    renderCenter({ role: "STUDENT", variant: "panel" });

    // Assert
    const list = await section("Alumni");
    expect(within(list).getByText("3 alumni · talking to 1")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "New to you" })).not.toBeInTheDocument();
    expect(screen.getAllByTestId("magnolia-corner").length).toBeGreaterThan(0);
  });
});

describe("AlumniCenter, advisor", () => {
  const ENTRIES = [
    { id: 4, name: "Anna Chen", initials: "AC", email: "anna@tulane.edu", school: "Freeman", gradYear: 2022,
      currentRole: "VP, Investment Banking · Goldman Sachs", city: "New York, NY", studentCount: 2, character: null },
    { id: 6, name: "James Whitfield", initials: "JW", email: "james@tulane.edu", school: "Freeman", gradYear: 2022,
      currentRole: "Senior Manager · KPMG M&A", city: "Chicago, IL", studentCount: 0, character: null },
  ];
  const RADAR = [
    { initials: "AC", name: "Anna Chen '22", school: "Freeman", newRole: "VP, Investment Banking · Goldman Sachs",
      city: "New York, NY", matches: 2, matchLabel: "2 students", character: null },
    { initials: "JW", name: "James Whitfield '22", school: "Freeman", newRole: "Senior Manager · KPMG M&A",
      city: "Chicago, IL", matches: 0, matchLabel: "0 matches", character: null },
  ];

  beforeEach(() => {
    vi.resetAllMocks();
    signedInAs("ADVISOR");
    connectChat.mockReturnValue(() => {});
    fetchConversations.mockResolvedValue([annaThread]);
    fetchAlumni.mockResolvedValue(ENTRIES);
    fetchAdvisorDashboard.mockResolvedValue({ alumniRadar: RADAR });
  });

  test("adds Recent role changes and every alum with students talking to them", async () => {
    // Arrange / Act
    renderCenter({ role: "ADVISOR", variant: "page" });

    // Assert
    const changes = await section("Recent role changes");
    expect(within(changes).getByText("Anna Chen '22")).toBeInTheDocument();
    expect(within(changes).getByText("Now VP, Investment Banking · Goldman Sachs")).toBeInTheDocument();
    expect(within(changes).getByText("Matches 2 students")).toBeInTheDocument();
    expect(within(changes).queryByText("James Whitfield '22")).not.toBeInTheDocument();
    const all = await section("Alumni");
    expect(within(all).getByText("2 alumni · 2 students talking to them")).toBeInTheDocument();
    expect(within(all).getByText("Students talking to them: 2")).toBeInTheDocument();
    expect(within(all).getByText("No students talking to them yet")).toBeInTheDocument();
    expect(within(all).getAllByRole("button", { name: "Introduce a student" })).toHaveLength(2);
    expect(within(all).getAllByRole("button", { name: "Message" })).toHaveLength(2);
    expect(fetchAdvisorDashboard).toHaveBeenCalledWith("advisor-1");
  });

  test("Introduce a student sends the intro line to the alum and opens that thread", async () => {
    // Arrange
    searchContacts.mockResolvedValue([ada]);
    openConversation.mockResolvedValue(annaThread);
    sendMessage.mockResolvedValue({ id: 50, conversationId: 21, mine: true, body: "I would like to introduce Ada Lovelace.", sentAt: "2026-12-07T16:00:00Z" });
    renderCenter({ role: "ADVISOR", variant: "page" });
    const all = await section("Alumni");

    // Act
    fireEvent.click(within(all).getAllByRole("button", { name: "Introduce a student" })[0]);
    fireEvent.click(await screen.findByRole("button", { name: /Ada Lovelace/ }));
    fireEvent.click(screen.getByRole("button", { name: "Send introduction" }));

    // Assert
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("/messages/21?in=alumni"));
    expect(openConversation).toHaveBeenCalledWith({ alumnusId: 4 });
    expect(sendMessage).toHaveBeenCalledWith(21, "I would like to introduce Ada Lovelace.");
  });
});
