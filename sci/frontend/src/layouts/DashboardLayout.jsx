import React, { useState, useCallback } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from '../components/navigation/Sidebar';
import { Topbar } from '../components/navigation/Topbar';
import { CommandPalette } from '../components/navigation/CommandPalette';
import { BottomNav } from '../components/navigation/BottomNav';
import '../components/navigation/shell.css';

export function DashboardLayout() {
  const [collapsed, setCollapsed] = useState(true);
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const handlePalette = useCallback((val) => {
    if (val === 'toggle') {
      setPaletteOpen((v) => !v);
    } else {
      setPaletteOpen(Boolean(val));
    }
  }, []);

  return (
    <div className="shell-root">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((v) => !v)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className={`shell-main ${collapsed ? 'shell-main--collapsed' : ''}`}>
        <Topbar
          onOpenMobile={() => setMobileOpen(true)}
          onOpenPalette={() => setPaletteOpen(true)}
        />
        <main key={pathname} className="shell-content">
          <Outlet />
        </main>
      </div>

      <BottomNav onOpenMore={() => setMobileOpen(true)} />
      <CommandPalette open={paletteOpen} onClose={handlePalette} />
    </div>
  );
}
