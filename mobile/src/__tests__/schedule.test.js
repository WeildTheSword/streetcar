import { act, fireEvent, screen } from "@testing-library/react-native";
import * as SecureStore from "expo-secure-store";
import { STUDENT, json, mockApi, renderApp } from "../testing/renderApp";

const KEY = "streetcar.schedule.morgan";
const course = (code, meeting, extra = {}) => ({
  code,
  title: `${code} title`,
  why: "Fits.",
  instructor: "Dr. Roux",
  meeting,
  fit: "A",
  ...extra,
});
const portal = (courses) => ({ id: "morgan", targetRole: "Banker", matchPercent: 80, courses });

describe("the schedule planner", () => {
  afterEach(async () => {
    await SecureStore.deleteItemAsync(KEY);
  });

  test("with nothing saved, says how to add a course", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(portal([course("FINE 4170", "MW 3:30-4:45 pm")])) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/schedule" });

    // Assert
    expect(await screen.findByText("Nothing saved yet. Heart a recommended course on the portal to plan it here.")).toBeOnTheScreen();
    expect(screen.getByText("Fall 2026")).toBeOnTheScreen();
  });

  test("a saved course is a block on the grid, labelled by day and time, with the credits total", async () => {
    // Arrange
    await SecureStore.setItemAsync(KEY, JSON.stringify(["FINE 4170"]));
    mockApi({ "GET /students/morgan": json(portal([course("FINE 4170", "MW 3:30-4:45 pm", { credits: 3 })])) });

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
    await SecureStore.setItemAsync(KEY, JSON.stringify(["FINE 4170", "ECON 3000"]));
    mockApi({
      "GET /students/morgan": json(portal([course("FINE 4170", "MW 3:30-4:45 pm"), course("ECON 3000", "MW 4:00-5:15 pm")])),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student/schedule" });
    await screen.findByTestId("week-grid");

    // Assert
    expect(screen.getByText("Time conflict")).toBeOnTheScreen();
    expect(screen.getByText("FINE 4170 overlaps ECON 3000")).toBeOnTheScreen();
  });

  test("a course with no readable time is listed as to be announced and left off the grid", async () => {
    // Arrange
    await SecureStore.setItemAsync(KEY, JSON.stringify(["FINE 4999"]));
    mockApi({ "GET /students/morgan": json(portal([course("FINE 4999", "Arranged")])) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/schedule" });
    await screen.findByTestId("week-grid");

    // Assert
    expect(screen.getByText("Dr. Roux · Time to be announced")).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^FINE 4999, /)).toBeNull();
  });

  test("the heart takes a course off the schedule", async () => {
    // Arrange
    await SecureStore.setItemAsync(KEY, JSON.stringify(["FINE 4170"]));
    mockApi({ "GET /students/morgan": json(portal([course("FINE 4170", "MW 3:30-4:45 pm")])) });
    await renderApp({ session: STUDENT, url: "/student/schedule" });
    const heart = await screen.findByRole("togglebutton", { name: "Remove FINE 4170 from your schedule" });

    // Act
    await act(async () => fireEvent.press(heart));

    // Assert
    expect(screen.getByText(/^Nothing saved yet/)).toBeOnTheScreen();
    expect(JSON.parse(await SecureStore.getItemAsync(KEY))).toEqual([]);
  });
});
