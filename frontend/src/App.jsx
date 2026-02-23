import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ChatRoomPage from './pages/ChatRoomPage';
import AgentsPage from './pages/AgentsPage';
import SettingsPage from './pages/SettingsPage';
import SharePage from './pages/SharePage';
import LogsPage from './pages/LogsPage';
import Sidebar from './components/Sidebar';

function ProtectedRoute({ children }) {
    const { user, loading } = useAuth();
    if (loading) return <div className="empty-state"><div className="spinner" /></div>;
    if (!user) return <Navigate to="/login" replace />;
    return children;
}

function AppLayout({ children }) {
    return (
        <div className="app-layout">
            <Sidebar />
            <div className="main-content">
                {children}
            </div>
        </div>
    );
}

function AppRoutes() {
    const { user, loading } = useAuth();

    if (loading) {
        return (
            <div className="empty-state" style={{ minHeight: '100vh' }}>
                <div className="spinner" />
            </div>
        );
    }

    return (
        <Routes>
            <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
            <Route path="/share/:token" element={<SharePage />} />
            <Route path="/" element={
                <ProtectedRoute>
                    <AppLayout><DashboardPage /></AppLayout>
                </ProtectedRoute>
            } />
            <Route path="/chat/:chatId" element={
                <ProtectedRoute>
                    <AppLayout><ChatRoomPage /></AppLayout>
                </ProtectedRoute>
            } />
            <Route path="/agents" element={
                <ProtectedRoute>
                    <AppLayout><AgentsPage /></AppLayout>
                </ProtectedRoute>
            } />
            <Route path="/settings" element={
                <ProtectedRoute>
                    <AppLayout><SettingsPage /></AppLayout>
                </ProtectedRoute>
            } />
            <Route path="/logs" element={
                <ProtectedRoute>
                    <AppLayout><LogsPage /></AppLayout>
                </ProtectedRoute>
            } />
            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}

export default function App() {
    return (
        <ThemeProvider>
            <AuthProvider>
                <BrowserRouter>
                    <AppRoutes />
                </BrowserRouter>
            </AuthProvider>
        </ThemeProvider>
    );
}
