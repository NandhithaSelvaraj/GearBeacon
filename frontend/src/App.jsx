import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { MatchingProvider } from './context/MatchingContext';
import { ToastProvider } from './context/ToastContext';
import { ToastContainer } from './components/ToastContainer';
import { ProtectedRoute, GuestOnlyRoute } from './components/ProtectedRoute';
import { PublicLayout } from './components/PublicLayout';
import { PortalLayout } from './components/PortalLayout';
import { ROLES } from './constants/enums';

// Public & Auth
import { LandingPage } from './pages/public/LandingPage';
import { LoginPage } from './pages/public/LoginPage';
import { RegisterPage } from './pages/public/RegisterPage';
import { ForgotPasswordPage } from './pages/public/ForgotPasswordPage';
import { NotFoundPage } from './pages/public/NotFoundPage';

// Customer Module
import { CustomerDashboardPage } from './pages/customer/CustomerDashboardPage';
import { MyVehiclesPage } from './pages/customer/MyVehiclesPage';
import { CustomerBookingsPage } from './pages/customer/CustomerBookingsPage';
import { LiveTrackingPage } from './pages/customer/LiveTrackingPage';
import { RoadsideAssistancePage } from './pages/customer/RoadsideAssistancePage';
import { ServiceHistoryPage } from './pages/customer/ServiceHistoryPage';
import { InsuranceWarrantyClaimsPage } from './pages/customer/InsuranceWarrantyClaimsPage';
import { ResalePage } from './pages/customer/ResalePage';
import { ChatbotPage } from './pages/customer/ChatbotPage';
import { CustomerProfilePage } from './pages/customer/CustomerProfilePage';
import { CustomerNotificationsPage } from './pages/customer/CustomerNotificationsPage';

// Workshop Matching & Booking Module
import { BookServicePage } from './pages/matching/BookServicePage';
import { WorkshopDiscoveryPage } from './pages/matching/WorkshopDiscoveryPage';
import { WorkshopComparisonPage } from './pages/matching/WorkshopComparisonPage';
import { WorkshopDetailSlotPage } from './pages/matching/WorkshopDetailSlotPage';
import { MatchingHistoryAnalyticsPage } from './pages/matching/MatchingHistoryAnalyticsPage';

// Workshop Admin Module
import { WorkshopDashboardPage } from './pages/workshop/WorkshopDashboardPage';
import { WorkshopCapacityPage } from './pages/workshop/WorkshopCapacityPage';
import { WorkshopServicesPage } from './pages/workshop/WorkshopServicesPage';
import { WorkshopBookingsPage } from './pages/workshop/WorkshopBookingsPage';
import { WorkshopMechanicsPage } from './pages/workshop/WorkshopMechanicsPage';
import { WorkshopReportsPage } from './pages/workshop/WorkshopReportsPage';
import { WorkshopResalePage } from './pages/workshop/WorkshopResalePage';
import { WorkshopCustomersPage } from './pages/workshop/WorkshopCustomersPage';
import { WorkshopNotificationsPage } from './pages/workshop/WorkshopNotificationsPage';
import { WorkshopProfileSettingsPage } from './pages/workshop/WorkshopProfileSettingsPage';

// Overall Admin Module
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminWorkshopsPage } from './pages/admin/AdminWorkshopsPage';
import { AdminVehiclesPage } from './pages/admin/AdminVehiclesPage';
import { AdminServicesPage } from './pages/admin/AdminServicesPage';
import { AdminBookingsPage } from './pages/admin/AdminBookingsPage';
import { AdminFeedbackPage } from './pages/admin/AdminFeedbackPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminNotificationsPage } from './pages/admin/AdminNotificationsPage';
import { AdminProfilePage } from './pages/admin/AdminProfilePage';

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <MatchingProvider>
            <ToastContainer />
            <Routes>
              {/* Public Routes */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<LandingPage />} />
              </Route>

              <Route path="/login" element={<GuestOnlyRoute><LoginPage /></GuestOnlyRoute>} />
              <Route path="/register" element={<GuestOnlyRoute><RegisterPage /></GuestOnlyRoute>} />
              <Route path="/forgot-password" element={<GuestOnlyRoute><ForgotPasswordPage /></GuestOnlyRoute>} />

              {/* Module 1: Customer Portal */}
              <Route
                path="/customer"
                element={
                  <ProtectedRoute allowedRoles={[ROLES.CUSTOMER]}>
                    <PortalLayout portalRole={ROLES.CUSTOMER} />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<CustomerDashboardPage />} />
                <Route path="vehicles" element={<MyVehiclesPage />} />
                <Route path="bookings" element={<CustomerBookingsPage />} />
                <Route path="tracking" element={<LiveTrackingPage />} />
                <Route path="tracking/:bookingId" element={<LiveTrackingPage />} />
                <Route path="roadside" element={<RoadsideAssistancePage />} />
                <Route path="history" element={<ServiceHistoryPage />} />
                <Route path="insurance" element={<InsuranceWarrantyClaimsPage defaultTab="insurance" />} />
                <Route path="warranty" element={<InsuranceWarrantyClaimsPage defaultTab="warranty" />} />
                <Route path="claims" element={<InsuranceWarrantyClaimsPage defaultTab="claims" />} />
                <Route path="resale" element={<ResalePage />} />
                <Route path="chatbot" element={<ChatbotPage />} />
                <Route path="profile" element={<CustomerProfilePage />} />
                <Route path="notifications" element={<CustomerNotificationsPage />} />
              </Route>

              {/* Module 2: Workshop Matching & Booking */}
              <Route
                path="/matching"
                element={
                  <ProtectedRoute allowedRoles={[ROLES.CUSTOMER]}>
                    <PortalLayout portalRole={ROLES.CUSTOMER} />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="book" replace />} />
                <Route path="book" element={<BookServicePage />} />
                <Route path="results" element={<WorkshopDiscoveryPage />} />
                <Route path="compare" element={<WorkshopComparisonPage />} />
                <Route path="workshops/:workshopId" element={<WorkshopDetailSlotPage />} />
                <Route path="history" element={<MatchingHistoryAnalyticsPage />} />
              </Route>

              {/* Module 3: Workshop Admin Portal */}
              <Route
                path="/workshop"
                element={
                  <ProtectedRoute allowedRoles={[ROLES.WORKSHOP]}>
                    <PortalLayout portalRole={ROLES.WORKSHOP} />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<WorkshopDashboardPage />} />
                <Route path="capacity" element={<WorkshopCapacityPage />} />
                <Route path="services" element={<WorkshopServicesPage />} />
                <Route path="bookings" element={<WorkshopBookingsPage />} />
                <Route path="mechanics" element={<WorkshopMechanicsPage />} />
                <Route path="reports" element={<WorkshopReportsPage />} />
                <Route path="resale" element={<WorkshopResalePage />} />
                <Route path="customers" element={<WorkshopCustomersPage />} />
                <Route path="notifications" element={<WorkshopNotificationsPage />} />
                <Route path="profile" element={<WorkshopProfileSettingsPage />} />
              </Route>

              {/* Module 4: Overall Admin Portal */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                    <PortalLayout portalRole={ROLES.ADMIN} />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<AdminDashboardPage />} />
                <Route path="users" element={<AdminUsersPage />} />
                <Route path="workshops" element={<AdminWorkshopsPage />} />
                <Route path="vehicles" element={<AdminVehiclesPage />} />
                <Route path="services" element={<AdminServicesPage />} />
                <Route path="bookings" element={<AdminBookingsPage />} />
                <Route path="feedback" element={<AdminFeedbackPage />} />
                <Route path="reports" element={<AdminReportsPage />} />
                <Route path="notifications" element={<AdminNotificationsPage />} />
                <Route path="profile" element={<AdminProfilePage />} />
              </Route>

              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </MatchingProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
