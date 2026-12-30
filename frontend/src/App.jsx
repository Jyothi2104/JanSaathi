import { lazy, Suspense } from "react";
import {
    BrowserRouter,
    Routes,
    Route,
    Navigate
} from "react-router-dom";

import { LanguageProvider } from "./LanguageContext";
import { AuthProvider, useAuth } from "./AuthContext";
import Header from "./components/Header";

const CitizenPage = lazy(() => import("./CitizenPage"));
const CitizenAuth = lazy(() => import("./CitizenAuth"));
const OfficerAuth = lazy(() => import("./OfficerAuth"));
const OfficerDashboard = lazy(() => import("./OfficerDashboard"));

function SessionLoader({ label = "Verifying session..." }) {
    return (
        <div className="session-loading">
            <div className="spinner" aria-hidden="true" />
            <p>{label}</p>
        </div>
    );
}

function ProtectedCitizen() {
    const { isAuthenticated, isOfficer, authLoading } = useAuth();

    if (authLoading) return <SessionLoader />;
    if (!isAuthenticated) return <Navigate to="/login" replace />;
    if (isOfficer) return <Navigate to="/officer" replace />;

    return <CitizenPage />;
}

function ProtectedOfficer() {
    const { isOfficer, authLoading } = useAuth();

    if (authLoading) return <SessionLoader />;
    if (!isOfficer) return <Navigate to="/officer/login" replace />;

    return <OfficerDashboard />;
}

function App() {
    return (
        <LanguageProvider>
            <AuthProvider>
                <BrowserRouter>
                    <div className="app-layout">
                        <Header />

                        <main className="app-content">
                            <Suspense fallback={<SessionLoader label="Loading..." />}>
                                <Routes>
                                    <Route path="/" element={<ProtectedCitizen />} />
                                    <Route path="/citizen" element={<ProtectedCitizen />} />
                                    <Route path="/login" element={<CitizenAuth />} />
                                    <Route path="/register" element={<Navigate to="/login?mode=register" replace />} />
                                    <Route path="/officer/login" element={<OfficerAuth />} />
                                    <Route path="/officer/register" element={<Navigate to="/officer/login?mode=register" replace />} />
                                    <Route path="/officer" element={<ProtectedOfficer />} />
                                    <Route path="*" element={<Navigate to="/" replace />} />
                                </Routes>
                            </Suspense>
                        </main>
                    </div>
                </BrowserRouter>
            </AuthProvider>
        </LanguageProvider>
    );
}

export default App;
