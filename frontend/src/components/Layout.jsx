import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { NotificationProvider } from '../context/NotificationContext';
import { LayoutProvider, useLayout } from '../context/LayoutContext';
import { useAuth } from '../context/AuthContext';
import { useOrgSettings } from '../context/OrgSettingsContext';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import CommandPalette from './CommandPalette';
import BrandLogoOnboarding from './auth/BrandLogoOnboarding';
import PexAiAgentSheet from './pexai/PexAiAgentSheet';
import { clearBrandLogoSetupPending, isBrandLogoSetupPending } from '../utils/brandLogoSetup';

function LayoutShell() {
  const { sidebarOpen, pexAiOpen } = useLayout();
  const { isSuperAdmin } = useAuth();
  const org = useOrgSettings();
  const [showBrandLogoSetup, setShowBrandLogoSetup] = useState(false);

  useEffect(() => {
    if (!isSuperAdmin || !isBrandLogoSetupPending()) {
      setShowBrandLogoSetup(false);
      return;
    }
    if (org?.loading) return;
    if (org?.logoUrl) {
      clearBrandLogoSetupPending();
      setShowBrandLogoSetup(false);
      return;
    }
    setShowBrandLogoSetup(true);
  }, [isSuperAdmin, org?.loading, org?.logoUrl]);

  return (
    <div className={`min-h-screen min-h-[100dvh] bg-app flex${pexAiOpen ? ' pex-ai-dock-open' : ''}`}>
      <Sidebar />
      <div
        className={`flex-1 flex flex-col min-w-0 w-full transition-[margin] duration-300 ease-out ${
          sidebarOpen ? 'lg:ml-64' : 'lg:ml-14'
        }${pexAiOpen ? ' pex-ai-dock-shift' : ''}`}
      >
        <Navbar />
        <main className="flex-1 p-4 sm:p-5 lg:p-6 page-enter w-full min-w-0 overflow-x-hidden">
          <div className="w-full min-w-0">
            <Outlet />
          </div>
        </main>
      </div>
      <PexAiAgentSheet />
      <BrandLogoOnboarding open={showBrandLogoSetup} onDone={() => setShowBrandLogoSetup(false)} />
    </div>
  );
}

export default function Layout() {
  return (
    <LayoutProvider>
      <NotificationProvider>
        <CommandPalette />
        <LayoutShell />
      </NotificationProvider>
    </LayoutProvider>
  );
}
