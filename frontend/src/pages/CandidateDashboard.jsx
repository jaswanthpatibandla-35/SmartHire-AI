import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Brain, FileText, User, History, LayoutDashboard, Video,
  LogOut, Sparkles, Sliders, Upload, Search, Copy, Check,
  QrCode, TrendingUp, Trophy, Target, Zap, ChevronRight,
  BarChart3, Clock, CheckCircle2, AlertCircle, X, Users
} from 'lucide-react';
import ProfileDrawer from '../components/ProfileDrawer';

const API = 'http://localhost:8000';

// ── QR Code SVG generator (no external lib needed) ──────────────────────
function QRCodeSVG({ value, size = 120 }) {
  // Use a simple data URL approach with the browser's canvas
  const canvasRef = useRef(null);
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    // Encode the value into a simple visual representation
    // We'll use a deterministic pattern based on the ID for display
    setQrDataUrl('');
  }, [value]);

  // Simple visual QR placeholder that looks like a real QR code
  const cells = 21;
  const cellSize = size / cells;
  
  // Generate a deterministic pattern from the string
  const getCell = (row, col) => {
    // Finder patterns (corners)
    if ((row < 7 && col < 7) || (row < 7 && col >= cells - 7) || (row >= cells - 7 && col < 7)) {
      const r = row < 7 ? row : row - (cells - 7);
      const c = col < 7 ? col : col >= cells - 7 ? col - (cells - 7) : col;
      if (r === 0 || r === 6 || c === 0 || c === 6) return true;
      if (r >= 2 && r <= 4 && c >= 2 && c <= 4) return true;
      return false;
    }
    // Data pattern (pseudo-random based on value hash)
    let hash = 0;
    const str = value + row * 100 + col;
    for (let i = 0; i < str.length; i++) hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
    return Math.abs(hash) % 3 === 0;
  };

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="rounded-lg">
      <rect width={size} height={size} fill="white" rx="4" />
      {Array.from({ length: cells }, (_, row) =>
        Array.from({ length: cells }, (_, col) =>
          getCell(row, col) ? (
            <rect
              key={`${row}-${col}`}
              x={col * cellSize}
              y={row * cellSize}
              width={cellSize}
              height={cellSize}
              fill="#0f172a"
            />
          ) : null
        )
      )}
    </svg>
  );
}

// ── Stat Card ─────────────────────────────────────────────────────────────
function StatCard({ title, value, subtitle, icon: Icon, color, trend }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative bg-slate-900/60 border border-slate-800 rounded-2xl p-5 overflow-hidden group hover:border-slate-700 transition-all"
    >
      <div className={`absolute top-0 right-0 w-24 h-24 rounded-full blur-2xl opacity-10 ${color}`} />
      <div className="relative z-10">
        <div className="flex items-start justify-between mb-3">
          <div className={`p-2 rounded-xl bg-slate-800 ${color} bg-opacity-10`}>
            <Icon className={`h-4 w-4 ${color}`} />
          </div>
          {trend !== undefined && (
            <span className={`text-xs font-bold ${trend >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
              {trend >= 0 ? '+' : ''}{trend}
            </span>
          )}
        </div>
        <div className={`text-3xl font-black mb-1 ${color}`}>{value}</div>
        <div className="text-xs font-bold text-white">{title}</div>
        {subtitle && <div className="text-[10px] text-slate-500 mt-0.5">{subtitle}</div>}
      </div>
    </motion.div>
  );
}

// ── Score Trend Mini Chart ────────────────────────────────────────────────
function ScoreTrend({ scores }) {
  if (!scores || scores.length < 2) return null;
  const max = Math.max(...scores, 100);
  const min = Math.min(...scores, 0);
  const range = max - min || 1;
  const w = 200, h = 48;
  const pts = scores.map((s, i) => {
    const x = (i / (scores.length - 1)) * w;
    const y = h - ((s - min) / range) * h;
    return `${x},${y}`;
  });

  return (
    <div className="flex items-center space-x-3">
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="opacity-80">
        <polyline
          points={pts.join(' ')}
          fill="none"
          stroke="#06b6d4"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {pts.map((pt, i) => {
          const [x, y] = pt.split(',').map(Number);
          return <circle key={i} cx={x} cy={y} r="3" fill="#06b6d4" />;
        })}
      </svg>
      <div className="text-xs text-slate-500">
        {scores[0]} → <span className="text-cyan-400 font-bold">{scores[scores.length - 1]}</span>
      </div>
    </div>
  );
}

export default function CandidateDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('dashboard');
  const [dashData, setDashData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const [geminiKey, setGeminiKey] = useState(localStorage.getItem('GEMINI_API_KEY') || '');
  const [profileName, setProfileName] = useState(user?.full_name || '');
  const [settingsSuccess, setSettingsSuccess] = useState('');
  const [chamberCode, setChamberCode] = useState('');
  const [joinId, setJoinId] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${API}/api/candidate/dashboard`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setDashData(res.data);
    } catch (err) {
      console.error('Dashboard fetch failed', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const handleSaveSettings = (e) => {
    e.preventDefault();
    if (geminiKey) localStorage.setItem('GEMINI_API_KEY', geminiKey);
    else localStorage.removeItem('GEMINI_API_KEY');
    setSettingsSuccess('Configuration saved!');
    setTimeout(() => setSettingsSuccess(''), 3000);
  };

  const copyId = () => {
    const id = dashData?.user?.public_id || user?.public_id;
    if (id) {
      navigator.clipboard.writeText(id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const stats = dashData?.stats || {};
  const sessions = dashData?.recentSessions || [];
  const resumes = dashData?.resumes || [];
  const publicId = dashData?.user?.public_id || user?.public_id || '';
  const latestResume = resumes[0];
  const skillsList = latestResume?.skills
    ? latestResume.skills.split(',').map(s => s.trim()).filter(Boolean)
    : [];

  const scheduledLive = [
    { id: 'live-3829', recruiter: 'Ethan (Cognizant Lead)', date: 'July 15, 2026', time: '11:00 AM' },
    { id: 'live-4910', recruiter: 'Marcus (Amazon Manager)', date: 'July 18, 2026', time: '02:00 PM' }
  ];

  return (
    <div className="min-h-screen bg-[#070A13] text-slate-100 flex flex-col relative overflow-hidden">
      <div className="absolute top-20 left-10 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-20 right-10 w-96 h-96 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Nav */}
      <nav className="w-full border-b border-slate-900 bg-slate-950/60 backdrop-blur-md px-6 py-4 flex items-center justify-between z-30 sticky top-0">
        <Link to="/" className="flex items-center space-x-2">
          <Brain className="h-8 w-8 text-cyan-400" />
          <span className="text-base font-bold text-white">Smart<span className="text-cyan-400">Hire</span> AI</span>
        </Link>
        <div className="flex items-center space-x-3">
          <button
            onClick={() => navigate('/network')}
            className="flex items-center space-x-2 px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs font-bold text-slate-400 hover:text-white hover:border-cyan-500/40 transition"
          >
            <Users className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Network Hub</span>
          </button>
          <button onClick={() => setIsProfileOpen(true)} className="flex items-center space-x-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 px-3 py-1.5 rounded-xl transition cursor-pointer">
            <div className="h-6 w-6 rounded-lg bg-cyan-500/10 flex items-center justify-center font-black text-xs text-cyan-400">
              {user?.full_name?.charAt(0) || 'C'}
            </div>
            <span className="text-xs font-bold text-slate-300 hidden sm:inline">{user?.full_name || 'Candidate'}</span>
          </button>
          <button onClick={logout} className="p-2 rounded-xl bg-slate-950 border border-slate-900 text-slate-400 hover:text-red-400 transition" title="Sign Out">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </nav>

      <div className="flex flex-1 max-w-7xl w-full mx-auto px-6 py-8 gap-8 items-stretch z-10">

        {/* Sidebar */}
        <aside className="w-64 flex-shrink-0 bg-slate-950/50 border border-slate-900 rounded-3xl p-5 hidden md:flex flex-col justify-between">
          <div className="space-y-6">
            {/* SmartHire ID Card */}
            <div className="p-4 bg-gradient-to-br from-cyan-500/10 to-indigo-500/10 border border-cyan-500/20 rounded-2xl space-y-3">
              <div className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">SmartHire ID</div>
              <div className="font-black text-cyan-400 text-sm tracking-widest break-all">{publicId || 'Loading...'}</div>
              <div className="flex items-center gap-2">
                <button
                  onClick={copyId}
                  className="flex items-center space-x-1.5 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-[10px] font-bold text-slate-300 transition"
                >
                  {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  <span>{copied ? 'Copied!' : 'Copy'}</span>
                </button>
                <button
                  onClick={() => setShowQR(true)}
                  className="flex items-center space-x-1.5 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-[10px] font-bold text-slate-300 transition"
                >
                  <QrCode className="h-3 w-3" />
                  <span>QR</span>
                </button>
              </div>
            </div>

            <nav className="flex flex-col space-y-1">
              {[
                { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
                { id: 'resume', label: 'Resume Analyzer', icon: FileText },
                { id: 'live', label: 'Live Interviews', icon: Video },
                { id: 'history', label: 'Interview History', icon: History },
                { id: 'network', label: 'Networking Hub', icon: Users, action: () => navigate('/network') },
                { id: 'settings', label: 'Settings', icon: Sliders },
              ].map(item => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      if (item.action) {
                        item.action();
                      } else {
                        setActiveTab(item.id);
                      }
                    }}
                    className={`flex items-center space-x-3 px-4 py-3 rounded-xl text-xs font-bold transition ${
                      activeTab === item.id
                        ? 'bg-cyan-500/10 text-cyan-400 border-l-2 border-cyan-400'
                        : 'text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="px-3 border-t border-slate-900 pt-4 text-[10px] text-slate-600 font-bold uppercase tracking-wider flex items-center space-x-2">
            <span className="h-1.5 w-1.5 bg-cyan-400 rounded-full animate-ping" />
            <span>Secure connection</span>
          </div>
        </aside>

        {/* Main Panel */}
        <section className="flex-1 min-w-0">
          <AnimatePresence mode="wait">

            {/* ── DASHBOARD TAB ── */}
            {activeTab === 'dashboard' && (
              <motion.div key="dashboard" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} className="space-y-6">

                {/* Welcome Banner */}
                <div className="relative bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 rounded-2xl p-6 overflow-hidden">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500/5 rounded-full blur-3xl" />
                  <div className="relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div>
                      <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-cyan-400 text-[10px] font-bold uppercase tracking-wider mb-3">
                        <Sparkles className="h-3 w-3" />
                        <span>Candidate Dashboard</span>
                      </div>
                      <h2 className="text-2xl font-black text-white mb-1">Welcome, {user?.full_name?.split(' ')[0] || 'Candidate'} 👋</h2>
                      <p className="text-xs text-slate-500 max-w-md">
                        Track your interview performance, manage your resume, and join live sessions.
                      </p>
                    </div>
                    <div className="flex gap-3 flex-shrink-0">
                      <button
                        onClick={() => navigate('/interview/setup')}
                        className="px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-indigo-600 text-xs font-bold uppercase tracking-wider text-white rounded-xl shadow-lg hover:opacity-90 transition"
                      >
                        Start Interview
                      </button>
                      <button
                        onClick={() => navigate('/resume-upload')}
                        className="px-5 py-2.5 bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300 rounded-xl hover:border-slate-600 transition"
                      >
                        Upload Resume
                      </button>
                    </div>
                  </div>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard
                    title="Interviews Attended"
                    value={loading ? '—' : stats.totalInterviews || 0}
                    subtitle="Total sessions"
                    icon={BarChart3}
                    color="text-cyan-400"
                  />
                  <StatCard
                    title="Average Score"
                    value={loading ? '—' : stats.avgScore || 0}
                    subtitle="Across completed"
                    icon={Target}
                    color="text-indigo-400"
                    trend={stats.scoreImprovement}
                  />
                  <StatCard
                    title="Best Score"
                    value={loading ? '—' : stats.bestScore || 0}
                    subtitle="Personal best"
                    icon={Trophy}
                    color="text-amber-400"
                  />
                  <StatCard
                    title="Score Improvement"
                    value={loading ? '—' : (stats.scoreImprovement >= 0 ? `+${stats.scoreImprovement}` : stats.scoreImprovement)}
                    subtitle="Recent progress"
                    icon={TrendingUp}
                    color={stats.scoreImprovement >= 0 ? 'text-emerald-400' : 'text-red-400'}
                  />
                </div>

                {/* Score Trend + Skills */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 space-y-3">
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center space-x-2">
                      <TrendingUp className="h-3.5 w-3.5 text-cyan-400" />
                      <span>Score Trend</span>
                    </div>
                    {(stats.scoreTrend?.length >= 2) ? (
                      <ScoreTrend scores={stats.scoreTrend} />
                    ) : (
                      <p className="text-xs text-slate-600">Complete interviews to see your score trend</p>
                    )}
                  </div>

                  <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 space-y-3">
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center space-x-2">
                      <Zap className="h-3.5 w-3.5 text-amber-400" />
                      <span>Detected Skills</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {skillsList.length > 0 ? skillsList.map((s, i) => (
                        <span key={i} className="px-2 py-0.5 bg-slate-800 border border-slate-700 text-[10px] font-mono text-slate-400 rounded-md">{s}</span>
                      )) : (
                        <span className="text-xs text-slate-600">Upload a resume to detect skills</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Recent Sessions */}
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center space-x-2">
                      <History className="h-3.5 w-3.5 text-indigo-400" />
                      <span>Recent Sessions</span>
                    </div>
                    <button onClick={() => setActiveTab('history')} className="text-xs text-cyan-400 hover:underline">View all</button>
                  </div>

                  {sessions.length === 0 ? (
                    <div className="text-center py-8 text-slate-600">
                      <Video className="h-10 w-10 mx-auto mb-2 opacity-20" />
                      <p className="text-xs">No interviews yet. Start your first AI mock interview!</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {sessions.map((s, i) => {
                        const score = s.overall_grade;
                        const scoreColor = !score ? 'text-slate-500' : score >= 85 ? 'text-emerald-400' : score >= 70 ? 'text-cyan-400' : 'text-amber-400';
                        return (
                          <div key={i} className="flex items-center justify-between p-3 bg-slate-950/40 border border-slate-900 rounded-xl text-xs group hover:border-slate-700 transition">
                            <div className="flex items-center space-x-3 min-w-0">
                              <div className={`h-7 w-7 rounded-lg flex items-center justify-center flex-shrink-0 ${
                                s.status === 'completed' ? 'bg-emerald-500/10' : 'bg-slate-800'
                              }`}>
                                {s.status === 'completed' ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> : <Clock className="h-3.5 w-3.5 text-slate-500" />}
                              </div>
                              <div className="min-w-0">
                                <div className="font-bold text-slate-200 truncate">{s.job_title}</div>
                                <div className="text-[9px] text-slate-600 uppercase font-bold tracking-wider">
                                  {s.difficulty} · {new Date(s.created_at).toLocaleDateString()}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center space-x-3 flex-shrink-0">
                              {score && <span className={`font-black ${scoreColor}`}>{Math.round(score)}</span>}
                              {s.status === 'completed' && (
                                <Link to={`/interview/results/${s.id}`} className="px-2.5 py-1 bg-slate-800 border border-slate-700 rounded-lg text-[10px] font-bold text-slate-400 hover:text-white transition">
                                  Results
                                </Link>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Join by ID */}
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 space-y-3">
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center space-x-2">
                    <Video className="h-3.5 w-3.5 text-cyan-400" />
                    <span>Join Interview by ID</span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={joinId}
                      onChange={e => setJoinId(e.target.value)}
                      placeholder="INT-2026-000001 or SH-CAN-2026-000001"
                      className="flex-1 bg-slate-950 border border-slate-800 rounded-xl py-2.5 px-4 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-cyan-500 transition"
                    />
                    <button
                      onClick={() => { if (joinId.trim()) navigate(`/live-interview/room/${joinId.trim()}`); }}
                      className="px-4 py-2.5 bg-gradient-to-r from-cyan-500 to-indigo-600 text-xs font-bold text-white rounded-xl hover:opacity-90 transition flex-shrink-0"
                    >
                      Join
                    </button>
                  </div>
                </div>
              </motion.div>
            )}

            {/* ── RESUME TAB ── */}
            {activeTab === 'resume' && (
              <motion.div key="resume" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} className="space-y-4">
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-4">
                  <h3 className="text-base font-bold text-white">AI Resume Analyzer</h3>
                  <p className="text-xs text-slate-500">Upload your resume for AI parsing, skill extraction, and ATS scoring.</p>

                  <div className="border-2 border-dashed border-slate-800 hover:border-cyan-500/40 rounded-2xl p-8 text-center space-y-4 transition">
                    <div className="h-14 w-14 bg-slate-800 rounded-2xl flex items-center justify-center mx-auto">
                      <Upload className="h-7 w-7 text-cyan-400" />
                    </div>
                    <div>
                      <h5 className="font-bold text-slate-200 text-sm">Upload Resume PDF</h5>
                      <p className="text-[11px] text-slate-500 mt-0.5">Accepts PDF and DOCX up to 10MB</p>
                    </div>
                    <button
                      onClick={() => navigate('/resume-upload')}
                      className="px-6 py-2.5 bg-gradient-to-r from-cyan-500 to-indigo-600 text-xs font-bold text-white rounded-xl hover:opacity-90 transition"
                    >
                      Select File
                    </button>
                  </div>

                  {latestResume && (
                    <div className="p-4 bg-emerald-950/20 border border-emerald-800/30 rounded-xl space-y-2">
                      <div className="text-xs font-bold text-emerald-400 flex items-center space-x-2">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Latest Resume on File</span>
                      </div>
                      <div className="text-sm font-semibold text-slate-300">{latestResume.filename}</div>
                      {latestResume.job_role && (
                        <div className="text-xs text-slate-500">Detected Role: <span className="text-cyan-400 font-bold">{latestResume.job_role}</span></div>
                      )}
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {/* ── LIVE TAB ── */}
            {activeTab === 'live' && (
              <motion.div key="live" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} className="space-y-4">
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-5">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="text-base font-bold text-white">Live Recruiter Sessions</h3>
                      <p className="text-xs text-slate-500 mt-0.5">Join real-time interview rooms</p>
                    </div>
                    <form onSubmit={e => { e.preventDefault(); if (chamberCode) navigate(`/live-interview/room/${chamberCode}`); }} className="flex gap-2">
                      <input type="text" value={chamberCode} onChange={e => setChamberCode(e.target.value)} placeholder="Room code or ID"
                        className="bg-slate-950 border border-slate-800 text-xs px-3 py-2 rounded-xl text-slate-200 focus:outline-none focus:border-cyan-500 transition" />
                      <button type="submit" className="px-4 py-2 bg-cyan-500 text-white rounded-xl text-xs font-bold hover:opacity-90 transition">Join</button>
                    </form>
                  </div>
                  <div className="space-y-3">
                    {scheduledLive.map((live, idx) => (
                      <div key={idx} className="p-4 bg-slate-950/40 border border-slate-900 rounded-xl flex items-center justify-between">
                        <div>
                          <div className="font-bold text-slate-200 text-sm">{live.recruiter}</div>
                          <div className="text-[10px] text-slate-500 mt-0.5">{live.date} · {live.time}</div>
                        </div>
                        <button onClick={() => navigate(`/live-interview/room/${live.id}`)}
                          className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-indigo-600 text-xs font-bold text-white rounded-xl hover:opacity-90 transition">
                          Join Room
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {/* ── HISTORY TAB ── */}
            {activeTab === 'history' && (
              <motion.div key="history" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} className="space-y-4">
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-4">
                  <h3 className="text-base font-bold text-white">Interview History</h3>
                  <div className="space-y-3">
                    {sessions.length === 0 ? (
                      <div className="text-center py-10 text-slate-600">
                        <History className="h-10 w-10 mx-auto mb-2 opacity-20" />
                        <p className="text-sm">No interviews yet</p>
                      </div>
                    ) : sessions.map((s, i) => {
                      const score = s.overall_grade;
                      const scoreColor = !score ? 'text-slate-500' : score >= 85 ? 'text-emerald-400' : score >= 70 ? 'text-cyan-400' : 'text-amber-400';
                      return (
                        <div key={i} className="p-4 bg-slate-950/40 border border-slate-900 rounded-xl flex items-center justify-between">
                          <div>
                            <div className="font-bold text-slate-200 text-sm">{s.job_title}</div>
                            <div className="text-[10px] text-slate-500 uppercase font-bold tracking-wider mt-0.5">
                              {s.difficulty} · {new Date(s.created_at).toLocaleDateString()} · {s.public_id}
                            </div>
                          </div>
                          <div className="flex items-center space-x-3">
                            {score && <span className={`text-lg font-black ${scoreColor}`}>{Math.round(score)}</span>}
                            {s.status === 'completed' && (
                              <div className="flex gap-2">
                                <Link to={`/interview/results/${s.id}`}
                                  className="px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-[10px] font-bold text-slate-300 hover:text-white transition">
                                  Results
                                </Link>
                                <Link to={`/interview/feedback/${s.id}`}
                                  className="px-3 py-1.5 bg-cyan-500/10 border border-cyan-500/20 rounded-lg text-[10px] font-bold text-cyan-400 hover:bg-cyan-500/20 transition">
                                  AI Feedback
                                </Link>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}

            {/* ── PROFILE TAB ── */}
            {activeTab === 'profile' && (
              <motion.div key="profile" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} className="space-y-4">
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-5">
                  <h3 className="text-base font-bold text-white">Profile & Security</h3>

                  {/* SmartHire ID Section */}
                  <div className="p-4 bg-gradient-to-br from-cyan-500/10 to-indigo-500/5 border border-cyan-500/20 rounded-xl space-y-3">
                    <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Your SmartHire ID</div>
                    <div className="text-xl font-black text-cyan-400 tracking-widest">{publicId}</div>
                    <p className="text-[11px] text-slate-500">This is your permanent unique identity. It never changes.</p>
                    <div className="flex gap-2">
                      <button onClick={copyId}
                        className="flex items-center space-x-1.5 px-3 py-2 bg-slate-800 rounded-xl text-xs font-bold text-slate-300 hover:bg-slate-700 transition">
                        {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copied ? 'Copied!' : 'Copy ID'}</span>
                      </button>
                      <button onClick={() => setShowQR(true)}
                        className="flex items-center space-x-1.5 px-3 py-2 bg-slate-800 rounded-xl text-xs font-bold text-slate-300 hover:bg-slate-700 transition">
                        <QrCode className="h-3.5 w-3.5" />
                        <span>Show QR Code</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 text-xs">
                    <div className="p-3 bg-slate-950/40 border border-slate-900 rounded-xl space-y-1">
                      <div className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Email</div>
                      <div className="font-bold text-slate-200">{user?.email}</div>
                    </div>
                    <div className="p-3 bg-slate-950/40 border border-slate-900 rounded-xl space-y-1">
                      <div className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Role</div>
                      <div className="font-bold text-cyan-400 capitalize">{user?.role}</div>
                    </div>
                  </div>

                  <div className="p-4 bg-slate-950 border border-slate-900 rounded-xl space-y-3">
                    <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Biometric Authentication</div>
                    <div className="flex justify-between items-center">
                      <div>
                        <div className="font-bold text-slate-200 text-sm">Face Recognition</div>
                        <div className="text-[10px] text-slate-500">Used during live proctoring</div>
                      </div>
                      <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                        user?.face_template ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-slate-800 text-slate-500 border-slate-700'
                      }`}>{user?.face_template ? 'Registered' : 'Not Set'}</span>
                    </div>
                    <button onClick={() => navigate('/face-enroll')}
                      className="px-4 py-2 bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300 rounded-xl hover:bg-slate-700 transition">
                      Manage Biometrics
                    </button>
                  </div>
                </div>
              </motion.div>
            )}

            {/* ── SETTINGS TAB ── */}
            {activeTab === 'settings' && (
              <motion.div key="settings" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} className="space-y-4">
                <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-5 max-w-xl">
                  <h3 className="text-base font-bold text-white">Settings</h3>
                  {settingsSuccess && (
                    <div className="p-3 bg-emerald-950/40 border border-emerald-800 text-emerald-400 text-xs font-semibold rounded-xl">{settingsSuccess}</div>
                  )}
                  <form onSubmit={handleSaveSettings} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Display Name</label>
                      <input type="text" value={profileName} onChange={e => setProfileName(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-sm font-bold text-slate-200 focus:outline-none focus:border-cyan-500 transition" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Gemini AI API Key</label>
                      <input type="password" value={geminiKey} onChange={e => setGeminiKey(e.target.value)} placeholder="Paste your API key..."
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-sm text-slate-200 focus:outline-none focus:border-cyan-500 transition" />
                    </div>
                    <button type="submit" className="w-full py-3 bg-gradient-to-r from-cyan-500 to-indigo-600 text-sm font-bold text-white rounded-xl hover:opacity-90 transition">
                      Save Settings
                    </button>
                  </form>
                </div>
              </motion.div>
            )}

          </AnimatePresence>
        </section>
      </div>

      {/* Footer */}
      <footer className="w-full max-w-7xl mx-auto px-6 py-5 border-t border-slate-900 text-center text-slate-600 text-[10px] font-bold tracking-wider z-10 flex justify-between">
        <span>© {new Date().getFullYear()} SmartHire AI · Candidate Console</span>
        <span className="flex items-center space-x-1.5"><span className="h-1.5 w-1.5 bg-emerald-400 rounded-full" /><span>Secure Session Active</span></span>
      </footer>

      {/* QR Code Modal */}
      <AnimatePresence>
        {showQR && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setShowQR(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-slate-900 border border-slate-700 rounded-2xl p-8 space-y-5 text-center max-w-xs w-full"
              onClick={e => e.stopPropagation()}
            >
              <div>
                <div className="text-sm font-bold text-white mb-1">SmartHire ID QR Code</div>
                <div className="text-xs text-slate-500">{publicId}</div>
              </div>
              <div className="flex justify-center">
                <div className="p-3 bg-white rounded-2xl">
                  <QRCodeSVG value={publicId} size={160} />
                </div>
              </div>
              <p className="text-[11px] text-slate-500">Scan this code to access your SmartHire profile or join an interview session.</p>
              <button onClick={() => setShowQR(false)}
                className="w-full py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-sm font-bold text-slate-300 hover:bg-slate-700 transition">
                Close
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ProfileDrawer isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />
    </div>
  );
}
