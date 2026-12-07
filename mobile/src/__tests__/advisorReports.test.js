import { countLine } from "../components/advisor/AdvisorReportsPage";

describe("the Reports activity line", () => {
  test("uses the singular for exactly one", () => {
    // Arrange
    const row = { submissions: 1, applications: 1, offers: 1, appointments: 1, conversations: 1 };

    // Act
    const line = countLine(row);

    // Assert
    expect(line).toBe("1 submission · 1 application · 1 offer · 1 appointment · 1 conversation");
  });

  test("uses the plural for zero and for several", () => {
    // Arrange
    const row = { submissions: 0, applications: 2, offers: 0, appointments: 3, conversations: 1 };

    // Act
    const line = countLine(row);

    // Assert
    expect(line).toBe("0 submissions · 2 applications · 0 offers · 3 appointments · 1 conversation");
  });
});
