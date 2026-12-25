// @vitest-environment jsdom
import { it, expect, afterEach, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { App } from "../client/src/app";

import { Action } from "../client/src/details";
import { cache } from "../client/src/api";
import type { ReactNode } from "react";
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
afterEach(() => {
  cleanup();
  cache.clear();
  vi.unstubAllGlobals();
});
function mount(node: ReactNode) {
  render(
    <QueryClientProvider client={cache}>
      <MemoryRouter initialEntries={["/dashboard"]}>{node}</MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}
function mock(status = 200) {
  const fn = vi.fn(
    async () =>
      new Response(
        JSON.stringify({
          success: status === 200,
          data: { _id: "a" },
          error: { message: "Offline" },
        }),
        { status },
      ),
  );
  vi.stubGlobal("fetch", fn);
  return fn;
}

it("shows skeleton and retry when identity cannot load", async () => {
  mock(503);
  mount(<App />);
  expect(screen.getByLabelText("Loading")).toBeTruthy();
  expect(await screen.findByText("Retry")).toBeTruthy();
});
it("protects private routes and catches empty credentials", async () => {
  const fn = mock(401);
  const u = mount(<App />);
  await u.click(await screen.findByText("Log in"));
  expect(await screen.findByText("Use at least 10 characters")).toBeTruthy();
  expect(fn).toHaveBeenCalledTimes(1);
});
it("invalidates cached discovery after reserving", async () => {
  const fn = mock(),
    close = vi.fn();
  cache.setQueryData(["/donations/nearby"], { items: [] });
  const u = mount(<Action action="reserve" id="abc" close={close} />);
  await u.click(screen.getByText("Confirm"));
  await waitFor(() => expect(close).toHaveBeenCalled());
  expect(cache.getQueryState(["/donations/nearby"])?.isInvalidated).toBe(true);
  expect(fn).toHaveBeenCalledWith(
    "/api/v1/donations/abc/reserve",
    expect.objectContaining({ method: "POST" }),
  );
});
it("does not submit incomplete collection checks", async () => {
  const fn = mock();
  const u = mount(<Action action="verify" id="abc" close={vi.fn()} />);
  await u.click(screen.getByText("Confirm"));
  expect(fn).not.toHaveBeenCalled();
  for (const c of screen.getAllByRole("checkbox")) await u.click(c);
  await u.click(screen.getByText("Confirm"));
  await waitFor(() => expect(fn).toHaveBeenCalledTimes(1));
});
