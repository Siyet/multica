export const LIST_DESKTOP_SERVERS = "desktop-servers:list";
export const OPEN_DESKTOP_SERVER = "desktop-servers:open";
export const ADD_DESKTOP_SERVER = "desktop-servers:add";

export type DesktopServerEntry = {
  id: string;
  name: string;
  apiUrl: string;
  current: boolean;
};

export type NewDesktopServer = {
  name: string;
  apiUrl: string;
  appUrl?: string;
  wsUrl?: string;
};

export type AddDesktopServerResult =
  | { ok: true; id: string }
  | { ok: false; reason: "invalid_name" | "invalid_url" | "duplicate" | "save_failed" };
