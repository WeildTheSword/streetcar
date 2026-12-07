import { act, fireEvent, screen } from "@testing-library/react-native";
import * as SecureStore from "expo-secure-store";
import { STUDENT, renderApp } from "../testing/renderApp";

const KEY = "streetcar.schedule.morgan";
const entry = (code, meeting, extra = {}) => ({
  code,
  title: `${code} title`,
  credits: null,
  instructor: "Dr. Roux",
  meeting,
  ...extra,
});
const save = (...entries) => SecureStore.setItemAsync(KEY, JSON.stringify(entries));

describe("the schedule planner", () => {
  afterEach(async () => {
    await SecureStore.deleteItemAsync(KEY);
  });

  test("with nothing saved, says how to add a course", async () => {
    // Arrange and Act
    await renderApp({ session: STUDENT, url: "/student/schedule" });

    // Assert
    expect(await screen.findByText("Nothing saved yet. Heart a recommended course on the portal to plan it here.")).toBeOnTheScreen();
    expect(screen.getByText("Fall 2026")).toBeOnTheScreen();
  });

  test("a saved course is a block on the grid, labelled by day and time, with the credits total", async () => {
    // Arrange
    await save(entry("FINE 4170", "MW 3:30-4:45 pm", { credits: 3 }));

    // Act
    await renderApp({ session: STUDENT, url: "/student/schedule" });
    await screen.findByTestId("week-grid");

    // Assert
    expect(screen.getByLabelText("FINE 4170, Monday, 3:30 pm to 4:45 pm")).toBeOnTheScreen();
    expect(screen.getByLabelText("FINE 4170, Wednesday, 3:30 pm to 4:45 pm")).toBeOnTheScreen();
    expect(screen.getByText("Fall 2026 · 3 credits")).toBeOnTheScreen();
    expect(screen.queryByText("Time conflict")).toBeNull();
  });

  test("two overlapping saved courses show the conflict notice", async () => {
    // Arrange
    await save(entry("FINE 4170", "MW 3:30-4:45 pm"), entry("ECON 3000", "MW 4:00-5:15 pm"));

    // Act
    await renderApp({ session: STUDENT, url: "/student/schedule" });
    await screen.findByTestId("week-grid");

    // Assert
    expect(screen.getByText("Time conflict")).toBeOnTheScreen();
    expect(screen.getByText("FINE 4170 overlaps ECON 3000")).toBeOnTheScreen();
  });

  test("a course with no readable time is listed as to be announced and left off the grid", async () => {
    // Arrange
    await save(entry("FINE 4999", "Arranged"));

    // Act
    await renderApp({ session: STUDENT, url: "/student/schedule" });
    await screen.findByTestId("week-grid");

    // Assert
    expect(screen.getByText("Dr. Roux · Time to be announced")).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^FINE 4999, /)).toBeNull();
  });

  test("the heart takes a course off the schedule", async () => {
    // Arrange
    await save(entry("FINE 4170", "MW 3:30-4:45 pm"));
    await renderApp({ session: STUDENT, url: "/student/schedule" });
    const heart = await screen.findByRole("togglebutton", { name: "Remove FINE 4170 from your schedule" });

    // Act
    await act(async () => fireEvent.press(heart));

    // Assert
    expect(screen.getByText(/^Nothing saved yet/)).toBeOnTheScreen();
    expect(JSON.parse(await SecureStore.getItemAsync(KEY))).toEqual([]);
  });

  test("an older list of bare course codes is ignored rather than crashing", async () => {
    // Arrange
    await SecureStore.setItemAsync(KEY, JSON.stringify(["FINE 4170", null, 7]));

    // Act
    await renderApp({ session: STUDENT, url: "/student/schedule" });

    // Assert
    expect(await screen.findByText(/^Nothing saved yet/)).toBeOnTheScreen();
  });
});
