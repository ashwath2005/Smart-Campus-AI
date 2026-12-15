import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Menu,
  Search,
  Bell,
  ChevronRight,
  User,
  LogOut,
  CheckCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { ROLE_LABELS, ROLE_DEFAULT_REDIRECTS } from '../../constants/roles';
import { ROUTES } from '../../constants/routes';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import './shell.css';

const ROUTE_TITLES = {
  '/dashboard': 'Student Dashboard',
  '/attendance': 'Attendance',
  '/timetable': 'Timetable',
  '/assignments': 'Assignments',
  '/study-materials': 'Study Materials',
  '/internal-marks': 'Academic Performance',
  '/results': 'Semester Results',
  '/gate-pass': 'Digital Gate Pass',
  '/student/workflows': 'Leaves & OD',
  '/leave-approvals': 'Leave & OD Approvals',
  '/academic-predictor': 'Learning Intelligence',
  '/faculty': 'Faculty Dashboard',
  '/faculty-locator': 'Faculty Locator',
  '/hod': 'Department Overview',
  '/admin': 'Institutional Dashboard',
  '/admin/core-hub': 'Core Hub & Users',
  '/admin/timetable-generator': 'Timetable Generator',
  '/admin/data-import': 'Data Import',
  '/gate-pass-admin': 'Gate Pass Admin',
  '/warden/dashboard': 'Hostel Dashboard',
  '/warden/leaves': 'Leave & Gate Requests',
  '/warden/profile': 'Warden Profile',
  '/gate-security': 'QR Gate Scanner',
  '/guardian-gate-pass': 'Guardian Dashboard',
  '/ai-assistant': 'AI Copilot',
  '/campus-pulse': 'Campus Pulse',
  '/placements': 'Placements',
  '/events': 'Campus Events',
  '/calendar': 'Academic Calendar',
  '/forum': 'Campus Forum',
  '/notifications': 'Notifications',
  '/announcements': 'Announcements',
  '/profile': 'Profile & Settings',
};

export function Topbar({ onOpenMobile, onOpenPalette }) {
  const { user, logout } = useAuth();
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();
  const location = useLocation();
  const navigate = useNavigate();

  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    const handleClick = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const currentTitle =
    ROUTE_TITLES[location.pathname] ||
    (location.pathname.startsWith('/forum/') ? 'Forum Discussion' : 'Workspace');

  const homePath = ROLE_DEFAULT_REDIRECTS[user?.role] || ROUTES.STUDENT_DASHBOARD;

  return (
    <header className="shell-topbar">
      <div className="shell-topbar-left">
        <Button
          variant="ghost"
          size="icon"
          className="shell-mobile-trigger"
          onClick={onOpenMobile}
          aria-label="Open menu"
        >
          <Menu size={18} />
        </Button>

        <div className="shell-breadcrumbs">
          <Link to={homePath} className="shell-breadcrumb-root" style={{ color: 'var(--text-muted)' }}>
            Home
          </Link>
          <ChevronRight size={13} className="shell-breadcrumb-root" />
          <strong>{currentTitle}</strong>
        </div>
      </div>

      <div className="shell-topbar-right">
        <button type="button" className="shell-cmd-btn" onClick={onOpenPalette}>
          <Search size={14} />
          <span className="shell-cmd-label">Search...</span>
          <span className="shell-kbd">Ctrl K</span>
        </button>

        {/* Notifications */}
        <div className="shell-dropdown-wrap" ref={notifRef}>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setNotifOpen((v) => !v)}
            aria-label="Notifications"
            style={{ position: 'relative' }}
          >
            <Bell size={16} />
            {unreadCount > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: 'calc(50% - 10px)',
                  right: 'calc(50% - 10px)',
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: 'var(--brand-red)',
                }}
              />
            )}
          </Button>

          {notifOpen && (
            <div className="shell-dropdown">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 14px',
                  borderBottom: '1px solid var(--border-default)',
                }}
              >
                <span style={{ fontSize: 13, fontWeight: 600 }}>
                  Notifications {unreadCount > 0 && <Badge variant="red">{unreadCount}</Badge>}
                </span>
                {unreadCount > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={markAllAsRead}
                    icon={<CheckCheck size={13} />}
                  >
                    Mark all
                  </Button>
                )}
              </div>
              <div style={{ maxHeight: 280, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
                {notifications.length === 0 ? (
                  <div style={{ padding: 20, textAlign: 'center', fontSize: 12.5, color: 'var(--text-muted)' }}>
                    No notifications yet
                  </div>
                ) : (
                  notifications.slice(0, 6).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        if (!n.is_read) markAsRead(n.id);
                        setNotifOpen(false);
                        navigate(ROUTES.NOTIFICATIONS);
                      }}
                      style={{
                        flexShrink: 0,
                        width: '100%',
                        textAlign: 'left',
                        padding: '10px 14px',
                        borderBottom: '1px solid var(--border-subtle)',
                        background: n.is_read ? 'transparent' : 'var(--brand-red-soft)',
                      }}
                    >
                      <div style={{ fontSize: 12.5, fontWeight: 600 }}>{n.title}</div>
                      <div
                        className="scme-truncate"
                        style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}
                      >
                        {n.message}
                      </div>
                    </button>
                  ))
                )}
              </div>
              <div style={{ padding: '8px 14px', borderTop: '1px solid var(--border-default)' }}>
                <Button
                  variant="ghost"
                  size="sm"
                  style={{ width: '100%' }}
                  onClick={() => {
                    setNotifOpen(false);
                    navigate(ROUTES.NOTIFICATIONS);
                  }}
                >
                  View all notifications
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* User Menu */}
        <div className="shell-dropdown-wrap" ref={profileRef}>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setProfileOpen((v) => !v)}
            aria-label="User menu"
          >
            <User size={16} />
          </Button>
          {profileOpen && (
            <div className="shell-dropdown" style={{ width: 220 }}>
              <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-default)' }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{user?.name || 'User'}</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  {ROLE_LABELS[user?.role] || user?.role}
                </div>
              </div>
              <div style={{ padding: 6, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <Button
                  variant="ghost"
                  size="sm"
                  style={{ justifyContent: 'flex-start' }}
                  icon={<User size={14} />}
                  onClick={() => {
                    setProfileOpen(false);
                    navigate(ROUTES.PROFILE);
                  }}
                >
                  Profile &amp; Settings
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  style={{ justifyContent: 'flex-start', color: 'var(--brand-red)' }}
                  icon={<LogOut size={14} />}
                  onClick={logout}
                >
                  Sign Out
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
