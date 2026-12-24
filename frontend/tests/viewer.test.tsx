// @vitest-environment jsdom
import { it, expect, afterEach, vi } from "vitest";
import { cleanup, render, fireEvent, screen } from "@testing-library/react";
import { validate } from "../src/api";
import { useSession } from "../src/session";
import { Language, translate } from "../src/i18n";
import { Viewer } from "../src/Viewer";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function Example() {
  const session = useSession();
  return <Viewer session={session} demos={[]} explain={false} />;
}
it.each(["fr", "en"] as const)(
  "provides all navigation and view labels in %s",
  (lang) => {
    expect(translate(lang, "nav").split(";")).toHaveLength(7);
    render(
      <Language.Provider value={lang}>
        <Example />
      </Language.Provider>,
    );
    for (const name of translate(lang, "views").split(";")) {
      const b = screen.getByRole("button", { name });
      fireEvent.click(b);
      expect(b.getAttribute("aria-pressed")).toBe("true");
    }
  },
);
it("rejects empty, oversized and unsupported inputs", () => {
  for (const f of [
    new File([], "x.jpg"),
    new File(["x"], "x.svg"),
    new File([new Uint8Array(15728641)], "x.png"),
  ])
    expect(() => validate(f)).toThrow("invalid");
  expect(validate(new File(["x"], "x.JPEG"))).toBe("jpeg");
});
it("resets zoom when changing views", () => {
  render(<Example />);
  fireEvent.click(screen.getByRole("button", { name: /\+$/ }));
  expect(screen.getByText("150%")).toBeTruthy();
  fireEvent.click(screen.getByText("Comparer"));
  expect(screen.getByText("100%")).toBeTruthy();
});
