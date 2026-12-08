import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test, vi } from "vitest";
import { WelcomeLine, WelcomeScene } from "./WelcomeScene";

/* the QR's own file, mobile-qr.svg: as Vite serves it in tests and dev, or
   with its content hash in a build; never an inlined data URL */
const QR_FILE = /\/mobile-qr(-[\w-]+)?\.svg(\?no-inline)?$/;

describe("WelcomeScene and WelcomeLine", () => {
  test("renders the streetcar and its six in plain line art", () => {
    // Arrange + Act
    render(
      <>
        <WelcomeScene />
        <WelcomeLine />
      </>,
    );

    // Assert
    expect(screen.getByRole("img", { name: "Streetcar" })).toBeInTheDocument();
    expect(screen.getAllByTestId("line-person")).toHaveLength(6);
    for (const colour of screen.getAllByTestId("in-colour")) {
      expect(colour).toHaveStyle({ opacity: "0" });
    }
  });

  test("warmed up, the six take on their colours", () => {
    // Arrange
    const { rerender } = render(<WelcomeLine />);

    // Act
    rerender(<WelcomeLine warm />);

    // Assert
    const colours = screen.getAllByTestId("in-colour");
    expect(colours).toHaveLength(6);
    for (const colour of colours) {
      expect(colour).toHaveStyle({ opacity: "1" });
    }
  });
});

/* a window `px` wide, as matchMedia reports it */
function windowWidth(px) {
  window.matchMedia = vi.fn((query) => {
    const min = Number(query.match(/min-width:\s*(\d+)px/)?.[1] ?? Infinity);
    return { media: query, matches: px >= min, addEventListener() {}, removeEventListener() {} };
  });
}

function sceneAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <WelcomeScene />
    </MemoryRouter>,
  );
}

describe("WelcomeScene's Try us on mobile burst", () => {
  afterEach(() => {
    delete window.matchMedia;
  });

  test.each(["/start", "/sign-in"])("shows beside the card on %s at 1440 px wide", (path) => {
    // Arrange
    windowWidth(1440);

    // Act
    sceneAt(path);

    // Assert
    const burst = screen.getByTestId("mobile-qr");
    expect(burst).toBeInTheDocument();
    expect(screen.getByText("Try us on mobile.")).toHaveTextContent(/^Try us on mobile\.$/);
    expect(screen.getByRole("img", { name: /QR code/ }).getAttribute("src")).toMatch(QR_FILE);
  });

  test.each(["/start", "/sign-in"])("shows beside the headline on %s on the stacked page, 800 px wide", (path) => {
    // Arrange
    windowWidth(800);

    // Act
    sceneAt(path);

    // Assert
    expect(screen.getByTestId("mobile-qr")).toBeInTheDocument();
    expect(screen.getByText("Try us on mobile.")).toHaveTextContent(/^Try us on mobile\.$/);
    expect(screen.getByRole("img", { name: /QR code/ }).getAttribute("src")).toMatch(QR_FILE);
  });

  test.each(["/start", "/sign-in"])(
    "is absent on %s at 1024 px wide, where it could only stand under 150 px or over the headline",
    (path) => {
      // Arrange
      windowWidth(1024);

      // Act
      sceneAt(path);

      // Assert
      expect(screen.queryByTestId("mobile-qr")).not.toBeInTheDocument();
      expect(screen.getByRole("img", { name: "Streetcar" })).toBeInTheDocument();
    },
  );

  test.each(["/start", "/sign-in"])("is absent on %s at 600 px wide", (path) => {
    // Arrange
    windowWidth(600);

    // Act
    sceneAt(path);

    // Assert
    expect(screen.queryByTestId("mobile-qr")).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Streetcar" })).toBeInTheDocument();
  });

  test.each(["/create-account", "/student", "/advisor"])("is absent on %s", (path) => {
    // Arrange
    windowWidth(1440);

    // Act
    sceneAt(path);

    // Assert
    expect(screen.queryByTestId("mobile-qr")).not.toBeInTheDocument();
  });
});
