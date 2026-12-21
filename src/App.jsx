import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api/client.js";
import { Layout } from "./components/Layout.jsx";
import { Loading } from "./components/States.jsx";
import { LoginPage, RegisterPage } from "./pages/AuthPages.jsx";
import { DashboardPage } from "./pages/DashboardPage.jsx";
import { LoanDetailPage } from "./pages/LoanDetailPage.jsx";
import { LoanFormPage } from "./pages/LoanFormPage.jsx";
import { LoansPage } from "./pages/LoansPage.jsx";
import { PeoplePage } from "./pages/PeoplePage.jsx";
import { ReminderLoanPage } from "./pages/ReminderLoanPage.jsx";
import { RemindersPage } from "./pages/RemindersPage.jsx";
// Work pages paused for now. Will see this feature in some time.
// import { WorkDetailPage } from "./pages/WorkDetailPage.jsx";
// import { WorkFormPage } from "./pages/WorkFormPage.jsx";
// import { WorksPage } from "./pages/WorksPage.jsx";

function RequireAuth() {
  const me = useQuery({
    queryKey: ["me"],
    queryFn: () => api("/api/auth/me"),
    retry: false,
  });
  if (me.isLoading) return <Loading label="Checking your session…" />;
  if (me.isError) return <Navigate to="/login" replace />;
  return <Outlet />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route index element={<DashboardPage />} />
          <Route path="people" element={<PeoplePage />} />
          <Route path="loans" element={<LoansPage />} />
          <Route path="loans/new" element={<LoanFormPage />} />
          <Route path="loans/:id/edit" element={<LoanFormPage />} />
          <Route path="loans/:id" element={<LoanDetailPage />} />
          <Route path="reminders" element={<RemindersPage />} />
          <Route path="reminders/:loanId" element={<ReminderLoanPage />} />
          {/* Work routes paused for now. Will see this feature in some time.
          <Route path="work" element={<WorksPage />} />
          <Route path="work/new" element={<WorkFormPage />} />
          <Route path="work/:id/edit" element={<WorkFormPage />} />
          <Route path="work/:id" element={<WorkDetailPage />} />
          */}
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
