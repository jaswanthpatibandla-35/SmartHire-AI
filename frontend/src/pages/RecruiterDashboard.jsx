import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Brain, FileText, Key, User, History,
  LayoutDashboard, Users, Video, Calendar, LogOut, Sparkles, Sliders, BookOpen, Trash2, Download
} from 'lucide-react';
import { FaUserCircle, FaSpinner } from 'react-icons/fa';

export default function RecruiterDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('dashboard'); // dashboard, candidates, schedule, live, bank, settings
  const [stats, setStats] = useState({ totalCandidates: 0, completedInterviews: 0, pendingInterviews: 0, avgScore: 0 });
  const [candidatesList, setCandidatesList] = useState([]);
  const [recentSessions, setRecentSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  // Settings states
  const [geminiKey, setGeminiKey] = useState(localStorage.getItem('GEMINI_API_KEY') || '');
  const [profileName, setProfileName] = useState(user?.full_name || '');
  const [settingsSuccess, setSettingsSuccess] = useState('');

  // Scheduler states
  const [schedCandidateEmail, setSchedCandidateEmail] = useState('');
  const [schedDate, setSchedDate] = useState('');
  const [schedTime, setSchedTime] = useState('');
  const [generatedChamberLink, setGeneratedChamberLink] = useState('');

  // SmartHire ID invite states
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResult, setSearchResult] = useState(null);
  const [searchError, setSearchError] = useState('');
  const [searching, setSearching] = useState(false);
  
  const [inviteSuccess, setInviteSuccess] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [inviteLink, setInviteLink] = useState('');
  const [jobTitle, setJobTitle] = useState('Senior Full Stack Developer');

  const handleSearchCandidate = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    setSearchError('');
    setSearchResult(null);
    setInviteSuccess(false);
    try {
      const res = await axios.get(`/api/search?query=${encodeURIComponent(searchQuery.trim())}`);
      if (res.data.candidates && res.data.candidates.length > 0) {
        setSearchResult(res.data.candidates[0]);
      } else {
        setSearchError("No candidate profile found matching that SmartHire ID, username, or email.");
      }
    } catch (err) {
      setSearchError("Error searching candidate profile.");
    } finally {
      setSearching(false);
    }
  };

  const handleInviteCandidate = async (e) => {
    e.preventDefault();
    if (!searchResult) return;
    try {
      const randomPart = Math.random().toString(36).substring(2, 8).toUpperCase();
      const code = `TECH-${randomPart}`;
      setInviteCode(code);
      
      const shareRes = await axios.post('/api/sharing/generate', {
        resource_type: "profile",
        resource_id: searchResult.public_id,
        expires_in_seconds: 3600 * 24 * 7 // 7 days
      });
      
      setInviteLink(`${window.location.origin}${shareRes.data.secure_link}`);
      setInviteSuccess(true);
    } catch (err) {
      console.error("Failed to generate secure invite", err);
    }
  };

  // Question Bank CRUD states
  const [bankQuestions, setBankQuestions] = useState([
    { id: 1, text: "What is your experience with React Hooks? Explain the difference between useMemo and useCallback.", type: "React Development", diff: "Medium" },
    { id: 2, text: "Describe how REST API routing and CORS work inside standard FastAPI endpoints.", type: "FastAPI Development", diff: "Medium" },
    { id: 3, text: "Explain the differences between PostgreSQL relational joins and NoSQL document architectures.", type: "Databases", diff: "Hard" },
    { id: 4, text: "Describe a scenario where you integrated Docker and orchestration pipelines to package microservices.", type: "DevOps", diff: "Hard" }
  ]);
  const [newQuestionText, setNewQuestionText] = useState('');
  const [newQuestionType, setNewQuestionType] = useState('React Development');
  const [newQuestionDiff, setNewQuestionDiff] = useState('Medium');
  const [editingQuestionId, setEditingQuestionId] = useState(null);
  const [editingText, setEditingText] = useState('');
  const [editingType, setEditingType] = useState('React Development');
  const [editingDiff, setEditingDiff] = useState('Medium');

  const fetchData = async () => {
    setLoading(true);
    try {
      const [dashRes, candRes] = await Promise.all([
        axios.get('/api/recruiter/dashboard'),
        axios.get('/api/recruiter/candidates')
      ]);
      setStats(dashRes.data.stats);
      setRecentSessions(dashRes.data.recentSessions || []);
      setCandidatesList(candRes.data || []);
    } catch (err) {
      console.error("Failed to sync recruiter dashboard data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleDeleteSession = async (sessionId) => {
    if (!window.confirm("Are you sure you want to delete this session? This action cannot be undone.")) return;
    try {
      await axios.delete(`/api/recruiter/sessions/${sessionId}`);
      fetchData(); // Refresh data
    } catch (err) {
      console.error("Failed to delete session", err);
      alert("Failed to delete session.");
    }
  };

  const handleDownloadReports = () => {
    if (!recentSessions || recentSessions.length === 0) {
      alert("No sessions available to download.");
      return;
    }
    const headers = ["Session ID,Candidate Name,Candidate Email,Job Title,Status,Score,Date\n"];
    const csvContent = headers.concat(recentSessions.map(s => {
      return `"${s.id}","${s.candidate_name}","${s.candidate_email}","${s.job_title}","${s.status}","${s.overall_grade || 'N/A'}","${new Date(s.created_at).toLocaleString()}"`;
    })).join("\n");
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smarthire_admin_report_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleSaveSettings = (e) => {
    e.preventDefault();
    if (geminiKey) {
      localStorage.setItem('GEMINI_API_KEY', geminiKey);
    } else {
      localStorage.removeItem('GEMINI_API_KEY');
    }
    setSettingsSuccess("Configuration saved successfully!");
    setTimeout(() => setSettingsSuccess(''), 3000);
  };

  // Mock scheduler handler
  const handleScheduleInterview = (e) => {
    e.preventDefault();
    if (schedCandidateEmail && schedDate && schedTime) {
      const code = `live-${Math.floor(Math.random() * 9000) + 1000}`;
      setGeneratedChamberLink(`${window.location.origin}/live-interview/room/${code}`);
    }
  };

  const handleAddQuestion = (e) => {
    e.preventDefault();
    if (!newQuestionText.trim()) return;
    const newQ = {
      id: Date.now(),
      text: newQuestionText.trim(),
      type: newQuestionType,
      diff: newQuestionDiff
    };
    setBankQuestions(prev => [...prev, newQ]);
    setNewQuestionText('');
  };

  const handleDeleteQuestion = (id) => {
    setBankQuestions(prev => prev.filter(q => q.id !== id));
  };

  const handleStartEdit = (q) => {
    setEditingQuestionId(q.id);
    setEditingText(q.text);
    setEditingType(q.type);
    setEditingDiff(q.diff);
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    setBankQuestions(prev => prev.map(q => {
      if (q.id === editingQuestionId) {
        return { ...q, text: editingText.trim(), type: editingType, diff: editingDiff };
      }
      return q;
    }));
    setEditingQuestionId(null);
    setEditingText('');
  };

  return (
    <div className="min-h-screen bg-[#070A13] text-slate-100 flex flex-col justify-between relative overflow-hidden">
      {/* Background radial overlays */}
      <div className="absolute top-20 left-10 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-20 right-10 w-96 h-96 bg-accentPink/5 rounded-full blur-3xl pointer-events-none"></div>

      {/* Navigation Header */}
      <nav className="w-full border-b border-slate-900 bg-slate-950/40 backdrop-blur-md px-6 py-4 flex items-center justify-between z-30 sticky top-0">
        <Link to="/" className="flex items-center space-x-2">
          <Brain className="h-8 w-8 text-accentPink" />
          <span className="text-base font-bold text-white tracking-wide">Smart<span className="text-accentPink">Hire</span> AI</span>
        </Link>

        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2 bg-slate-900 border border-slate-850 px-3 py-1.5 rounded-xl">
            <div className="h-6 w-6 rounded-lg bg-accentPink/10 flex items-center justify-center font-bold text-xs text-accentPink">
              {user?.full_name?.charAt(0) || 'R'}
            </div>
            <span className="text-xs font-bold text-slate-300 hidden sm:inline">{user?.full_name || 'Recruiter'}</span>
          </div>
          <button 
            onClick={logout}
            className="p-2 rounded-xl bg-slate-950 border border-slate-900 text-slate-400 hover:text-red-400 transition"
            title="Sign Out"
          >
            <LogOut className="h-4.5 w-4.5" />
          </button>
        </div>
      </nav>

      {/* Main Workspace Frame split */}
      <div className="flex flex-1 max-w-7xl w-full mx-auto px-6 py-8 gap-8 items-stretch z-10">
        
        {/* ================= LEFT SIDEBAR ================= */}
        <aside className="w-64 flex-shrink-0 bg-slate-950/50 border border-slate-900 rounded-3xl p-5 hidden md:flex flex-col justify-between">
          <div className="space-y-6">
            <div className="space-y-1.5 px-3">
              <span className="text-[9px] text-slate-500 font-bold uppercase tracking-widest leading-none block">Admin & Recruiter Space</span>
              <h3 className="text-sm font-bold text-white">Management Console</h3>
            </div>

            <nav className="flex flex-col space-y-1">
              {[
                { id: 'dashboard', label: 'Console Home', icon: LayoutDashboard },
                { id: 'candidates', label: 'Candidates database', icon: Users },
                { id: 'schedule', label: 'Schedule Interview', icon: Calendar },
                { id: 'live', label: 'Active Live Rooms', icon: Video },
                { id: 'bank', label: 'Question Bank', icon: BookOpen },
                { id: 'settings', label: 'Key Config', icon: Sliders }
              ].map(item => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`flex items-center space-x-3 px-4 py-3 rounded-xl text-xs font-bold transition ${
                      activeTab === item.id 
                        ? 'bg-accentPink/10 text-accentPink border-l-2 border-accentPink' 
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

          <div className="px-3 border-t border-slate-900 pt-4 text-[10px] text-slate-650 font-bold uppercase tracking-wider flex items-center space-x-2">
            <span className="h-1.5 w-1.5 bg-accentPink rounded-full animate-ping"></span>
            <span>Security audit active</span>
          </div>
        </aside>

        {/* ================= RIGHT MAIN PANEL ================= */}
        <section className="flex-1 min-w-0">
          <AnimatePresence mode="wait">
            
            {/* Tab 1: Dashboard Home */}
            {activeTab === 'dashboard' && (
              <motion.div
                key="dashboard"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="space-y-6"
              >
                {/* Hero banner */}
                <div className="relative glow-card p-6 bg-glass-grad border-slate-850 rounded-3xl flex flex-col sm:flex-row justify-between items-center gap-6 overflow-hidden">
                  <div className="space-y-3 text-center sm:text-left">
                    <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-850 text-accentPink text-[10px] font-bold uppercase tracking-wider">
                      <Sparkles className="h-3 w-3" />
                      <span>Pipeline Funnel Command</span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-black text-white">Welcome, {user?.full_name?.split(' ')[0] || 'Recruiter'}</h2>
                    <p className="text-xs text-slate-450 max-w-md leading-relaxed">
                      Evaluate candidates technical mock submissions, grade behaviorals, or schedule collaborative zoom coding rooms.
                    </p>
                  </div>
                  
                  <div className="flex gap-3">
                    <button 
                      onClick={() => setActiveTab('schedule')}
                      className="px-5 py-3 bg-gradient-to-r from-cyan-500 to-accentPink text-xs font-bold uppercase tracking-wider text-white rounded-xl shadow-neon"
                    >
                      Schedule Coder
                    </button>
                    <button 
                      onClick={() => setActiveTab('candidates')}
                      className="px-5 py-3 bg-slate-900 border border-slate-800 text-xs font-bold uppercase text-slate-350 rounded-xl transition"
                    >
                      Candidates database
                    </button>
                  </div>
                </div>

                {/* Scorecards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { title: 'Total Candidates', score: stats.totalCandidates, desc: 'Parsed resume files' },
                    { title: 'Completed Mocks', score: stats.completedInterviews, desc: 'Graded scorecards' },
                    { title: 'Pending Actions', score: stats.pendingInterviews, desc: 'Awaiting review' },
                    { title: 'Average Pool score', score: `${stats.avgScore}%`, desc: 'Across all profiles' }
                  ].map((card, idx) => (
                    <div key={idx} className="glow-card p-5 bg-slate-950/40 border-slate-900 text-center space-y-1.5">
                      <span className="text-[9px] text-slate-500 font-bold uppercase block tracking-wider">{card.title}</span>
                      <span className="text-2xl font-black text-white">{card.score}</span>
                      <span className="text-[9px] text-slate-650 font-bold block">{card.desc}</span>
                    </div>
                  ))}
                </div>

                {/* Recent Activity Table */}
                <div className="glow-card p-5 space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-slate-350 block">Recent Assessment Submissions</span>
                    <button 
                      onClick={handleDownloadReports}
                      className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-lg text-[10px] font-bold text-slate-300 flex items-center space-x-1.5 transition"
                    >
                      <Download className="h-3 w-3" />
                      <span>Download Reports CSV</span>
                    </button>
                  </div>
                  <div className="space-y-2">
                    {recentSessions.map((s, idx) => (
                      <div key={idx} className="p-4 bg-slate-950/40 border border-slate-900 rounded-2xl flex justify-between items-center text-xs">
                        <div className="space-y-0.5">
                          <span className="font-bold text-slate-200">{s.candidate_name}</span>
                          <span className="text-[9px] text-slate-500 font-semibold block">{s.job_title} &bull; {s.difficulty}</span>
                        </div>

                        <div className="flex items-center space-x-4">
                          {s.overall_grade ? (
                            <span className="font-black text-cyan-400">{s.overall_grade}% score</span>
                          ) : (
                            <span className="text-slate-600 font-bold">In Progress</span>
                          )}
                          <Link to={`/interview/results/${s.id}`} className="px-3.5 py-1.5 bg-slate-900 border border-slate-850 rounded text-[10px] font-bold text-slate-300 hover:text-white transition">Review</Link>
                          <button onClick={() => handleDeleteSession(s.id)} className="p-1.5 bg-red-950/20 text-red-400 hover:bg-red-500 hover:text-white rounded transition" title="Delete Session">
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {/* Tab 2: Candidates database */}
            {activeTab === 'candidates' && (
              <motion.div
                key="candidates"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="glow-card p-6 space-y-4"
              >
                <div>
                  <h3 className="text-base font-bold text-white uppercase tracking-wider block">Applicants database</h3>
                  <p className="text-xs text-slate-500">Overview of all candidate profiles parsed</p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-900 text-slate-500 font-bold uppercase tracking-wider">
                        <th className="py-3 px-4">Candidate Name</th>
                        <th className="py-3 px-4">Skills Detected</th>
                        <th className="py-3 px-4">Latest Score</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {candidatesList.map((cand, idx) => (
                        <tr key={idx} className="border-b border-slate-950 hover:bg-slate-950/20 transition">
                          <td className="py-4 px-4 font-bold text-slate-200">
                            <p>{cand.name}</p>
                            <span className="text-[10px] text-accentPink font-semibold tracking-wider block mt-0.5">{cand.id}</span>
                            <span className="text-[10px] text-slate-650 block">{cand.email}</span>
                          </td>
                          <td className="py-4 px-4 text-slate-400">
                            <div className="flex flex-wrap gap-1 max-w-sm">
                              {cand.skills !== 'None uploaded' ? cand.skills.split(', ').slice(0, 4).map((s, index) => (
                                <span key={index} className="px-1.5 py-0.5 bg-slate-900 border border-slate-850 rounded text-[9px] text-slate-500">
                                  {s}
                                </span>
                              )) : "No Resume Uploaded"}
                            </div>
                          </td>
                          <td className="py-4 px-4 font-bold text-slate-200">
                            {cand.latest_score !== null ? `${cand.latest_score}%` : "Not graded"}
                          </td>
                          <td className="py-4 px-4">
                            <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase border ${
                              cand.status === 'completed' 
                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                                : 'bg-slate-900 text-slate-500 border-slate-800'
                            }`}>
                              {cand.status}
                            </span>
                          </td>
                          <td className="py-4 px-4">
                            <button onClick={() => alert(`Candidate Skills: ${cand.skills}\nPublic ID: ${cand.id}`)} className="text-accentPink hover:underline">Inspect Profile</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}

            {/* Tab 3: Schedule Interview */}
            {activeTab === 'schedule' && (
              <motion.div
                key="schedule"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start"
              >
                {/* Finder Panel */}
                <div className="glow-card p-6 space-y-6">
                  <div>
                    <h3 className="text-base font-bold text-white uppercase tracking-wider block">Candidate SmartHire ID Finder</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Search and verify candidates before issuing invitations</p>
                  </div>

                  <form onSubmit={handleSearchCandidate} className="space-y-4 text-xs">
                    <div className="space-y-1.5">
                      <label className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Candidate SmartHire ID, Username, or Email</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          required
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="e.g. SH-CAN-2026-000001 or candidate@smarthire.ai"
                          className="flex-1 bg-slate-950 border border-slate-900 rounded-xl py-3 px-4 text-slate-200 focus:outline-none"
                        />
                        <button type="submit" disabled={searching} className="px-5 bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 font-bold rounded-xl transition">
                          {searching ? "Searching..." : "Find"}
                        </button>
                      </div>
                    </div>
                  </form>

                  {searchError && (
                    <div className="p-3 bg-red-950/20 border border-red-900 rounded-xl text-xs text-red-400 text-center">
                      {searchError}
                    </div>
                  )}

                  {searchResult && (
                    <div className="p-4 bg-slate-950 border border-slate-900 rounded-2xl space-y-4">
                      <div className="flex items-center space-x-3">
                        <div className="h-10 w-10 bg-accentPink/15 border border-accentPink/35 text-accentPink rounded-xl flex items-center justify-center font-bold">
                          {searchResult.name.charAt(0)}
                        </div>
                        <div>
                          <span className="font-bold text-slate-200 text-sm block">{searchResult.name}</span>
                          <span className="text-[10px] text-accentPink font-semibold tracking-wider block">{searchResult.public_id}</span>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-400 font-bold">
                        <div>Username: <span className="text-slate-200 font-medium">{searchResult.username || "None"}</span></div>
                        <div>Email: <span className="text-slate-200 font-medium">{searchResult.email}</span></div>
                      </div>

                      <button onClick={handleInviteCandidate} className="w-full py-3 bg-gradient-to-r from-cyan-500 to-accentPink text-[10px] font-bold uppercase tracking-wider text-white rounded-xl shadow-neon">
                        Select Candidate & Generate Invite
                      </button>
                    </div>
                  )}
                </div>

                {/* Inviter Panel */}
                <div className="glow-card p-6 space-y-6">
                  <div>
                    <h3 className="text-base font-bold text-white uppercase tracking-wider block">Invite Generator</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Secure invitation payload with access tracking</p>
                  </div>

                  {inviteSuccess ? (
                    <div className="space-y-4 text-xs">
                      <div className="p-4 bg-slate-950 border border-slate-900 rounded-2xl space-y-3">
                        <div className="flex justify-between items-center border-b border-slate-900 pb-2">
                          <span className="font-bold text-slate-200 block">Invitation Code:</span>
                          <span className="font-mono text-xs font-bold text-accentPink tracking-widest">{inviteCode}</span>
                        </div>
                        <div className="space-y-1">
                          <span className="font-bold text-slate-200 block">Secure Signed Sharing URL:</span>
                          <a href={inviteLink} className="text-cyan-400 font-semibold break-all hover:underline">{inviteLink}</a>
                        </div>
                        <p className="text-[10px] text-slate-500">Copy this URL to share access securely with the candidate. Token expires in 7 days.</p>
                      </div>

                      {/* QR Code Container */}
                      <div className="flex flex-col items-center justify-center p-4 bg-slate-950 border border-slate-900 rounded-2xl space-y-2">
                        <span className="font-bold text-slate-200 text-center block">Candidate Profile QR Code Access</span>
                        <img 
                          src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(inviteLink)}`} 
                          alt="Verification QR Code" 
                          className="h-32 w-32 bg-white p-2 rounded-xl border border-slate-800 shadow-lg"
                        />
                        <span className="text-[9px] text-slate-550">Scan this QR to verify candidate and launch session</span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center p-12 bg-slate-950/20 border border-dashed border-slate-900 rounded-2xl text-center space-y-2">
                      <Key className="h-8 w-8 text-slate-600 animate-pulse" />
                      <span className="font-bold text-slate-400">Generate Secure Invite Credentials</span>
                      <p className="text-[10px] text-slate-550 max-w-xs">Use the candidate finder on the left to verify a candidate and unlock the invite credentials generator.</p>
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {/* Tab 4: Active Live Rooms */}
            {activeTab === 'live' && (
              <motion.div
                key="live"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="glow-card p-6 space-y-6"
              >
                <div>
                  <h3 className="text-base font-bold text-white uppercase tracking-wider block">Active Live Recruiter Chambers</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Click join to enter the collaborative zoom spaces</p>
                </div>

                <div className="space-y-3">
                  {[
                    { id: 'live-3829', candidate: 'Jaswanth Patibandla', role: 'Software Engineer Round', date: 'Today', time: '11:00 AM' },
                    { id: 'live-4910', candidate: 'Suresh Kumar', role: 'Frontend Coder Round', date: 'Tomorrow', time: '02:00 PM' }
                  ].map((room, idx) => (
                    <div key={idx} className="p-4 bg-slate-950/40 border border-slate-900 rounded-2xl flex justify-between items-center text-xs">
                      <div className="space-y-0.5">
                        <span className="font-bold text-slate-200">{room.candidate} ({room.role})</span>
                        <span className="text-[10px] text-slate-500 font-semibold block">{room.date} at {room.time}</span>
                      </div>

                      <button 
                        onClick={() => navigate(`/live-interview/room/${room.id}`)}
                        className="px-4.5 py-2.5 bg-gradient-to-r from-cyan-500 to-accentPink text-[10px] font-bold uppercase text-white rounded-xl shadow-neon"
                      >
                        Join Chamber
                      </button>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Tab 5: Question templates */}
            {activeTab === 'bank' && (
              <motion.div
                key="bank"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="glow-card p-6 space-y-6"
              >
                <div className="flex justify-between items-center border-b border-slate-900 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-white uppercase tracking-wider block">Question Bank Manager</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Create, modify, and categorize interview evaluation prompt templates</p>
                  </div>
                </div>

                {/* Edit Form / Create Form switcher */}
                {editingQuestionId ? (
                  <form onSubmit={handleSaveEdit} className="p-4 bg-slate-950/60 border border-indigo-500/20 rounded-2xl space-y-3 text-xs">
                    <span className="text-[10px] text-cyan-400 font-bold uppercase tracking-wider block">Edit Question Template</span>
                    <div className="space-y-1.5">
                      <label className="text-slate-400 font-bold uppercase text-[9px]">Question Text</label>
                      <textarea
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value)}
                        rows="2"
                        className="w-full bg-slate-950 border border-slate-900 rounded-xl py-2 px-3 text-slate-200"
                        required
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-slate-400 text-[9px] font-bold uppercase">Category</label>
                        <select
                          value={editingType}
                          onChange={(e) => setEditingType(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-900 rounded-xl py-2 px-3 text-slate-300 font-bold"
                        >
                          <option value="React Development">React Development</option>
                          <option value="FastAPI Development">FastAPI Development</option>
                          <option value="Databases">Databases</option>
                          <option value="DevOps">DevOps</option>
                          <option value="HR Question">HR Question</option>
                          <option value="Behavioral">Behavioral</option>
                          <option value="System Design">System Design</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-slate-400 text-[9px] font-bold uppercase">Difficulty</label>
                        <select
                          value={editingDiff}
                          onChange={(e) => setEditingDiff(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-900 rounded-xl py-2 px-3 text-slate-300 font-bold"
                        >
                          <option value="Easy">Easy</option>
                          <option value="Medium">Medium</option>
                          <option value="Hard">Hard</option>
                        </select>
                      </div>
                    </div>
                    <div className="flex gap-2 pt-1">
                      <button type="submit" className="px-4 py-2 bg-cyan-500 text-white font-bold rounded-xl text-[10px] uppercase">
                        Save Changes
                      </button>
                      <button type="button" onClick={() => setEditingQuestionId(null)} className="px-4 py-2 bg-slate-900 text-slate-400 rounded-xl text-[10px] uppercase">
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleAddQuestion} className="p-4 bg-slate-950/40 border border-slate-900 rounded-2xl space-y-3 text-xs">
                    <span className="text-[10px] text-cyan-400 font-bold uppercase tracking-wider block">Add New Question Template</span>
                    <div className="space-y-1.5">
                      <label className="text-slate-400 font-bold uppercase text-[9px]">Question Prompts Text</label>
                      <input
                        type="text"
                        value={newQuestionText}
                        onChange={(e) => setNewQuestionText(e.target.value)}
                        placeholder="Explain dynamic memory leaks in JavaScript applications..."
                        className="w-full bg-slate-950 border border-slate-900 rounded-xl py-3 px-4 text-slate-200"
                        required
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-slate-400 text-[9px] font-bold uppercase">Category</label>
                        <select
                          value={newQuestionType}
                          onChange={(e) => setNewQuestionType(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-900 rounded-xl py-2 px-3 text-slate-300 font-bold"
                        >
                          <option value="React Development">React Development</option>
                          <option value="FastAPI Development">FastAPI Development</option>
                          <option value="Databases">Databases</option>
                          <option value="DevOps">DevOps</option>
                          <option value="HR Question">HR Question</option>
                          <option value="Behavioral">Behavioral</option>
                          <option value="System Design">System Design</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-slate-400 text-[9px] font-bold uppercase">Difficulty</label>
                        <select
                          value={newQuestionDiff}
                          onChange={(e) => setNewQuestionDiff(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-900 rounded-xl py-2 px-3 text-slate-300 font-bold"
                        >
                          <option value="Easy">Easy</option>
                          <option value="Medium">Medium</option>
                          <option value="Hard">Hard</option>
                        </select>
                      </div>
                    </div>
                    <button type="submit" className="w-full py-3 bg-gradient-to-r from-cyan-500 to-accentPink font-bold text-white text-[10px] uppercase rounded-xl shadow-neon">
                      Create Question
                    </button>
                  </form>
                )}

                {/* List Questions */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  {bankQuestions.map((q) => (
                    <div key={q.id} className="p-4 bg-slate-950/40 border border-slate-900 rounded-2xl flex flex-col justify-between space-y-3">
                      <div>
                        <div className="flex justify-between items-center text-[9px] font-bold">
                          <span className="text-accentPink uppercase">{q.type}</span>
                          <span className={`px-2 py-0.5 rounded border ${
                            q.diff === 'Hard' 
                              ? 'bg-red-500/10 text-red-400 border-red-500/20' 
                              : q.diff === 'Medium' 
                              ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' 
                              : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                          }`}>{q.diff}</span>
                        </div>
                        <p className="font-bold text-slate-200 leading-relaxed mt-2">{q.text}</p>
                      </div>

                      <div className="flex gap-2 border-t border-slate-900/60 pt-2 text-[10px]">
                        <button
                          onClick={() => handleStartEdit(q)}
                          className="px-3 py-1 bg-slate-900 border border-slate-850 hover:text-white rounded transition text-slate-400 font-bold"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDeleteQuestion(q.id)}
                          className="px-3 py-1 bg-red-950/10 border border-red-900/20 text-red-400 hover:bg-red-950/20 rounded transition font-bold"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Tab 6: Key Config */}
            {activeTab === 'settings' && (
              <motion.div
                key="settings"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="glow-card p-6 max-w-xl mx-auto space-y-6"
              >
                <div>
                  <h3 className="text-base font-bold text-white uppercase tracking-wider block">Recruiter Profile & Security Settings</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Manage token credentials, personal information, and biometric key registries</p>
                </div>

                {settingsSuccess && (
                  <div className="p-3 bg-emerald-950/40 border border-emerald-800 text-emerald-400 text-xs font-semibold rounded-xl text-center">
                    {settingsSuccess}
                  </div>
                )}

                <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
                  <div className="space-y-1.5">
                    <label className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Name</label>
                    <input
                      type="text"
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-900 rounded-xl py-3 px-4 font-bold text-slate-200"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Gemini AI API Key</label>
                    <input
                      type="password"
                      value={geminiKey}
                      onChange={(e) => setGeminiKey(e.target.value)}
                      placeholder="Paste key to activate custom LLM generation..."
                      className="w-full bg-slate-950 border border-slate-900 rounded-xl py-3 px-4 text-slate-200"
                    />
                  </div>

                  <button type="submit" className="w-full py-3.5 bg-gradient-to-r from-cyan-500 to-accentPink text-xs font-bold uppercase text-white rounded-xl shadow-neon">
                    Save Profile Changes
                  </button>
                </form>

                {/* Biometric Registry Settings */}
                <div className="p-4 bg-slate-950 border border-slate-900 rounded-2xl space-y-3 text-xs">
                  <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block font-bold">Biometric Credentials Setup</span>
                  
                  <div className="flex justify-between items-center">
                    <div className="space-y-0.5">
                      <span className="font-bold text-slate-200 block">Face ID Authentication Profile</span>
                      <span className="text-[9px] text-slate-500 block">Identity scans database template</span>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold border ${
                      user?.face_template 
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                        : 'bg-slate-900 text-slate-500 border-slate-800'
                    }`}>
                      {user?.face_template ? 'Registered' : 'Not Configured'}
                    </span>
                  </div>

                  <div className="h-px bg-slate-900/60"></div>

                  <div className="flex justify-between items-center">
                    <div className="space-y-0.5">
                      <span className="font-bold text-slate-200 block">Fingerprint Passkey ID</span>
                      <span className="text-[9px] text-slate-500 block">Local WebAuthn credentials</span>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold border ${
                      user?.fingerprint_registered 
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                        : 'bg-slate-900 text-slate-500 border-slate-800'
                    }`}>
                      {user?.fingerprint_registered ? 'Registered' : 'Not Configured'}
                    </span>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button 
                      onClick={() => navigate('/face-enroll')}
                      className="px-3.5 py-2 bg-slate-900 hover:bg-slate-850 border border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-350 hover:text-white rounded-xl transition"
                    >
                      Configure Biometrics
                    </button>
                    {user?.fingerprint_registered && (
                      <button 
                        onClick={async () => {
                          if (window.confirm("Remove registered passkey keys?")) {
                            await axios.delete('/api/auth/webauthn/credential');
                            alert("Fingerprint passkey credentials removed.");
                            window.location.reload();
                          }
                        }}
                        className="px-3.5 py-2 bg-red-950/20 hover:bg-red-950/30 border border-red-900/30 text-[10px] font-bold uppercase tracking-wider text-red-400 rounded-xl transition"
                      >
                        Remove Passkey
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-3.5 bg-slate-950/40 border border-slate-900 rounded-xl grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-[8px] text-slate-550 font-bold uppercase block">Last Login Date</span>
                    <span className="font-bold text-slate-400">Today</span>
                  </div>
                  <div>
                    <span className="text-[8px] text-slate-550 font-bold uppercase block">Scope Access Node</span>
                    <span className="font-bold text-slate-400">SmartHire Recruiting</span>
                  </div>
                </div>

              </motion.div>
            )}

          </AnimatePresence>
        </section>

      </div>

      {/* Global Footer */}
      <footer className="w-full max-w-7xl mx-auto px-6 py-6 border-t border-slate-950 text-center text-slate-650 text-[10px] font-bold tracking-wider z-10 flex justify-between">
        <span>&copy; {new Date().getFullYear()} SmartHire AI. Recruiter Console.</span>
        <span>Secure ATS Evaluator active</span>
      </footer>
    </div>
  );
}
