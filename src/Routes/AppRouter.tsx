import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Suspense, lazy } from "react";
import { useAuth } from "@clerk/clerk-react";
import { BoardProvider } from "../contexts/BoardContext";
import PageLoader from "../compoenents/PageLoader";

// --- Lazy-loaded pages ---
const Landing = lazy(() => import("../Pages/Landing"));
const Dashboard = lazy(() => import("../Pages/Dashboard"));
const Board = lazy(() => import("../Pages/Board"));
const JoinBoard = lazy(() => import("../Pages/JoinBoard"));

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isSignedIn, isLoaded } = useAuth();

  if (!isLoaded) return <PageLoader message="Checking your session…" />;
  if (!isSignedIn) return <Navigate to="/" replace />;

  return <>{children}</>;
}

export default function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Landing />} />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/board/:boardId"
            element={
              <ProtectedRoute>
                <BoardProvider>
                  <Board />
                </BoardProvider>
              </ProtectedRoute>
            }
          />

          <Route path="/join/:shareToken" element={<JoinBoard />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
