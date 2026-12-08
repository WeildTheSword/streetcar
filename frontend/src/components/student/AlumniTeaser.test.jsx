import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { AlumniTeaser } from "./AlumniTeaser";
import { fetchMyAlumni } from "@/services/studentService";

vi.mock("@/services/studentService");

const alum = (id, name, gradYear, currentRole) => ({ id, name, gradYear, currentRole, school: "Freeman", city: "New York", character: null });

const ALUMNI = [
  alum(1, "Rahul Patel", 2023, "SWE-III · Anthropic"),
  alum(2, "Sarah Goldberg", 2020, "Associate · McKinsey Health"),
  alum(3, "James Whitfield", 2022, "Senior Manager · KPMG M&A"),
  alum(4, "Anna Chen", 2022, "VP, Investment Banking · Goldman Sachs"),
  alum(5, "David Chen", 2020, "JPMorgan M&A"),
];

const renderTeaser = async () => {
  render(
    <MemoryRouter initialEntries={["/student"]}>
      <Routes>
        <Route path="/student" element={<AlumniTeaser />} />
        <Route path="/messages/alumni" element={<p>Alumni Center page</p>} />
      </Routes>
    </MemoryRouter>,
  );
  await act(async () => {});
};

describe("AlumniTeaser", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  test("renders the magnolia strip with the Tulane grads line and three alumni faces", async () => {
    // Arrange
    fetchMyAlumni.mockResolvedValue(ALUMNI);

    // Act
    await renderTeaser();

    // Assert
    const strip = screen.getByRole("region", { name: "Alumni Center" });
    expect(strip).toHaveTextContent("Meet the Tulane grads already doing the job you want.");
    expect(within(strip).getAllByTestId("magnolia")).not.toHaveLength(0);
    const faces = within(strip).getAllByRole("listitem");
    expect(faces).toHaveLength(3);
    expect(faces[0]).toHaveTextContent("Rahul Patel '23");
    expect(faces[0]).toHaveTextContent("SWE-III · Anthropic");
    expect(within(faces[0]).getByRole("img", { name: "Rahul Patel" })).toBeInTheDocument();
    expect(within(strip).getByRole("link", { name: "Open the Alumni Center" })).toHaveAttribute("href", "/messages/alumni");
  });

  test("Open the Alumni Center goes to Messages, Alumni", async () => {
    // Arrange
    fetchMyAlumni.mockResolvedValue(ALUMNI);
    await renderTeaser();

    // Act
    fireEvent.click(screen.getByRole("link", { name: "Open the Alumni Center" }));

    // Assert
    expect(screen.getByText("Alumni Center page")).toBeInTheDocument();
  });

  test("when the alumni cannot be read the strip stays, without faces", async () => {
    // Arrange
    fetchMyAlumni.mockRejectedValue(new Error("Unable to load alumni. Please try again."));

    // Act
    await renderTeaser();

    // Assert
    expect(screen.getByRole("link", { name: "Open the Alumni Center" })).toBeInTheDocument();
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });
});
