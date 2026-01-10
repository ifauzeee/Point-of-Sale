import React, { useContext, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { createGlobalStyle } from 'styled-components';
import { SkeletonTheme } from 'react-loading-skeleton';
import 'react-toastify/dist/ReactToastify.css';
import { ToastContainer } from 'react-toastify';
import 'react-loading-skeleton/dist/skeleton.css';
import styled from 'styled-components';
import { ThemeProvider, ThemeContext } from './context/ThemeContext';
import { BusinessProvider } from './context/BusinessContext';

import OnboardingTutorial from './components/features/OnboardingTutorial';

import LowStockNotification from './components/features/LowStockNotification';

import LoginPage from './pages/auth/LoginPage';
import PosPage from './pages/sales/PosPage';
import DashboardPage from './pages/Dashboard/DashboardPage';
import ProductsPage from './pages/inventory/ProductsPage';
import HistoryPage from './pages/sales/HistoryPage';
import UsersPage from './pages/admin/UsersPage';
import RegisterPage from './pages/auth/RegisterPage';
import SettingsPage from './pages/admin/SettingsPage';
import CategoryPage from './pages/inventory/CategoryPage';
import AppPasswordTutorialPage from './pages/auth/AppPasswordTutorialPage';
import SupplierPage from './pages/inventory/SupplierPage';
import CustomerPage from './pages/sales/CustomerPage';
import ProductFormPage from './pages/inventory/ProductFormPage';
import ExpensesPage from './pages/finance/expensespage';
import ReceiveStockPage from './pages/inventory/ReceiveStockPage';
import QuickActionsPage from './pages/Dashboard/QuickActionsPage';
import TargetPage from './pages/finance/TargetPage';
import PromotionsPage from './pages/marketing/PromotionsPage';
import PromotionFormPage from './pages/marketing/PromotionFormPage';
import StockAdjustmentPage from './pages/inventory/StockAdjustmentPage';
import ReportsPage from './pages/finance/ReportsPage';
import CustomerDetailPage from './pages/sales/CustomerDetailPage';

import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';
import ProductProfitabilityReport from './pages/finance/ProductProfitabilityReport';
import PurchaseOrdersPage from './pages/inventory/PurchaseOrdersPage';
import PurchaseOrderForm from './pages/inventory/PurchaseOrderForm';
import PurchaseOrderDetailPage from './pages/inventory/PurchaseOrderDetailPage';
import RawMaterialsPage from './pages/inventory/RawMaterialsPage';
import RolesPage from './pages/admin/RolesPage';
import AdminRewardsPage from './pages/marketing/AdminRewardsPage';
import ProtectedRoute from './components/routes/ProtectedRoute';
import AdminRoute from './components/routes/AdminRoute';
import Layout from './components/layout/Layout';
import SyncManager from './components/features/SyncManager';
import ErrorBoundary from './components/common/ErrorBoundary';
import LazyLoad, { PageLoader } from './components/common/LazyLoad';

const GlobalStyle = createGlobalStyle`
    :root {
        --font-sans: 'Poppins', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        --primary-color: #8E44AD;
        --primary-hover: #9B59B6;
        --primary-dark: #7D3C98;
        --red-color: #E74C3C;
        --green-color: #2ECC71;
        --orange-color: #F39C12;
        --blue-color: #3498DB;
        --orange-text: #D35400; --orange-bg: #FDEBD0;
        --green-text: #21618C; --green-bg: #D4E6F1;
        --red-text: #922B21; --red-bg: #FDEDEC;
        --grey-text: #566573; --grey-bg: #EAEDED;
    }
    body {
        --bg-main: #F4F7FC;
        --bg-surface: #FFFFFF;
        --border-color: #EAECEF;
        --text-primary: #2C3E50;
        --text-secondary: #808B96;
        --text-placeholder: #ABB2B9;
    }
    body[data-theme='dark'] {
        --bg-main: #171A21;
        --bg-surface: #232834;
        --border-color: #3A4151;
        --text-primary: #FDFEFE;
        --text-secondary: #A6ACAF;
        --text-placeholder: #797D7F;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body, #root { height: 100%; }
    body {
        font-family: var(--font-sans);
        background-color: var(--bg-main);
        color: var(--text-primary);
        transition: background-color 0.3s ease, color 0.3s ease;
    }
    button, a, input, select, textarea {
        transition: all 0.2s ease-in-out;
    }
`;

function AppContent() {
  const themeContext = useContext(ThemeContext);
  const theme = themeContext?.theme || 'light';

  return (
    <SkeletonTheme
      baseColor={theme === 'dark' ? '#232834' : '#EAECEF'}
      highlightColor={theme === 'dark' ? '#3A4151' : '#ffffff'}
    >
      <GlobalStyle />
      <ToastContainer position="top-right" autoClose={3000} theme={theme} />
      <BrowserRouter>
        <SyncManager />

        <OnboardingTutorial />

        <LowStockNotification />

        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
          <Route path="/tutorial/app-password" element={<AppPasswordTutorialPage />} />

          <Route
            path="/"
            element={
              localStorage.getItem('token') ? <Navigate to="/pos" /> : <Navigate to="/login" />
            }
          />

          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route
                path="/pos"
                element={
                  <>
                    <PosPage />
                  </>
                }
              />

              <Route element={<AdminRoute />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/products" element={<ProductsPage />} />
                <Route path="/products/new" element={<ProductFormPage />} />
                <Route path="/products/edit/:id" element={<ProductFormPage />} />
                <Route path="/history" element={<HistoryPage />} />
                <Route path="/reports" element={<ReportsPage />} />
                <Route
                  path="/reports/product-profitability"
                  element={<ProductProfitabilityReport />}
                />

                <Route path="/users" element={<UsersPage />} />
                <Route path="/customers" element={<CustomerPage />} />
                <Route path="/customers/:id" element={<CustomerDetailPage />} />
                <Route path="/suppliers" element={<SupplierPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/categories" element={<CategoryPage />} />
                <Route path="/expenses" element={<ExpensesPage />} />
                <Route path="/receive-stock" element={<ReceiveStockPage />} />
                <Route path="/quick-actions" element={<QuickActionsPage />} />
                <Route path="/targets" element={<TargetPage />} />
                <Route path="/promotions" element={<PromotionsPage />} />
                <Route path="/promotions/new" element={<PromotionFormPage />} />
                <Route path="/promotions/edit/:id" element={<PromotionFormPage />} />
                <Route path="/stock-adjustment" element={<StockAdjustmentPage />} />
                <Route path="/purchase-orders" element={<PurchaseOrdersPage />} />
                <Route path="/purchase-orders/new" element={<PurchaseOrderForm />} />
                <Route path="/purchase-orders/:id" element={<PurchaseOrderDetailPage />} />
                <Route path="/raw-materials" element={<RawMaterialsPage />} />
                <Route path="/roles" element={<RolesPage />} />
                <Route path="/rewards" element={<AdminRewardsPage />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/login" />} />
        </Routes>
      </BrowserRouter>
    </SkeletonTheme>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <BusinessProvider>
          <AppContent />
        </BusinessProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
