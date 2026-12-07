import { fireEvent, render, screen } from "@testing-library/react-native";
import * as WebBrowser from "expo-web-browser";
import { RmpLine } from "../components/RmpLine";

const RATING = { score: 4.4, count: 5, difficulty: 2.4, wouldTakeAgain: 83, url: "https://www.ratemyprofessors.com/professor/3094183" };

describe("a professor's RateMyProfessors line", () => {
  test("shows the score, the number of ratings and the difficulty, and opens the RMP page", async () => {
    // Arrange
    const open = jest.spyOn(WebBrowser, "openBrowserAsync").mockResolvedValue({ type: "opened" });
    await render(<RmpLine rating={RATING} instructor="Mark M McNabb" />);

    // Act
    fireEvent.press(screen.getByRole("link", { name: "Rate My Professors: 4.4 out of 5 from 5 ratings for Mark M McNabb" }));

    // Assert
    expect(screen.getByText("4.4 RMP · 5 ratings · difficulty 2.4")).toBeOnTheScreen();
    expect(open).toHaveBeenCalledWith(RATING.url);
  });

  test("says so when there is no rating, rather than guess", async () => {
    // Arrange, Act
    await render(<RmpLine rating={null} instructor="C. Edward Fee" />);

    // Assert
    expect(screen.getByText("No RMP rating")).toBeOnTheScreen();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
