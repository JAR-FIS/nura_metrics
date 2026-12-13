import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { ToastProvider } from '@/components/ui/toast';
import { AuthProvider } from '@/features/auth/AuthContext';
import { ProtectedRoute, SuperadminRoute } from '@/features/auth/RouteGuards';
import { ThemeProvider } from '@/lib/theme';
import { AccountsPage } from '@/pages/app/AccountsPage';
import { AppEncyclopediaPage } from '@/pages/app/AppEncyclopediaPage';
import { BrandsPage } from '@/pages/app/BrandsPage';
import { DashboardPage } from '@/pages/app/DashboardPage';
import { EntriesPage } from '@/pages/app/EntriesPage';
import { EntryDetailPage } from '@/pages/app/EntryDetailPage';
import { KpiBreakdownPage } from '@/pages/app/KpiBreakdownPage';
import { MonthlyRecapPage } from '@/pages/app/MonthlyRecapPage';
import { NewEntryPage } from '@/pages/app/NewEntryPage';
import { ProfilePage } from '@/pages/app/ProfilePage';
import { FaqPage } from '@/pages/public/FaqPage';
import { LandingPage } from '@/pages/public/LandingPage';
import { LoginPage } from '@/pages/public/LoginPage';
import { PublicEncyclopediaPage } from '@/pages/public/PublicEncyclopediaPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
            <Routes>
              {/* Public Routes */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<LandingPage />} />
                <Route path="/ensiklopedia" element={<PublicEncyclopediaPage />} />
                <Route path="/faq" element={<FaqPage />} />
                <Route path="/masuk" element={<LoginPage />} />
              </Route>

              {/* Protected Application Routes */}
              <Route element={<ProtectedRoute />}>
                <Route path="/app" element={<AppLayout />}>
                  <Route index element={<DashboardPage />} />
                  <Route path="kpi/:metric" element={<KpiBreakdownPage />} />
                  <Route path="entri" element={<EntriesPage />} />
                  <Route path="entri/baru" element={<NewEntryPage />} />
                  <Route path="entri/:id" element={<EntryDetailPage />} />
                  <Route path="entri/:id/edit" element={<EntryDetailPage initialEditMode />} />
                  <Route path="rekap" element={<MonthlyRecapPage />} />
                  <Route path="brand" element={<BrandsPage />} />
                  <Route path="ensiklopedia" element={<AppEncyclopediaPage />} />
                  <Route path="profil" element={<ProfilePage />} />

                  {/* Superadmin-only Route */}
                  <Route element={<SuperadminRoute />}>
                    <Route path="akun" element={<AccountsPage />} />
                  </Route>
                </Route>
              </Route>

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
