import React, { useState, useEffect } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  LogOut,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { getNavForRole } from '../../constants/navigation';
import { ROLE_LABELS, ROLE_DEFAULT_REDIRECTS } from '../../constants/roles';
import { ROUTES } from '../../constants/routes';
import { Button } from '../ui/Button';
import './shell.css';

function NavItem({ item, end, collapsed, onNavigate, onHint }) {
  const Icon = item.icon;
  const reduceMotion = useReducedMotion();
  const showHint = collapsed
    ? (e) => {
        const box = e.currentTarget.getBoundingClientRect();
        onHint({ label: item.label, top: box.top + box.height / 2, left: box.right + 14 });
      }
    : undefined;
  const hideHint = () => onHint(null);

  return (
    <NavLink
      to={item.path}
      end={end}
      onClick={() => {
        hideHint();
        onNavigate?.();
      }}
      onMouseEnter={showHint}
      onMouseLeave={hideHint}
      onFocus={showHint}
      onBlur={hideHint}
      aria-label={collapsed ? item.label : undefined}
      className={({ isActive }) => `shell-nav-item ${isActive ? 'shell-nav-item--active' : ''}`}
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layoutId="shell-nav-pill"
              className="shell-nav-pill"
              transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 32 }}
            />
          )}
          <Icon size={18} className="shell-nav-icon" />
          {!collapsed && <span className="scme-truncate shell-nav-label">{item.label}</span>}
        </>
      )}
    </NavLink>
  );
}

export function Sidebar({ collapsed: railMode, onToggleCollapse, mobileOpen, onCloseMobile }) {
  // The mobile drawer always shows labels, whatever the desktop rail is set to.
  const collapsed = railMode && !mobileOpen;
  const [hint, setHint] = useState(null);
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const sections = getNavForRole(user?.role);
  const homePath = ROLE_DEFAULT_REDIRECTS[user?.role] || ROUTES.STUDENT_DASHBOARD;

  const hasActiveSecondary = sections.some(
    (s) => s.collapsible && s.items.some((it) => it.path === location.pathname)
  );
  const [moreOpen, setMoreOpen] = useState(hasActiveSecondary);

  useEffect(() => {
    if (hasActiveSecondary) setMoreOpen(true);
  }, [hasActiveSecondary]);

  const initials = (user?.name || user?.email || 'SC')
    .split(' ')
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      {mobileOpen && <div className="shell-mobile-backdrop" onClick={onCloseMobile} />}
      <aside
        className={`shell-sidebar ${collapsed ? 'shell-sidebar--collapsed' : ''} ${
          mobileOpen ? 'shell-sidebar--mobile-open' : ''
        }`}
      >
        {/* Brand Header */}
        <div className="shell-brand">
          <Link to={homePath} className="shell-brand-link" onClick={onCloseMobile}>
            <img src="/logo.png" alt="Smart Campus" className="shell-brand-logo" />
            {!collapsed && (
              <div className="shell-brand-text">
                <span className="shell-brand-name">Smart Campus</span>
              </div>
            )}
          </Link>
          <Button
            variant="ghost"
            size="icon"
            onClick={onToggleCollapse}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
          </Button>
        </div>

        {/* Role-Based Navigation */}
        <motion.nav layoutScroll className="shell-nav" aria-label="Primary Navigation" onScroll={() => setHint(null)}>
          {sections.map((section) => {
            if (section.collapsible) {
              return (
                <div key={section.category} className="shell-nav-more">
                  {!collapsed && (
                    <button
                      type="button"
                      className="shell-more-btn"
                      onClick={() => setMoreOpen((v) => !v)}
                      aria-expanded={moreOpen}
                    >
                      <span>{section.category}</span>
                      <ChevronDown
                        size={14}
                        style={{
                          transform: moreOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                          transition: 'transform var(--transition-fast)',
                        }}
                      />
                    </button>
                  )}
                  {(moreOpen || collapsed) && (
                    <div className="shell-nav-list">
                      {section.items.map((item) => (
                        <NavItem key={item.path} item={item} end={item.path === homePath} collapsed={collapsed} onNavigate={onCloseMobile} onHint={setHint} />
                      ))}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <div key={section.category} className="shell-nav-list">
                {section.items.map((item) => (
                  <NavItem key={item.path} item={item} end={item.path === homePath} collapsed={collapsed} onNavigate={onCloseMobile} onHint={setHint} />
                ))}
              </div>
            );
          })}
        </motion.nav>

        {/* Minimal Single-Row Footer */}
        <div className="shell-sidebar-footer">
          {collapsed ? (
            <div className="shell-footer-collapsed">
              <Link to={ROUTES.PROFILE} className="shell-avatar" title="Profile & Settings" aria-label="Profile & Settings">
                {initials}
              </Link>
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleTheme}
                title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                aria-label="Toggle theme"
              >
                {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={logout}
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut size={15} />
              </Button>
            </div>
          ) : (
            <div className="shell-footer-row">
              <Link
                to={ROUTES.PROFILE}
                onClick={onCloseMobile}
                className="shell-footer-user"
                title="Profile & Settings"
              >
                <div className="shell-avatar">{initials}</div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    className="scme-truncate"
                    style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}
                  >
                    {user?.name || 'Campus User'}
                  </div>
                  <div
                    className="scme-truncate"
                    style={{ fontSize: 11, color: 'var(--text-muted)' }}
                  >
                    {ROLE_LABELS[user?.role] || user?.role}
                  </div>
                </div>
              </Link>
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleTheme}
                title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                aria-label="Toggle theme"
              >
                {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={logout}
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut size={15} />
              </Button>
            </div>
          )}
        </div>
      </aside>
      {collapsed && hint && (
        <span className="shell-hint" style={{ top: hint.top, left: hint.left }} aria-hidden="true">
          {hint.label}
        </span>
      )}
    </>
  );
}
