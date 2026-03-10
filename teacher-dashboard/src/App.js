import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navigation from './components/Navigation';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Lessons from './pages/Lessons';
import Students from './pages/Students';
import Analytics from './pages/Analytics';
import './styles/App.css';

function PrivateRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return (
    <div className="loading">
      <div className="spinner"></div>
    </div>
  );
  return user ? children : <Navigate to="/login" />;
}

function AppLayout({ children }) {
  return (
    <>
      <Navigation />
      {children}
    </>
  );
}

function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="App">
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/" element={<Navigate to="/dashboard" />} />
            <Route path="/dashboard" element={
              <PrivateRoute>
                <AppLayout>
                  <Dashboard />
                </AppLayout>
              </PrivateRoute>
            } />
            <Route path="/lessons" element={
              <PrivateRoute>
                <AppLayout>
                  <Lessons />
                </AppLayout>
              </PrivateRoute>
            } />
            <Route path="/students" element={
              <PrivateRoute>
                <AppLayout>
                  <Students />
                </AppLayout>
              </PrivateRoute>
            } />
            <Route path="/analytics" element={
              <PrivateRoute>
                <AppLayout>
                  <Analytics />
                </AppLayout>
              </PrivateRoute>
            } />
          </Routes>
        </div>
      </Router>
    </AuthProvider>
  );
}

export default App;