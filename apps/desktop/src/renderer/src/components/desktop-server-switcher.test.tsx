import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@multica/core/i18n/react";
import { RESOURCES } from "@multica/views/locales";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@multica/ui/components/ui/dropdown-menu";
import { DesktopServerSwitcher } from "./desktop-server-switcher";

function renderSwitcher() {
  const listServers = vi.fn().mockResolvedValue([
    { id: "", name: "Personal", apiUrl: "https://personal.example.test", current: true },
    { id: "team", name: "Team", apiUrl: "https://team.example.test", current: false },
  ]);
  const openServer = vi.fn().mockResolvedValue(true);
  const addServer = vi.fn();
  vi.stubGlobal("desktopAPI", { listServers, openServer, addServer });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <I18nProvider resources={RESOURCES} locale="en">
        <DesktopServerSwitcher>
          {(items) => (
            <DropdownMenu>
              <DropdownMenuTrigger>Switch workspace</DropdownMenuTrigger>
              <DropdownMenuContent>{items}</DropdownMenuContent>
            </DropdownMenu>
          )}
        </DesktopServerSwitcher>
      </I18nProvider>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Switch workspace" }));
  return { openServer, addServer };
}

afterEach(() => vi.unstubAllGlobals());

describe("desktop servers in the workspace menu", () => {
  it("marks the current server and opens another by its local profile id", async () => {
    const { openServer } = renderSwitcher();
    expect(await screen.findByRole("menuitem", { name: /Personal/ })).toHaveAttribute("aria-current", "true");
    fireEvent.click(screen.getByRole("menuitem", { name: /^Team/ }));
    expect(openServer).toHaveBeenCalledWith("team");
  });

  it("keeps the form on failure and opens the newly saved server on success", async () => {
    const { openServer, addServer } = renderSwitcher();
    addServer.mockResolvedValueOnce({ ok: false, reason: "duplicate" });
    addServer.mockResolvedValueOnce({ ok: true, id: "new-team" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Add server" }));
    const address = await screen.findByRole("textbox", { name: "Server URL" });
    fireEvent.change(screen.getByRole("textbox", { name: "Server name" }), { target: { value: "New team" } });
    fireEvent.change(address, { target: { value: "https://team.example.test" } });
    fireEvent.click(screen.getByRole("button", { name: "Add server" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("This server is already listed");
    expect(address).toHaveValue("https://team.example.test");
    expect(openServer).not.toHaveBeenCalled();
    fireEvent.change(address, { target: { value: "https://new-team.example.test" } });
    fireEvent.click(screen.getByRole("button", { name: "Add server" }));
    await waitFor(() => expect(openServer).toHaveBeenCalledWith("new-team"));
    expect(addServer).toHaveBeenLastCalledWith(expect.objectContaining({
      name: "New team", apiUrl: "https://new-team.example.test",
    }));
  });
});
