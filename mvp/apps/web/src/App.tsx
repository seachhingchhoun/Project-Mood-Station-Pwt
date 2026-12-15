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
import { SalesTodayPage } from './pages/SalesTodayPage';
import { InventoryStockPage } from './pages/InventoryStockPage';
import { ManagementShiftReportsPage } from './pages/ManagementShiftReportsPage';
import { ManagementStockPage } from './pages/ManagementStockPage';
import { ManagementMasterDataPage } from './pages/ManagementMasterDataPage';
import { ManagementAuditLogPage } from './pages/ManagementAuditLogPage';
import { ManagementShiftDetailPage } from './pages/ManagementShiftDetailPage';
import { ManagementSummaryPage } from './pages/ManagementSummaryPage';
import { ManagementMonthlyPage } from './pages/ManagementMonthlyPage';
import { DashboardStaffPage } from './pages/DashboardStaffPage';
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
    <Route path="/penjualan-hari-ini" element={<SalesTodayPage />} />
    <Route path="/riwayat-penjualan" element={<SalesTodayPage history />} />
    <Route path="/menu-terjual-hari-ini" element={<SalesTodayPage soldOnly />} />
    <Route path="/menu-belum-terjual" element={<SalesTodayPage unsoldOnly />} />
    <Route path="/inventori-bahan-stok" element={<InventoryStockPage />} />
    <Route path="/detail-riwayat-inventori" element={<InventoryStockPage detail />} />
    <Route path="/riwayat-inventori" element={<InventoryStockPage history />} />
    <Route path="/stok-menipis" element={<InventoryStockPage lowOnly />} />
    <Route path="/stok-keluar-hari-ini" element={<InventoryStockPage usedOnly />} />
    <Route path="/manajemen-laporan-shift" element={<ManagementShiftReportsPage />} />
    <Route path="/manajemen-stok-pembelian" element={<ManagementStockPage />} />
    <Route path="/manajemen-master-data" element={<ManagementMasterDataPage />} />
    <Route path="/manajemen-audit-log" element={<ManagementAuditLogPage />} />
    <Route path="/manajemen-detail-laporan-shift" element={<ManagementShiftDetailPage />} />
    <Route path="/manajemen-ringkasan-cafe" element={<ManagementSummaryPage />} />
    <Route path="/manajemen-ringkasan-bulanan" element={<ManagementMonthlyPage />} />
    <Route path="/dashboard-staff" element={<DashboardStaffPage />} />
    <Route element={<Protected />}>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/reports/:id" element={<ShiftReportPage />} />
    </Route>
    <Route element={<Protected roles={['STAFF']} />}><Route path="/staff" element={<StaffDashboard />} /></Route>
    <Route element={<Protected roles={['MANAGEMENT']} />}>
      <Route path="/reports" element={<ReportsPage />} />
      <Route path="/management" element={<ManagementDashboard />} />
      <Route path="/management/master" element={<MasterDataPage />} />
      <Route path="/management/inventory-operations" element={<InventoryOperationsPage />} />
      <Route path="/management/audit" element={<AuditLogPage />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}

