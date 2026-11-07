import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import { AppShell } from './components/AppShell';
import { LoginPage } from './pages/LoginPage';
import { ChangePasswordPage } from './pages/ChangePasswordPage';
import { InventoryOperationsPage } from './pages/InventoryOperationsPage';
import { ManagementDashboard } from './pages/ManagementDashboard';
import { MasterDataPage } from './pages/MasterDataPage';
import { ReportsPage } from './pages/ReportsPage';
import { ShiftReportPage } from './pages/ShiftReportPage';
import { StaffDashboard } from './pages/StaffDashboard';
import { AuditLogPage } from './pages/AuditLogPage';
import type { Role } from './types';

function Protected({ roles }: { roles?: Role[] }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.mustChangePassword) return <Navigate to="/change-password" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={user.role === 'MANAGEMENT' ? '/management' : '/staff'} replace />;
  return <AppShell><Outlet /></AppShell>;
}

function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={user?.role === 'MANAGEMENT' ? '/management' : '/staff'} replace />;
}

export default function App() {
  return <Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route path="/change-password" element={<ChangePasswordPage />} />
    <Route element={<Protected />}>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/reports" element={<ReportsPage />} />
      <Route path="/reports/:id" element={<ShiftReportPage />} />
    </Route>
    <Route element={<Protected roles={['STAFF']} />}><Route path="/staff" element={<StaffDashboard />} /></Route>
    <Route element={<Protected roles={['MANAGEMENT']} />}>
      <Route path="/management" element={<ManagementDashboard />} />
      <Route path="/management/master" element={<MasterDataPage />} />
      <Route path="/management/inventory-operations" element={<InventoryOperationsPage />} />
      <Route path="/management/audit" element={<AuditLogPage />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}

