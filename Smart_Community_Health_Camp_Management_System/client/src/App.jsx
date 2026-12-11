import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LoadingSpinner } from './components/common/UI';
import DashboardLayout from './components/layout/DashboardLayout';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import NotificationsPage from './pages/common/NotificationsPage';
import ProfilePage from './pages/common/ProfilePage';

// Patient Pages
import PatientDashboard from './pages/patient/PatientDashboard';
import ExploreCampsPage from './pages/patient/ExploreCampsPage';
import PatientAppointmentsPage from './pages/patient/PatientAppointmentsPage';
import PatientRecordsPage from './pages/patient/PatientRecordsPage';

// Doctor Pages
import DoctorDashboard from './pages/doctor/DoctorDashboard';
import DoctorSchedulePage from './pages/doctor/DoctorSchedulePage';
import DoctorAvailabilityPage from './pages/doctor/DoctorAvailabilityPage';
import DoctorQueuePage from './pages/doctor/DoctorQueuePage';
import DoctorConsultationPage from './pages/doctor/DoctorConsultationPage';
import DoctorPatientHistoryPage from './pages/doctor/DoctorPatientHistoryPage';
import DoctorPrescriptionsPage from './pages/doctor/DoctorPrescriptionsPage';

// Camp Staff Pages
import StaffDashboard from './pages/staff/StaffDashboard';
import StaffPatientRegistrationPage from './pages/staff/StaffPatientRegistrationPage';

// Admin Pages
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminPatientsPage from './pages/admin/AdminPatientsPage';
import AdminDoctorsPage from './pages/admin/AdminDoctorsPage';
import AdminDepartmentsPage from './pages/admin/AdminDepartmentsPage';
import AdminStaffPage from './pages/admin/AdminStaffPage';
import AdminReportsPage from './pages/admin/AdminReportsPage';
import AdminSettingsPage from './pages/admin/AdminSettingsPage';

// Shared Operations Pages
import CampManagementPage from './pages/shared/CampManagementPage';
import QueueMonitoringPage from './pages/shared/QueueMonitoringPage';
import MedicineInventoryPage from './pages/shared/MedicineInventoryPage';

function getHomeForRole(role) {
  if (role === 'camp_staff') return '/staff/dashboard';
  if (role === 'doctor') return '/doctor/dashboard';
  if (role === 'admin') return '/admin/dashboard';
  return '/patient/dashboard';
}

function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingSpinner label="Verifying session..." />;
  if (!user) return <Navigate to="/" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getHomeForRole(user.role)} replace />;
  }
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login/:role" element={<LoginPage />} />
          <Route path="/register/:role" element={<RegisterPage />} />

          {/* Patient Portal */}
          <Route
            path="/patient"
            element={
              <ProtectedRoute allowedRoles={['patient']}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<PatientDashboard />} />
            <Route path="camps" element={<ExploreCampsPage />} />
            <Route path="appointments" element={<PatientAppointmentsPage />} />
            <Route path="records" element={<PatientRecordsPage mode="records" />} />
            <Route path="visits" element={<PatientRecordsPage mode="visits" />} />
            <Route path="prescriptions" element={<PatientRecordsPage mode="prescriptions" />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>

          {/* Doctor Portal */}
          <Route
            path="/doctor"
            element={
              <ProtectedRoute allowedRoles={['doctor']}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<DoctorDashboard />} />
            <Route path="schedule" element={<DoctorSchedulePage />} />
            <Route path="availability" element={<DoctorAvailabilityPage />} />
            <Route path="queue" element={<DoctorQueuePage />} />
            <Route path="history" element={<DoctorPatientHistoryPage />} />
            <Route path="consultations" element={<DoctorConsultationPage />} />
            <Route path="consultations/:appointmentId" element={<DoctorConsultationPage />} />
            <Route path="prescriptions" element={<DoctorPrescriptionsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>

          {/* Camp Staff Portal */}
          <Route
            path="/staff"
            element={
              <ProtectedRoute allowedRoles={['camp_staff']}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<StaffDashboard />} />
            <Route path="camps" element={<CampManagementPage title="Camp Operations" />} />
            <Route path="register-patient" element={<StaffPatientRegistrationPage />} />
            <Route path="queue" element={<QueueMonitoringPage mode="queue" />} />
            <Route path="attendance" element={<QueueMonitoringPage mode="attendance" />} />
            <Route path="medicine-issuance" element={<MedicineInventoryPage defaultTab="issue" />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>

          {/* Admin Portal */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="patients" element={<AdminPatientsPage />} />
            <Route path="doctors" element={<AdminDoctorsPage />} />
            <Route path="camps" element={<CampManagementPage title="Camp Management" />} />
            <Route path="departments" element={<AdminDepartmentsPage />} />
            <Route path="appointments" element={<QueueMonitoringPage mode="appointments" />} />
            <Route path="queue" element={<QueueMonitoringPage mode="queue" />} />
            <Route path="inventory" element={<MedicineInventoryPage defaultTab="overview" />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="reports" element={<AdminReportsPage />} />
            <Route path="staff" element={<AdminStaffPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
