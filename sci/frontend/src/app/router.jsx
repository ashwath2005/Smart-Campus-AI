import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ROLES, ROLE_DEFAULT_REDIRECTS } from '../constants/roles';
import { ROUTES } from '../constants/routes';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { PageLoader } from '../components/feedback/Feedback';

// Auth
const LoginPage = lazy(() => import('../pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('../pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() => import('../pages/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })));
const ChangePasswordPage = lazy(() => import('../pages/auth/ChangePasswordPage').then((m) => ({ default: m.ChangePasswordPage })));

// Student
const StudentDashboard = lazy(() => import('../pages/student/StudentDashboard').then((m) => ({ default: m.StudentDashboard })));
const AttendancePage = lazy(() => import('../pages/student/AttendancePage').then((m) => ({ default: m.AttendancePage })));
const TimetablePage = lazy(() => import('../pages/student/TimetablePage').then((m) => ({ default: m.TimetablePage })));
const AcademicPerformancePage = lazy(() => import('../pages/student/AcademicPerformancePage').then((m) => ({ default: m.AcademicPerformancePage })));
const AssignmentsPage = lazy(() => import('../pages/student/AssignmentsPage').then((m) => ({ default: m.AssignmentsPage })));
const StudyMaterialsPage = lazy(() => import('../pages/student/StudyMaterialsPage').then((m) => ({ default: m.StudyMaterialsPage })));
const LearningIntelligencePage = lazy(() => import('../pages/student/LearningIntelligencePage').then((m) => ({ default: m.LearningIntelligencePage })));
const GatePassPage = lazy(() => import('../pages/student/GatePassPage').then((m) => ({ default: m.GatePassPage })));
const StudentWorkflowsPage = lazy(() => import('../pages/student/StudentWorkflowsPage').then((m) => ({ default: m.StudentWorkflowsPage })));

// Faculty & HOD
const FacultyDashboard = lazy(() => import('../pages/faculty/FacultyDashboard').then((m) => ({ default: m.FacultyDashboard })));
const FacultyLocatorPage = lazy(() => import('../pages/faculty/FacultyLocatorPage').then((m) => ({ default: m.FacultyLocatorPage })));
const MarkAttendancePage = lazy(() => import('../pages/faculty/MarkAttendancePage').then((m) => ({ default: m.MarkAttendancePage })));
const MarksEntryPage = lazy(() => import('../pages/faculty/MarksEntryPage').then((m) => ({ default: m.MarksEntryPage })));
const HodDashboard = lazy(() => import('../pages/hod/HodDashboard').then((m) => ({ default: m.HodDashboard })));

// Admin
const AdminDashboard = lazy(() => import('../pages/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));
const AdminCoreHubPage = lazy(() => import('../pages/admin/AdminCoreHubPage').then((m) => ({ default: m.AdminCoreHubPage })));
const AdminTimetablePage = lazy(() => import('../pages/admin/AdminTimetablePage').then((m) => ({ default: m.AdminTimetablePage })));
const AdminDataImportPage = lazy(() => import('../pages/admin/AdminDataImportPage').then((m) => ({ default: m.AdminDataImportPage })));
const GatePassAdminPage = lazy(() => import('../pages/admin/GatePassAdminPage').then((m) => ({ default: m.GatePassAdminPage })));

// Warden, Security, Guardian
const WardenDashboard = lazy(() => import('../pages/warden/WardenDashboard').then((m) => ({ default: m.WardenDashboard })));
const WardenLeavesPage = lazy(() => import('../pages/warden/WardenLeavesPage').then((m) => ({ default: m.WardenLeavesPage })));
const SecurityGatePage = lazy(() => import('../pages/security/SecurityGatePage').then((m) => ({ default: m.SecurityGatePage })));
const GuardianDashboard = lazy(() => import('../pages/guardian/GuardianDashboard').then((m) => ({ default: m.GuardianDashboard })));

// Shared
const AICopilotPage = lazy(() => import('../pages/shared/AICopilotPage').then((m) => ({ default: m.AICopilotPage })));
const CampusPulseDigitalTwinPage = lazy(() => import('../pages/shared/CampusPulseDigitalTwinPage').then((m) => ({ default: m.CampusPulseDigitalTwinPage })));
const PlacementsPage = lazy(() => import('../pages/shared/PlacementsPage').then((m) => ({ default: m.PlacementsPage })));
const EventsCalendarPage = lazy(() => import('../pages/shared/EventsCalendarPage').then((m) => ({ default: m.EventsCalendarPage })));
const ForumPage = lazy(() => import('../pages/shared/ForumPage').then((m) => ({ default: m.ForumPage })));
const ForumPostPage = lazy(() => import('../pages/shared/ForumPostPage').then((m) => ({ default: m.ForumPostPage })));
const NotificationsPage = lazy(() => import('../pages/shared/NotificationsPage').then((m) => ({ default: m.NotificationsPage })));
const ProfileSettingsPage = lazy(() => import('../pages/shared/ProfileSettingsPage').then((m) => ({ default: m.ProfileSettingsPage })));
const LeaveApprovalsPage = lazy(() => import('../pages/shared/LeaveApprovalsPage').then((m) => ({ default: m.LeaveApprovalsPage })));
const NotFoundPage = lazy(() => import('../pages/shared/ProfileSettingsPage').then((m) => ({ default: m.NotFoundPage })));

function RoleHomeRedirect() {
  const { user, isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <PageLoader />;
  if (!isAuthenticated || !user) return <Navigate to={ROUTES.LOGIN} replace />;
  return <Navigate to={ROLE_DEFAULT_REDIRECTS[user.role] || ROUTES.STUDENT_DASHBOARD} replace />;
}

export function AppRouter() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Public Auth */}
        <Route path={ROUTES.ROOT} element={<RoleHomeRedirect />} />
        <Route path={ROUTES.LANDING} element={<Navigate to={ROUTES.LOGIN} replace />} />
        <Route path={ROUTES.LOGIN} element={<LoginPage />} />
        <Route path={ROUTES.REGISTER} element={<RegisterPage />} />
        <Route path={ROUTES.FORGOT_PASSWORD} element={<ForgotPasswordPage />} />

        {/* Authenticated Shell */}
        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            {/* Student */}
            <Route element={<ProtectedRoute allowedRoles={[ROLES.STUDENT]} />}>
              <Route path={ROUTES.STUDENT_DASHBOARD} element={<StudentDashboard />} />
              <Route path={ROUTES.GATE_PASS} element={<GatePassPage />} />
              <Route path={ROUTES.STUDENT_WORKFLOWS} element={<StudentWorkflowsPage />} />
              <Route path={ROUTES.WORKFLOWS} element={<StudentWorkflowsPage />} />
              <Route path={ROUTES.LEAVE} element={<StudentWorkflowsPage />} />
              <Route path={ROUTES.LEAVES} element={<StudentWorkflowsPage />} />
              <Route path={ROUTES.ACADEMIC_PREDICTOR} element={<LearningIntelligencePage />} />
            </Route>

            {/* Student & Faculty Shared Academics */}
            <Route element={<ProtectedRoute allowedRoles={[ROLES.STUDENT, ROLES.FACULTY, ROLES.HOD, ROLES.ADMIN]} />}>
              <Route path={ROUTES.ATTENDANCE} element={<AttendancePage />} />
              <Route path={ROUTES.TIMETABLE} element={<TimetablePage />} />
              <Route path={ROUTES.INTERNAL_MARKS} element={<AcademicPerformancePage />} />
              <Route path={ROUTES.RESULTS} element={<AcademicPerformancePage />} />
              <Route path={ROUTES.ASSIGNMENTS} element={<AssignmentsPage />} />
              <Route path={ROUTES.STUDY_MATERIALS} element={<StudyMaterialsPage />} />
            </Route>

            {/* Faculty */}
            <Route element={<ProtectedRoute allowedRoles={[ROLES.FACULTY]} />}>
              <Route path={ROUTES.FACULTY_DASHBOARD} element={<FacultyDashboard />} />
            </Route>
            <Route element={<ProtectedRoute allowedRoles={[ROLES.FACULTY, ROLES.HOD, ROLES.ADMIN]} />}>
              <Route path={ROUTES.FACULTY_LOCATOR} element={<FacultyLocatorPage />} />
              <Route path={ROUTES.FACULTY_MARK_ATTENDANCE} element={<MarkAttendancePage />} />
              <Route path={ROUTES.FACULTY_MARKS_ENTRY} element={<MarksEntryPage />} />
            </Route>
            <Route element={<ProtectedRoute allowedRoles={[ROLES.FACULTY, ROLES.HOD, ROLES.ADMIN, ROLES.WARDEN]} />}>
              <Route path={ROUTES.LEAVE_APPROVALS} element={<LeaveApprovalsPage />} />
            </Route>

            {/* HOD & Admin */}
            <Route element={<ProtectedRoute allowedRoles={[ROLES.HOD]} />}>
              <Route path={ROUTES.HOD_DASHBOARD} element={<HodDashboard />} />
            </Route>
            <Route element={<ProtectedRoute allowedRoles={[ROLES.ADMIN]} />}>
              <Route path={ROUTES.ADMIN_DASHBOARD} element={<AdminDashboard />} />
              <Route path={ROUTES.ADMIN_DATA_IMPORT} element={<AdminDataImportPage />} />
            </Route>
            <Route element={<ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.HOD]} />}>
              <Route path={ROUTES.ADMIN_CORE_HUB} element={<AdminCoreHubPage />} />
              <Route path={ROUTES.ADMIN_TIMETABLE_GENERATOR} element={<AdminTimetablePage />} />
              <Route path={ROUTES.GATE_PASS_ADMIN} element={<GatePassAdminPage />} />
            </Route>

            {/* Warden */}
            <Route element={<ProtectedRoute allowedRoles={[ROLES.WARDEN]} />}>
              <Route path={ROUTES.WARDEN_DASHBOARD} element={<WardenDashboard />} />
              <Route path={ROUTES.WARDEN_ALIAS} element={<WardenDashboard />} />
              <Route path={ROUTES.WARDEN_LEAVES} element={<WardenLeavesPage />} />
              <Route path={ROUTES.WARDEN_PROFILE} element={<ProfileSettingsPage />} />
            </Route>

            {/* Security */}
            <Route element={<ProtectedRoute allowedRoles={[ROLES.SECURITY]} />}>
              <Route path={ROUTES.GATE_SECURITY} element={<SecurityGatePage />} />
              <Route path={ROUTES.SECURITY_GATE_ALIAS} element={<SecurityGatePage />} />
            </Route>

            {/* Guardian */}
            <Route element={<ProtectedRoute allowedRoles={[ROLES.GUARDIAN]} />}>
              <Route path={ROUTES.GUARDIAN_GATE_PASS} element={<GuardianDashboard />} />
              <Route path={ROUTES.GUARDIAN_DASHBOARD} element={<GuardianDashboard />} />
              <Route path={ROUTES.GUARDIAN_GATE_ALIAS} element={<GuardianDashboard />} />
            </Route>

            {/* Shared Modules */}
            <Route path={ROUTES.AI_ASSISTANT} element={<AICopilotPage />} />
            <Route path={ROUTES.CAMPUS_PULSE} element={<CampusPulseDigitalTwinPage />} />
            <Route path={ROUTES.PLACEMENTS} element={<PlacementsPage />} />
            <Route path={ROUTES.COMPANY_PROFILES} element={<PlacementsPage />} />
            <Route path={ROUTES.EVENTS} element={<EventsCalendarPage defaultTab="events" />} />
            <Route path={ROUTES.ACADEMIC_CALENDAR} element={<EventsCalendarPage defaultTab="calendar" />} />
            <Route path={ROUTES.ANNOUNCEMENTS} element={<EventsCalendarPage defaultTab="announcements" />} />
            <Route path={ROUTES.FORUM} element={<ForumPage />} />
            <Route path={ROUTES.FORUM_POST} element={<ForumPostPage />} />
            <Route path={ROUTES.NOTIFICATIONS} element={<NotificationsPage />} />
            <Route path={ROUTES.PROFILE} element={<ProfileSettingsPage />} />
            <Route path={ROUTES.CHANGE_PASSWORD} element={<ChangePasswordPage />} />
          </Route>
        </Route>

        <Route path={ROUTES.NOT_FOUND} element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
