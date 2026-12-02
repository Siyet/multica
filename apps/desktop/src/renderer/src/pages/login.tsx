import { LoginPage } from "@multica/views/auth";
import { DragStrip } from "@multica/views/platform";
import { MulticaIcon } from "@multica/ui/components/common/multica-icon";
import { Button } from "@multica/ui/components/ui/button";
import { Server } from "@multica/ui/icons";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@multica/ui/components/ui/dropdown-menu";
import { useT } from "@multica/views/i18n";
import { DesktopServerSwitcher } from "@/components/desktop-server-switcher";

export function DesktopLoginPage() {
  const { t } = useT("layout");
  const handleGoogleLogin = () => {
    // Ask main to mint a one-time nonce and open the web login page in the
    // default browser. The deep-link callback is accepted only with that nonce.
    void window.desktopAPI.startBrowserLogin();
  };

  return (
    <div className="relative flex h-screen flex-col">
      <DragStrip />
      <div className="absolute top-2 right-3 z-10 [-webkit-app-region:no-drag]">
        <DesktopServerSwitcher>
          {(menuItems) => (
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="ghost" size="sm" />}>
                <Server />
                {t(($) => $.server_switcher.servers)}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                {menuItems}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </DesktopServerSwitcher>
      </div>
      <LoginPage
        logo={<MulticaIcon mode="intro" size={48} />}
        onSuccess={() => {
          // Auth store update triggers AppContent re-render → shows DesktopShell.
          // Initial workspace navigation happens in routes.tsx via IndexRedirect.
        }}
        onGoogleLogin={handleGoogleLogin}
      />
    </div>
  );
}
