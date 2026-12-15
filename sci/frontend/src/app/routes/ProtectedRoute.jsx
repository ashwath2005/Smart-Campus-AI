import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ROLE_DEFAULT_REDIRECTS } from '../../constants/roles';
import { ROUTES } from '../../constants/routes';
import { PageLoader } from '../../components/feedback/Feedback';

export function ProtectedRoute({ allowedRoles }) {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) return <PageLoader />;
  if (!isAuthenticated || !user) return <Navigate to={ROUTES.LOGIN} replace />;

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    const home = ROLE_DEFAULT_REDIRECTS[user.role] || ROUTES.STUDENT_DASHBOARD;
    return <Navigate to={home} replace />;
  }

  return <Outlet />;
}
