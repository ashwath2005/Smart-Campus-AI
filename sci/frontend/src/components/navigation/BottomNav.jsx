import React from 'react';
import { NavLink } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getNavForRole } from '../../constants/navigation';
import { ROLE_DEFAULT_REDIRECTS } from '../../constants/roles';
import './shell.css';

const SHORT_LABELS = {
  'Core Hub & Users': 'Core Hub',
  'Timetable Generator': 'Timetable',
  'Gate Pass Admin': 'Gate Pass',
  'Gate Pass Oversight': 'Gate Pass',
  'Department Overview': 'Overview',
  'Hostel Dashboard': 'Hostel',
  'Leave & Gate Requests': 'Leaves',
  'QR Gate Scanner': 'Scanner',
  'Guardian Dashboard': 'Home',
  'Mark Attendance': 'Attendance',
  'Internal Marks': 'Marks',
};

export function BottomNav({ onOpenMore }) {
  const { user } = useAuth();
  const sections = getNavForRole(user?.role);
  const primaryItems = sections[0]?.items || [];
  const tabs = primaryItems.slice(0, 4);

  return (
    <nav className="shell-bottom-nav" aria-label="Mobile Navigation">
      {tabs.map((item) => {
        const Icon = item.icon;
        const label = SHORT_LABELS[item.label] || item.label;
        return (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === ROLE_DEFAULT_REDIRECTS[user?.role]}
            className={({ isActive }) =>
              `shell-bottom-item ${isActive ? 'shell-bottom-item--active' : ''}`
            }
          >
            <Icon size={20} />
            <span className="shell-bottom-label">{label}</span>
          </NavLink>
        );
      })}
      <button
        type="button"
        className="shell-bottom-item"
        onClick={onOpenMore}
        aria-label="More navigation"
      >
        <Menu size={20} />
        <span className="shell-bottom-label">More</span>
      </button>
    </nav>
  );
}
