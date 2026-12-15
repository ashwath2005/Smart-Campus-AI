import {
  LayoutDashboard,
  CalendarDays,
  CheckSquare,
  BookOpen,
  FileText,
  Brain,
  Award,
  Briefcase,
  QrCode,
  Sparkles,
  Activity,
  Users,
  Building2,
  Database,
  ShieldCheck,
  MapPin,
  MessageSquare,
  UserCheck,
  Clock,
  AlertTriangle,
  BarChart3,
} from 'lucide-react';
import { ROLES } from './roles';
import { ROUTES } from './routes';

export const ROLE_NAV_CONFIG = {
  [ROLES.STUDENT]: [
    {
      category: 'Menu',
      items: [
        { label: 'Dashboard', path: ROUTES.STUDENT_DASHBOARD, icon: LayoutDashboard },
        { label: 'Attendance', path: ROUTES.ATTENDANCE, icon: CheckSquare },
        { label: 'Timetable', path: ROUTES.TIMETABLE, icon: Clock },
        { label: 'Assignments', path: ROUTES.ASSIGNMENTS, icon: FileText },
        { label: 'Performance', path: ROUTES.INTERNAL_MARKS, icon: BarChart3 },
        { label: 'Gate Pass', path: ROUTES.GATE_PASS, icon: QrCode },
        { label: 'AI Copilot', path: ROUTES.AI_ASSISTANT, icon: Sparkles },
      ],
    },
    {
      category: 'More',
      collapsible: true,
      items: [
        { label: 'Study Materials', path: ROUTES.STUDY_MATERIALS, icon: BookOpen },
        { label: 'Learning Intelligence', path: ROUTES.ACADEMIC_PREDICTOR, icon: Brain },
        { label: 'Placements', path: ROUTES.PLACEMENTS, icon: Briefcase },
        { label: 'Campus Pulse', path: ROUTES.CAMPUS_PULSE, icon: Activity },
        { label: 'Leaves & OD', path: ROUTES.STUDENT_WORKFLOWS, icon: UserCheck },
        { label: 'Academic Calendar', path: ROUTES.ACADEMIC_CALENDAR, icon: CalendarDays },
        { label: 'Events & Forum', path: ROUTES.EVENTS, icon: MessageSquare },
      ],
    },
  ],

  [ROLES.FACULTY]: [
    {
      category: 'Menu',
      items: [
        { label: 'Dashboard', path: ROUTES.FACULTY_DASHBOARD, icon: LayoutDashboard },
        { label: 'Mark Attendance', path: ROUTES.FACULTY_MARK_ATTENDANCE, icon: CheckSquare },
        { label: 'Timetable', path: ROUTES.TIMETABLE, icon: Clock },
        { label: 'Assignments', path: ROUTES.ASSIGNMENTS, icon: FileText },
        { label: 'Leave Approvals', path: ROUTES.LEAVE_APPROVALS, icon: UserCheck },
        { label: 'Internal Marks', path: ROUTES.FACULTY_MARKS_ENTRY, icon: Award },
        { label: 'AI Copilot', path: ROUTES.AI_ASSISTANT, icon: Sparkles },
      ],
    },
    {
      category: 'More',
      collapsible: true,
      items: [
        { label: 'Study Materials', path: ROUTES.STUDY_MATERIALS, icon: BookOpen },
        { label: 'Campus Pulse', path: ROUTES.CAMPUS_PULSE, icon: Activity },
        { label: 'Faculty Locator', path: ROUTES.FACULTY_LOCATOR, icon: MapPin },
        { label: 'Events & Notices', path: ROUTES.EVENTS, icon: CalendarDays },
        { label: 'Forum', path: ROUTES.FORUM, icon: MessageSquare },
      ],
    },
  ],

  [ROLES.HOD]: [
    {
      category: 'Menu',
      items: [
        { label: 'Department Overview', path: ROUTES.HOD_DASHBOARD, icon: LayoutDashboard },
        { label: 'Timetable Generator', path: ROUTES.ADMIN_TIMETABLE_GENERATOR, icon: Clock },
        { label: 'Faculty Locator', path: ROUTES.FACULTY_LOCATOR, icon: MapPin },
        { label: 'Core Hub', path: ROUTES.ADMIN_CORE_HUB, icon: Building2 },
        { label: 'Gate Pass Oversight', path: ROUTES.GATE_PASS_ADMIN, icon: QrCode },
        { label: 'Leave Approvals', path: ROUTES.LEAVE_APPROVALS, icon: UserCheck },
        { label: 'AI Copilot', path: ROUTES.AI_ASSISTANT, icon: Sparkles },
      ],
    },
    {
      category: 'More',
      collapsible: true,
      items: [
        { label: 'Campus Pulse', path: ROUTES.CAMPUS_PULSE, icon: Activity },
        { label: 'Placements', path: ROUTES.PLACEMENTS, icon: Briefcase },
      ],
    },
  ],

  [ROLES.ADMIN]: [
    {
      category: 'Menu',
      items: [
        { label: 'Dashboard', path: ROUTES.ADMIN_DASHBOARD, icon: LayoutDashboard },
        { label: 'Core Hub & Users', path: ROUTES.ADMIN_CORE_HUB, icon: Users },
        { label: 'Timetable Generator', path: ROUTES.ADMIN_TIMETABLE_GENERATOR, icon: Clock },
        { label: 'Gate Pass Admin', path: ROUTES.GATE_PASS_ADMIN, icon: QrCode },
        { label: 'Leave Approvals', path: ROUTES.LEAVE_APPROVALS, icon: UserCheck },
        { label: 'Campus Pulse', path: ROUTES.CAMPUS_PULSE, icon: Activity },
        { label: 'AI Copilot', path: ROUTES.AI_ASSISTANT, icon: Sparkles },
      ],
    },
    {
      category: 'More',
      collapsible: true,
      items: [
        { label: 'Data Import', path: ROUTES.ADMIN_DATA_IMPORT, icon: Database },
        { label: 'Placements', path: ROUTES.PLACEMENTS, icon: Briefcase },
        { label: 'Faculty Locator', path: ROUTES.FACULTY_LOCATOR, icon: MapPin },
        { label: 'Events & Calendar', path: ROUTES.EVENTS, icon: CalendarDays },
      ],
    },
  ],

  [ROLES.WARDEN]: [
    {
      category: 'Menu',
      items: [
        { label: 'Hostel Dashboard', path: ROUTES.WARDEN_DASHBOARD, icon: LayoutDashboard },
        { label: 'Leave & Gate Requests', path: ROUTES.WARDEN_LEAVES, icon: QrCode },
        { label: 'Announcements', path: ROUTES.ANNOUNCEMENTS, icon: AlertTriangle },
        { label: 'AI Copilot', path: ROUTES.AI_ASSISTANT, icon: Sparkles },
      ],
    },
  ],

  [ROLES.SECURITY]: [
    {
      category: 'Menu',
      items: [
        { label: 'QR Gate Scanner', path: ROUTES.GATE_SECURITY, icon: QrCode },
        { label: 'Emergency Alerts', path: ROUTES.ANNOUNCEMENTS, icon: AlertTriangle },
      ],
    },
  ],

  [ROLES.GUARDIAN]: [
    {
      category: 'Menu',
      items: [
        { label: 'Guardian Dashboard', path: ROUTES.GUARDIAN_GATE_PASS, icon: ShieldCheck },
        { label: 'Academic Calendar', path: ROUTES.ACADEMIC_CALENDAR, icon: CalendarDays },
      ],
    },
  ],
};

export function getNavForRole(role) {
  return ROLE_NAV_CONFIG[role] || ROLE_NAV_CONFIG[ROLES.STUDENT];
}
