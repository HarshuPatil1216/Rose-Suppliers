import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import RoseMark from './components/RoseMark';
import AppShell from './components/AppShell';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ShopsPage from './pages/ShopsPage';
import ShopProfilePage from './pages/ShopProfilePage';
import SalesPage from './pages/SalesPage';
import InvoicesPage from './pages/InvoicesPage';
import PaymentsPage from './pages/PaymentsPage';
import MedicinesPage from './pages/MedicinesPage';
import ExpensesPage from './pages/ExpensesPage';
import ProfitLossPage from './pages/ProfitLossPage';
import ReportsPage from './pages/ReportsPage';
import SettingsPage from './pages/SettingsPage';

function AppRoutes() {
  const { loading, authenticated } = useAuth();

  if (loading) {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-[#FFF9FA] px-4 text-center">
        <RoseMark className="h-10 w-10 mb-3 animate-pulse" />
        <p className="text-sm font-medium text-zinc-700">Verifying session...</p>
        <p className="text-xs text-zinc-400 mt-1">Connecting to Prashant Rose Suppliers</p>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <Routes>
        <Route path="*" element={<LoginPage />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/shops" element={<ShopsPage />} />
        <Route path="/shops/:id" element={<ShopProfilePage />} />
        <Route path="/sales" element={<SalesPage />} />
        <Route path="/invoices" element={<InvoicesPage />} />
        <Route path="/payments" element={<PaymentsPage />} />
        <Route path="/medicines" element={<MedicinesPage />} />
        <Route path="/expenses" element={<ExpensesPage />} />
        <Route path="/profit-loss" element={<ProfitLossPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
