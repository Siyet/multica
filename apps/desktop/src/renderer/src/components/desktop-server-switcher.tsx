import { useState, type FormEvent, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Plus, Server } from "@multica/ui/icons";
import { Button } from "@multica/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@multica/ui/components/ui/dialog";
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
} from "@multica/ui/components/ui/dropdown-menu";
import { Input } from "@multica/ui/components/ui/input";
import { useT } from "@multica/views/i18n";
import { toast } from "sonner";
import type { AddDesktopServerResult } from "../../../shared/desktop-server-ipc";

const serverListKey = ["desktop-server-list"] as const;

function ServerMenuItems({ onAdd }: { onAdd: () => void }) {
  const { t } = useT("layout");
  const { data: servers = [] } = useQuery({
    queryKey: serverListKey,
    queryFn: () => window.desktopAPI.listServers(),
  });
  async function openServer(id: string) {
    const opened = await window.desktopAPI.openServer(id).catch(() => false);
    if (!opened) toast.error(t(($) => $.server_switcher.open_failed));
  }

  return (
    <DropdownMenuGroup className="max-h-56 overflow-y-auto">
      <DropdownMenuLabel className="text-caption text-muted-foreground">
        {t(($) => $.server_switcher.servers)}
      </DropdownMenuLabel>
      {servers.map(({ id, name, apiUrl, current }) => (
        <DropdownMenuItem
          key={id}
          aria-current={current || undefined}
          onClick={() => { if (!current) void openServer(id); }}
        >
          <Server />
          <span className="min-w-0 flex-1">
            <span className="block truncate">{name}</span>
            {new URL(apiUrl).host !== name && (
              <span className="block truncate text-caption text-muted-foreground">
                {new URL(apiUrl).host}
              </span>
            )}
          </span>
          {current && <Check />}
        </DropdownMenuItem>
      ))}
      <DropdownMenuItem onClick={onAdd}>
        <Plus />
        {t(($) => $.server_switcher.add)}
      </DropdownMenuItem>
    </DropdownMenuGroup>
  );
}

type AddServerError = Extract<AddDesktopServerResult, { ok: false }>["reason"];

export function DesktopServerSwitcher({ children }: { children: (menuItems: ReactNode) => ReactNode }) {
  const { t } = useT("layout");
  const { t: common } = useT("common");
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<AddServerError | null>(null);

  async function addServer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const fields = new FormData(event.currentTarget);
    const get = (name: string) => String(fields.get(name) ?? "").trim();
    setSaving(true);
    setError(null);
    try {
      const result = await window.desktopAPI.addServer({
        name: get("name"),
        apiUrl: get("apiUrl"),
        appUrl: get("appUrl") || undefined,
        wsUrl: get("wsUrl") || undefined,
      });
      if (!result.ok) {
        setError(result.reason);
        return;
      }
      void queryClient.invalidateQueries({ queryKey: serverListKey });
      setOpen(false);
      const opened = await window.desktopAPI.openServer(result.id).catch(() => false);
      if (!opened) toast.error(t(($) => $.server_switcher.open_failed));
    } catch {
      setError("save_failed");
    } finally {
      setSaving(false);
    }
  }

  const errors = {
    invalid_name: t(($) => $.server_switcher.invalid_name),
    invalid_url: t(($) => $.server_switcher.invalid_url),
    duplicate: t(($) => $.server_switcher.duplicate),
    save_failed: t(($) => $.server_switcher.save_failed),
  };

  return (
    <>
      {children(<ServerMenuItems onAdd={() => { setError(null); setOpen(true); }} />)}
      <Dialog open={open} onOpenChange={(value) => { if (!saving) setOpen(value); }}>
        <DialogContent showCloseButton={!saving}>
          <DialogHeader>
            <DialogTitle>{t(($) => $.server_switcher.add)}</DialogTitle>
          </DialogHeader>
          <form onSubmit={addServer} className="grid gap-3">
            <label className="grid gap-1.5">
              {t(($) => $.server_switcher.name)}
              <Input name="name" required maxLength={80} disabled={saving} />
            </label>
            <label className="grid gap-1.5">
              {t(($) => $.server_switcher.address)}
              <Input
                name="apiUrl"
                type="url"
                placeholder="https://multica.example.com"
                autoCapitalize="none"
                spellCheck={false}
                required
                disabled={saving}
              />
            </label>
            <details>
              <summary className="cursor-pointer text-muted-foreground">{t(($) => $.server_switcher.advanced)}</summary>
              <div className="mt-2 grid gap-3">
                <label className="grid gap-1.5">
                  {t(($) => $.server_switcher.app_address)}
                  <Input name="appUrl" type="url" autoCapitalize="none" spellCheck={false} disabled={saving} />
                </label>
                <label className="grid gap-1.5">
                  {t(($) => $.server_switcher.ws_address)}
                  <Input name="wsUrl" type="url" autoCapitalize="none" spellCheck={false} disabled={saving} />
                </label>
              </div>
            </details>
            {error && <p role="alert" className="text-destructive">{errors[error]}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving}>
                {common(($) => $.cancel)}
              </Button>
              <Button type="submit" disabled={saving} aria-busy={saving}>
                {t(($) => $.server_switcher.add)}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
