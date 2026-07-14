import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';

// Import Pages
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import CandidateDashboard from './pages/CandidateDashboard';
import RecruiterDashboard from './pages/RecruiterDashboard';
import ResumeUpload from './pages/ResumeUpload';
import InterviewSetup from './pages/InterviewSetup';
import InterviewRoom from './pages/InterviewRoom';
import InterviewResults from './pages/InterviewResults';
import InterviewFeedback from './pages/InterviewFeedback';
import LiveInterviewRoom from './pages/LiveInterviewRoom';
import FaceRegistration from './pages/FaceRegistration';
import NetworkingHub from './pages/NetworkingHub';
import CandidatePublicProfile from './pages/CandidatePublicProfile';

// 1. General Protected Route wrapper
const ProtectedRoute = ({ children }) => {
  const { token, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#070A13] text-slate-400 space-y-4">
        <div className="h-10 w-10 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin"></div>
        <span className="text-xs font-bold uppercase tracking-wider text-cyan-400 animate-pulse">Syncing Session...</span>
      </div>
    );
  }
  if (!token) return <Navigate to="/login" replace />;
  return children;
};

// 2. Candidate Protected Route wrapper
const CandidateRoute = ({ children }) => {
  const { token, user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#070A13] text-slate-400 space-y-4">
        <div className="h-10 w-10 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin"></div>
        <span className="text-xs font-bold uppercase tracking-wider text-cyan-400 animate-pulse">Syncing Workspace...</span>
      </div>
    );
  }
  if (!token) return <Navigate to="/login" replace />;
  if (user && user.role !== 'candidate') return <Navigate to="/recruiter/dashboard" replace />;
  return children;
};

// 3. Recruiter Protected Route wrapper
const RecruiterRoute = ({ children }) => {
  const { token, user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#070A13] text-slate-400 space-y-4">
        <div className="h-10 w-10 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin"></div>
        <span className="text-xs font-bold uppercase tracking-wider text-cyan-400 animate-pulse">Syncing Recruiter Workspace...</span>
      </div>
    );
  }
  if (!token) return <Navigate to="/login" replace />;
  if (user && user.role !== 'recruiter' && user.role !== 'admin') return <Navigate to="/candidate/dashboard" replace />;
  return children;
};

// 4. Default /dashboard dynamic redirector
const DashboardRedirect = () => {
  const { user, token, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#070A13] text-slate-400 space-y-4">
        <div className="h-10 w-10 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin"></div>
        <span className="text-xs font-bold uppercase tracking-wider text-cyan-400 animate-pulse">Routing Account...</span>
      </div>
    );
  }
  if (!token) return <Navigate to="/login" replace />;
  if (user && (user.role === 'recruiter' || user.role === 'admin')) return <Navigate to="/recruiter/dashboard" replace />;
  return <Navigate to="/candidate/dashboard" replace />;
};

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public routes */}
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Dashboard Redirector */}
          <Route path="/dashboard" element={<DashboardRedirect />} />

          {/* Candidate Pages */}
          <Route path="/candidate/dashboard" element={
            <CandidateRoute><CandidateDashboard /></CandidateRoute>
          } />
          <Route path="/resume-upload" element={
            <CandidateRoute><ResumeUpload /></CandidateRoute>
          } />
          <Route path="/interview/setup" element={
            <CandidateRoute><InterviewSetup /></CandidateRoute>
          } />
          <Route path="/interview/room/:id" element={
            <CandidateRoute><InterviewRoom /></CandidateRoute>
          } />
          <Route path="/interview/feedback/:sessionId" element={
            <ProtectedRoute><InterviewFeedback /></ProtectedRoute>
          } />

          {/* Global Search & Networking */}
          <Route path="/network" element={
            <ProtectedRoute><NetworkingHub /></ProtectedRoute>
          } />
          <Route path="/profile/:publicId" element={
            <ProtectedRoute><CandidatePublicProfile /></ProtectedRoute>
          } />

          {/* Recruiter Pages */}
          <Route path="/recruiter/dashboard" element={
            <RecruiterRoute><RecruiterDashboard /></RecruiterRoute>
          } />

          {/* Shared Evaluated Results */}
          <Route path="/interview/results/:id" element={
            <ProtectedRoute><InterviewResults /></ProtectedRoute>
          } />

          {/* Live Recruiter Collaborative Room */}
          <Route path="/live-interview/room/:id" element={
            <ProtectedRoute><LiveInterviewRoom /></ProtectedRoute>
          } />

          {/* Biometric Face Enrollment */}
          <Route path="/face-enroll" element={
            <ProtectedRoute><FaceRegistration /></ProtectedRoute>
          } />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
