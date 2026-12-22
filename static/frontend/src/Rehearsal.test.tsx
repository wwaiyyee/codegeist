import { render, screen, fireEvent } from "@testing-library/react";
import { Rehearsal, compare } from "./Rehearsal";
test("selects two generations manually and restores the original demo parent", () => {
  render(<Rehearsal />);
  fireEvent.click(screen.getByText(/Synthetic rehearsal/));
  expect(compare([0]).find((x) => x.reason)?.verify).toBeNull();
  expect(screen.queryByText(/Approve demo parent · Any test/)).toBeNull();
  for (const name of ["Unfinished tests", "Missing recovery"])
    fireEvent.click(screen.getByText("Approve demo parent · " + name));
  expect(screen.getByText("Demo generation 2")).toBeTruthy();
  for (const generation of [1, 0]) {
    fireEvent.click(screen.getByText("Roll back demo parent"));
    expect(screen.getByText("Demo generation " + generation)).toBeTruthy();
  }
  expect(screen.getByLabelText("Demo history").children.length).toBe(4);
});
