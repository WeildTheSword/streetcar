import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test, vi } from "vitest";
import { MOBILE_APP_URL, MobileQr } from "./MobileQr";

/* the QR's own file, mobile-qr.svg: as Vite serves it in tests and dev, or
   with its content hash in a build; never an inlined data URL */
const QR_FILE = /\/mobile-qr(-[\w-]+)?\.svg(\?no-inline)?$/;

/* A window `px` wide: matchMedia answers min-width queries against it, and
   `resize` changes it and tells whoever is listening. */
function windowWidth(px) {
  let width = px;
  const listeners = new Set();
  window.matchMedia = vi.fn((query) => {
    const min = Number(query.match(/min-width:\s*(\d+)px/)?.[1] ?? Infinity);
    return {
      media: query,
      get matches() {
        return width >= min;
      },
      addEventListener: (_, fn) => listeners.add(fn),
      removeEventListener: (_, fn) => listeners.delete(fn),
    };
  });
  return {
    resize(next) {
      width = next;
      listeners.forEach((fn) => fn());
    },
  };
}

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <MobileQr />
    </MemoryRouter>,
  );
}

describe("MobileQr", () => {
  afterEach(() => {
    delete window.matchMedia;
  });

  test("the link it points at is the placeholder phone app address", () => {
    // Arrange + Act: the constant itself

    // Assert
    expect(MOBILE_APP_URL).toBe("https://streetcar-nola.vercel.app/mobile");
  });

  test("renders the burst with its line and the QR on the welcome page", () => {
    // Arrange
    windowWidth(1440);

    // Act
    renderAt("/start");

    // Assert
    const burst = screen.getByTestId("mobile-qr");
    expect(burst).toHaveTextContent("Phone app");
    expect(screen.getByText("Try us on mobile.")).toBeInTheDocument();
    expect(screen.getByText("Scan with your camera.")).toBeInTheDocument();
    const qr = screen.getByRole("img", { name: /QR code/ });
    expect(qr.getAttribute("src")).toMatch(QR_FILE);
  });

  test("closing it takes it off the page", () => {
    // Arrange
    windowWidth(1440);
    renderAt("/sign-in");

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    // Assert
    expect(screen.queryByTestId("mobile-qr")).not.toBeInTheDocument();
  });

  test("goes when the window narrows under 768 px and comes back when it widens", () => {
    // Arrange
    const screenSize = windowWidth(800);
    renderAt("/start");

    // Act
    act(() => screenSize.resize(767));

    // Assert
    expect(screen.queryByTestId("mobile-qr")).not.toBeInTheDocument();

    // Act
    act(() => screenSize.resize(768));

    // Assert
    expect(screen.getByTestId("mobile-qr")).toBeInTheDocument();
  });

  test.each([
    [767, false],
    [768, true],
    [921, true],
    [922, false],
    [1024, false],
    [1359, false],
    [1360, true],
    [1920, true],
  ])("at %i px wide it shows: %s (never smaller than 150 px, never over the headline or card)", (px, shown) => {
    // Arrange
    windowWidth(px);

    // Act
    renderAt("/start");

    // Assert
    expect(Boolean(screen.queryByTestId("mobile-qr"))).toBe(shown);
  });

  test("hides when the window widens into the two column page before 1360 px, and returns at 1360", () => {
    // Arrange
    const screenSize = windowWidth(900);
    renderAt("/sign-in");

    // Act
    act(() => screenSize.resize(1280));

    // Assert
    expect(screen.queryByTestId("mobile-qr")).not.toBeInTheDocument();

    // Act
    act(() => screenSize.resize(1360));

    // Assert
    expect(screen.getByTestId("mobile-qr")).toBeInTheDocument();
  });

  test.each(["/create-account", "/student", "/messages"])("is not shown on %s", (path) => {
    // Arrange
    windowWidth(1440);

    // Act
    renderAt(path);

    // Assert
    expect(screen.queryByTestId("mobile-qr")).not.toBeInTheDocument();
  });

  test("outside a router it shows nothing", () => {
    // Arrange
    windowWidth(1440);

    // Act
    render(<MobileQr />);

    // Assert
    expect(screen.queryByTestId("mobile-qr")).not.toBeInTheDocument();
  });

  test("with no matchMedia (an old browser or a test) it stays hidden", () => {
    // Arrange: no window.matchMedia

    // Act
    renderAt("/start");

    // Assert
    expect(screen.queryByTestId("mobile-qr")).not.toBeInTheDocument();
  });
});
