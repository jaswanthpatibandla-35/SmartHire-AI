import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FaBrain, FaRegUser, FaSignOutAlt, FaCloudUploadAlt, FaCogs,
  FaSlidersH, FaFileAlt, FaLock, FaKey, FaChevronRight, FaRocket
} from 'react-icons/fa';
import { 
  Sparkles, Shield, RefreshCw, BarChart2, Plus, FileText, CheckCircle, 
  Trash2, Award, BookOpen, AlertCircle, HelpCircle, GraduationCap
} from 'lucide-react';
import StatsCards from '../components/StatsCards';
import WorkflowSteps from '../components/WorkflowSteps';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // Navigation tabs state
  const [activeTab, setActiveTab] = useState('dashboard'); // dashboard, resume, interview, reports, settings
  
  // Data loading states
  const [resumes, setResumes] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Resume upload states
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [parsedResume, setParsedResume] = useState(null);

  // AI Interview generator states
  const [interviewType, setInterviewType] = useState('Technical');
  const [difficulty, setDifficulty] = useState('Medium');
  const [domain, setDomain] = useState('Frontend');
  const [customJobDesc, setCustomJobDesc] = useState('');
  const [generating, setGenerating] = useState(false);
  const [generatedQuestions, setGeneratedQuestions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);

  // Settings states
  const [geminiKey, setGeminiKey] = useState(localStorage.getItem('GEMINI_API_KEY') || '');
  const [profileName, setProfileName] = useState(user?.full_name || '');
  const [settingsSuccess, setSettingsSuccess] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const [resumesRes, sessionsRes] = await Promise.all([
        axios.get('/api/resumes/my-resume'),
        axios.get('/api/interviews/sessions')
      ]);
      setResumes(resumesRes.data);
      setSessions(sessionsRes.data);
      
      if (resumesRes.data.length > 0) {
        setParsedResume(resumesRes.data[0]); // Load latest parsed resume
      }
    } catch (err) {
      console.error("Failed to sync dashboard data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Drag & drop handlers
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type === "application/pdf") {
        setSelectedFile(file);
      }
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.type === "application/pdf") {
        setSelectedFile(file);
      }
    }
  };

  // Upload handler simulating progress bar
  const handleUploadResume = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setUploadProgress(10);
    
    const interval = setInterval(() => {
      setUploadProgress(prev => {
        if (prev >= 80) {
          clearInterval(interval);
          return 80;
        }
        return prev + 15;
      });
    }, 200);

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const response = await axios.post('/api/resumes/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      clearInterval(interval);
      setUploadProgress(100);
      setTimeout(() => {
        setParsedResume(response.data);
        setResumes(prev => [response.data, ...prev]);
        setUploading(false);
        setUploadProgress(0);
      }, 500);
    } catch (err) {
      clearInterval(interval);
      console.error(err);
      setUploading(false);
      setUploadProgress(0);
    }
  };

  // Generate Questions handler
  const handleGenerateInterview = async (e) => {
    e.preventDefault();
    setGenerating(true);
    setGeneratedQuestions([]);
    
    const jobTitleInput = `${domain} ${interviewType} Developer`;
    
    try {
      const response = await axios.post('/api/interviews/sessions', {
        job_title: jobTitleInput,
        job_description: customJobDesc || `Requirements for role of ${domain} Developer`,
        difficulty
      });
      
      setGeneratedQuestions(response.data.questions);
      setActiveSessionId(response.data.id);
      
      // Sync sessions in history
      setSessions(prev => [response.data, ...prev]);
    } catch (err) {
      console.error(err);
    } finally {
      setGenerating(false);
    }
  };

  // Save Settings handler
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

  // Calculate statistics object
  const completedSessions = sessions.filter(s => s.status === 'completed');
  const avgGrading = completedSessions.length 
    ? Math.round(completedSessions.reduce((acc, curr) => acc + (curr.feedback?.overall_grade || 0), 0) / completedSessions.length) 
    : 78; // Demo fallback

  const latestSkills = parsedResume?.skills ? parsedResume.skills.split(', ') : ["React", "fastapi", "python", "sql", "git", "docker"];

  const statsObj = {
    totalInterviews: sessions.length,
    avgScore: avgGrading,
    skillsCount: latestSkills.length,
    confidence: completedSessions.length ? Math.round(completedSessions.reduce((acc, curr) => acc + (curr.feedback?.confidence_grade || 0), 0) / completedSessions.length) : 82,
    completionRate: sessions.length ? Math.round((completedSessions.length / sessions.length) * 100) : 100
  };

  return (
    <div className="min-h-screen bg-darkBg text-slate-100 flex flex-col justify-between">
      
      {/* 1. Global Navigation Bar */}
      <nav className="w-full border-b border-slate-900 bg-slate-950/40 backdrop-blur-md px-6 py-4 flex items-center justify-between z-30 sticky top-0">
        <Link to="/" className="flex items-center space-x-2">
          <div className="h-9 w-9 rounded-lg bg-gradient-to-tr from-cyan-500 to-accentIndigo flex items-center justify-center text-white shadow-neon">
            <FaBrain className="h-5 w-5" />
          </div>
          <span className="text-base font-bold text-white tracking-wide">Smart<span className="text-accentIndigo">Hire</span> AI</span>
        </Link>

        {/* Links */}
        <div className="hidden md:flex items-center space-x-1 bg-slate-950/60 p-1 border border-slate-900 rounded-xl">
          {[
            { id: 'dashboard', name: 'Dashboard' },
            { id: 'resume', name: 'Resume' },
            { id: 'interview', name: 'Interview' },
            { id: 'reports', name: 'Reports' },
            { id: 'settings', name: 'Settings' }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                if (tab.id === 'resume') {
                  navigate('/resume-upload');
                } else {
                  setActiveTab(tab.id);
                }
              }}
              className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all duration-300 ${
                activeTab === tab.id 
                  ? 'bg-gradient-to-r from-cyan-500/10 to-accentIndigo/10 text-cyan-400 border-b border-cyan-400' 
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab.name}
            </button>
          ))}
        </div>

        {/* User Card */}
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <div className="h-8 w-8 rounded-lg bg-accentIndigo/15 border border-accentIndigo/25 flex items-center justify-center font-bold text-xs text-accentIndigo">
              {user?.full_name[0] || 'U'}
            </div>
            <span className="text-xs font-bold text-slate-300 hidden sm:inline">{user?.full_name || 'Candidate'}</span>
          </div>
          <button 
            onClick={logout}
            className="p-2 rounded-lg bg-slate-950 border border-slate-900 text-slate-400 hover:text-red-400 transition"
            title="Sign Out"
          >
            <FaSignOutAlt className="h-4 w-4" />
          </button>
        </div>
      </nav>

      {/* 2. Main Viewport Panel */}
      <main className="max-w-6xl w-full mx-auto px-6 py-8 flex-1 space-y-8 z-10">
        <AnimatePresence mode="wait">
          
          {/* TAB 1: DASHBOARD TAB */}
          {activeTab === 'dashboard' && (
            <motion.div
              key="tab-dashboard"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="space-y-8"
            >
              {/* Hero Banner with Particle blobs */}
              <div className="relative glow-card p-8 bg-glass-grad border-slate-850 rounded-3xl flex flex-col lg:flex-row justify-between items-center gap-8 overflow-hidden">
                <div className="absolute top-0 right-0 w-72 h-72 bg-cyan-500/10 rounded-full blur-3xl"></div>
                <div className="absolute bottom-0 left-0 w-72 h-72 bg-accentIndigo/10 rounded-full blur-3xl animate-pulse"></div>

                <div className="space-y-4 max-w-2xl text-center lg:text-left">
                  <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-cyan-400 text-xs font-bold">
                    <Sparkles className="h-3 w-3 animate-spin" />
                    <span>Next-Gen Assessment Engine</span>
                  </div>
                  <h1 className="text-3xl sm:text-5xl font-black text-white leading-tight tracking-tight">
                    AI-Powered Mock <br />
                    <span className="bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 via-indigo-400 to-purple-400">Interview Platform</span>
                  </h1>
                  <p className="text-slate-400 text-sm leading-relaxed max-w-xl">
                    Prepare for technical, HR, behavioral, and aptitude interviews using customized AI simulations. Receive deep acoustic, speech, and gaze alignment metrics instantly.
                  </p>
                  <div className="flex flex-wrap justify-center lg:justify-start gap-4 pt-2">
                    <button 
                      onClick={() => setActiveTab('interview')}
                      className="px-6 py-3 bg-gradient-to-r from-cyan-500 to-accentIndigo text-xs font-bold uppercase tracking-wider text-white rounded-xl shadow-neon flex items-center space-x-2 hover:scale-105 transition-all"
                    >
                      <FaRocket className="h-3.5 w-3.5" />
                      <span>Start Interview</span>
                    </button>
                    <button 
                      onClick={() => navigate('/resume-upload')}
                      className="px-6 py-3 bg-slate-900 border border-slate-800 text-xs font-bold uppercase tracking-wider text-slate-300 rounded-xl hover:text-white hover:bg-slate-850 transition-all"
                    >
                      <span>Upload Resume</span>
                    </button>
                  </div>
                </div>

                {/* Animated Interactive Card Graphic */}
                <div className="relative h-48 w-full max-w-xs bg-slate-950/80 border border-slate-900 rounded-2xl p-6 flex flex-col justify-between shadow-glass">
                  <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <h4 className="font-extrabold text-sm text-white">Chamber Status</h4>
                      <p className="text-[10px] text-slate-500 font-semibold">Webcam telemetry linked</p>
                    </div>
                    <span className="h-2 w-2 rounded-full bg-cyan-400 animate-ping"></span>
                  </div>
                  <div className="space-y-2 border-t border-slate-900/50 pt-4">
                    <div className="h-2 w-full bg-slate-900 rounded overflow-hidden">
                      <div className="h-full bg-cyan-400 rounded animate-pulse" style={{ width: '85%' }}></div>
                    </div>
                    <div className="flex justify-between text-[10px] font-bold text-slate-400">
                      <span>Sync accuracy</span>
                      <span>98.4%</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Statistics Cards */}
              <StatsCards stats={statsObj} />

              {/* Workflow timeline steps */}
              <WorkflowSteps />
            </motion.div>
          )}

          {/* TAB 2: RESUME TAB */}
          {activeTab === 'resume' && (
            <motion.div
              key="tab-resume"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="grid grid-cols-1 lg:grid-cols-3 gap-6"
            >
              {/* Drag drop area */}
              <div className="lg:col-span-2 space-y-6">
                <div className="glow-card p-6 space-y-6">
                  <div>
                    <h3 className="text-base font-bold text-white">Resume Repository</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Upload your PDF resume to let the AI extract your core profile coordinates</p>
                  </div>

                  {/* Drag drop box */}
                  <div
                    onDragEnter={handleDrag}
                    onDragOver={handleDrag}
                    onDragLeave={handleDrag}
                    onDrop={handleDrop}
                    className={`border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-300 min-h-[220px] ${
                      dragActive ? 'border-cyan-400 bg-cyan-500/5 shadow-neon' : 'border-slate-800 bg-slate-950/20'
                    }`}
                  >
                    <input type="file" id="resume-file-input" accept=".pdf" onChange={handleFileChange} className="hidden" />
                    <label htmlFor="resume-file-input" className="cursor-pointer flex flex-col items-center">
                      <FaCloudUploadAlt className="h-12 w-12 text-slate-550 mb-3 group-hover:text-cyan-400 animate-bounce" />
                      <span className="text-sm font-semibold text-slate-200">
                        {selectedFile ? selectedFile.name : "Drag & Drop PDF or Browse"}
                      </span>
                      <span className="text-[10px] text-slate-500 mt-1">Supports PDF format (Max 8MB)</span>
                    </label>
                  </div>

                  {selectedFile && (
                    <div className="flex items-center justify-between p-4 bg-slate-950/60 border border-slate-900 rounded-xl">
                      <div className="flex items-center space-x-2">
                        <FileText className="h-5 w-5 text-accentIndigo" />
                        <span className="text-xs font-semibold text-slate-350">{selectedFile.name}</span>
                      </div>
                      <button 
                        onClick={handleUploadResume}
                        disabled={uploading}
                        className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-accentIndigo text-xs font-bold uppercase rounded-lg text-white shadow-neon flex items-center space-x-1.5 disabled:opacity-50"
                      >
                        {uploading ? (
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <span>Upload & Index</span>
                        )}
                      </button>
                    </div>
                  )}

                  {uploading && (
                    <div className="space-y-1.5 pt-2">
                      <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden border border-slate-950">
                        <div className="h-full bg-cyan-400 rounded-full transition-all duration-300" style={{ width: `${uploadProgress}%` }}></div>
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-500 font-bold">
                        <span>Uploading files...</span>
                        <span>{uploadProgress}%</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Extracted panels */}
                {parsedResume && (
                  <div className="glow-card p-6 space-y-6">
                    <h3 className="text-base font-bold text-white flex items-center space-x-2">
                      <FaCogs className="text-cyan-400" />
                      <span>Skill Extraction Panel</span>
                    </h3>

                    {/* Chips */}
                    <div className="space-y-3">
                      <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Identified Technologies</span>
                      <div className="flex flex-wrap gap-1.5">
                        {parsedResume.skills ? parsedResume.skills.split(', ').map((skill, index) => (
                          <span 
                            key={index}
                            className="px-3 py-1 bg-gradient-to-r from-cyan-500/10 to-accentIndigo/10 text-cyan-400 border border-cyan-400/20 text-xs font-semibold rounded-lg"
                          >
                            {skill}
                          </span>
                        )) : (
                          <span className="text-xs text-slate-500">No skills indexed yet.</span>
                        )}
                      </div>
                    </div>

                    {/* Meta breakdowns */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-900/60">
                      <div className="space-y-2">
                        <span className="text-[10px] text-slate-500 font-bold uppercase block tracking-wider">Education Summary</span>
                        <p className="text-xs text-slate-350 leading-relaxed bg-slate-950/40 p-3.5 border border-slate-900 rounded-xl">
                          {parsedResume.education || "Not specified"}
                        </p>
                      </div>
                      <div className="space-y-2">
                        <span className="text-[10px] text-slate-500 font-bold uppercase block tracking-wider">Experience Summary</span>
                        <p className="text-xs text-slate-350 leading-relaxed bg-slate-950/40 p-3.5 border border-slate-900 rounded-xl">
                          {parsedResume.experience || "Not specified"}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Sidebar Resume Info */}
              <div className="space-y-6">
                <div className="glow-card p-6 space-y-4">
                  <h4 className="text-sm font-bold text-white">Active Profile</h4>
                  {parsedResume ? (
                    <div className="space-y-4">
                      <div className="p-4 bg-slate-950/60 border border-slate-900 rounded-xl space-y-2 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-500">File Name:</span>
                          <span className="font-bold text-slate-300 truncate max-w-[130px]">{parsedResume.filename}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Uploaded:</span>
                          <span className="font-bold text-slate-300">{new Date(parsedResume.created_at).toLocaleDateString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Status:</span>
                          <span className="text-cyan-400 font-bold">Indexed</span>
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <span className="text-[10px] text-slate-500 font-bold uppercase block tracking-wider">Candidate Summary</span>
                        <p className="text-xs text-slate-400 leading-relaxed">
                          {parsedResume.summary || "No summary profile generated."}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-6 text-slate-500 text-xs">
                      No parsed candidate metadata available.
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {/* TAB 3: INTERVIEW TAB */}
          {activeTab === 'interview' && (
            <motion.div
              key="tab-interview"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="space-y-6"
            >
              <div className="glow-card p-6 space-y-6">
                <div>
                  <h3 className="text-base font-bold text-white">AI Interview Generator</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Customize your assessment matrix and generate specific mock questions</p>
                </div>

                <form onSubmit={handleGenerateInterview} className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-400">Interview Type</label>
                    <select
                      value={interviewType}
                      onChange={(e) => setInterviewType(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-900 rounded-xl py-3 px-4 text-xs font-semibold focus:outline-none focus:border-cyan-400 transition"
                    >
                      <option value="Technical">Technical Panel</option>
                      <option value="HR">HR & Cultural</option>
                      <option value="Behavioral">Behavioral (STAR)</option>
                      <option value="Aptitude">Analytical Aptitude</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-400">Difficulty Grade</label>
                    <select
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-900 rounded-xl py-3 px-4 text-xs font-semibold focus:outline-none focus:border-cyan-400 transition"
                    >
                      <option value="Easy">Easy</option>
                      <option value="Medium">Medium</option>
                      <option value="Hard">Hard</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-400">Core Domain</label>
                    <select
                      value={domain}
                      onChange={(e) => setDomain(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-900 rounded-xl py-3 px-4 text-xs font-semibold focus:outline-none focus:border-cyan-400 transition"
                    >
                      <option value="Frontend">Frontend Engineering</option>
                      <option value="Backend">Backend Engineering</option>
                      <option value="AI">AI & Machine Learning</option>
                      <option value="Cloud">Cloud & Devops</option>
                      <option value="Cybersecurity">Cybersecurity</option>
                      <option value="Data Science">Data Science</option>
                    </select>
                  </div>

                  <div className="md:col-span-3 space-y-1">
                    <label className="text-xs font-semibold text-slate-400">Custom Job Profile / Context (Optional)</label>
                    <textarea
                      value={customJobDesc}
                      onChange={(e) => setCustomJobDesc(e.target.value)}
                      placeholder="Paste specific job requirements or targeting tags to personalize the generator questions."
                      rows="2"
                      className="w-full bg-slate-950 border border-slate-900 rounded-xl py-3 px-4 text-xs focus:outline-none focus:border-cyan-400 transition resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={generating}
                    className="md:col-span-3 py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-accentIndigo hover:from-cyan-600 hover:to-indigo-650 font-bold uppercase tracking-wider text-xs text-white shadow-neon flex items-center justify-center space-x-2 disabled:opacity-50"
                  >
                    {generating ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        <span>Compiling custom panel...</span>
                      </>
                    ) : (
                      <>
                        <FaRocket className="h-3.5 w-3.5" />
                        <span>Generate AI Interview Room</span>
                      </>
                    )}
                  </button>
                </form>
              </div>

              {/* Robot Generating Animation / Questions list */}
              {generating && (
                <div className="glow-card p-12 text-center space-y-4">
                  <div className="h-16 w-16 bg-accentIndigo/10 rounded-full border border-accentIndigo/20 flex items-center justify-center mx-auto text-accentIndigo animate-bounce">
                    <FaBrain className="h-8 w-8" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-white text-base">Synthesizing Mock Chamber</h4>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 leading-relaxed">
                      AI is inspecting resume coordinates and parsing custom technical scenarios...
                    </p>
                  </div>
                </div>
              )}

              {generatedQuestions.length > 0 && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="space-y-6"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-white">Generated Mock Questions</h3>
                    <button
                      onClick={() => navigate(`/interview/room/${activeSessionId}`)}
                      className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-accentIndigo font-bold uppercase tracking-wider text-[10px] text-white shadow-neon flex items-center space-x-1.5 hover:scale-105 transition-all"
                    >
                      <span>Enter Interview Chamber</span>
                      <FaChevronRight className="h-3 w-3" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {generatedQuestions.map((q, index) => (
                      <div key={q.id} className="p-5 bg-slate-950/40 border border-slate-900 rounded-2xl flex flex-col justify-between space-y-4 hover:border-slate-800 transition duration-300">
                        <div className="space-y-2">
                          <div className="flex justify-between items-center">
                            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Question #{index + 1}</span>
                            <span className="px-2 py-0.5 bg-cyan-400/10 text-cyan-400 border border-cyan-400/20 text-[9px] font-bold uppercase rounded">
                              {q.type}
                            </span>
                          </div>
                          <p className="text-sm font-bold text-slate-200 leading-relaxed">{q.question_text}</p>
                        </div>

                        <div className="flex justify-between items-center pt-2 border-t border-slate-900/60 text-[10px] text-slate-500 font-semibold">
                          <span>Est. Time: 90s</span>
                          <button 
                            type="button" 
                            onClick={() => alert(`Hint: Focus on key parameters for ${domain} Development.`)}
                            className="text-accentIndigo hover:underline"
                          >
                            Hints Button
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}

          {/* TAB 4: REPORTS TAB */}
          {activeTab === 'reports' && (
            <motion.div
              key="tab-reports"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="space-y-6"
            >
              <div className="glow-card p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-white">Evaluation Log</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Completed scorecard analytics and evaluations</p>
                  </div>
                </div>

                {completedSessions.length === 0 ? (
                  <div className="text-center py-16 border border-dashed border-slate-800 rounded-2xl text-slate-500 text-xs">
                    No completed sessions available. Complete a practice interview to compile reports.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {completedSessions.map((session) => (
                      <div key={session.id} className="p-4 bg-slate-950/40 border border-slate-900 rounded-xl flex items-center justify-between">
                        <div className="space-y-1">
                          <h4 className="font-bold text-sm text-slate-200">{session.job_title} Assessment</h4>
                          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{new Date(session.created_at).toLocaleDateString()}</span>
                        </div>
                        <div className="flex items-center space-x-4">
                          <div className="text-right">
                            <span className="text-[9px] text-slate-500 font-bold block uppercase">Grade</span>
                            <span className="text-sm font-black text-accentIndigo">{session.feedback?.overall_grade || 0}%</span>
                          </div>
                          <Link 
                            to={`/interview/results/${session.id}`}
                            className="px-4 py-2 bg-slate-900 border border-slate-850 hover:bg-slate-800 text-xs font-semibold text-slate-200 rounded-lg transition"
                          >
                            Details
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* TAB 5: SETTINGS TAB */}
          {activeTab === 'settings' && (
            <motion.div
              key="tab-settings"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="max-w-xl mx-auto space-y-6"
            >
              <div className="glow-card p-6 space-y-6">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center space-x-2">
                    <FaSlidersH className="text-cyan-400" />
                    <span>Platform Settings</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">Configure profile parameters and credentials keys</p>
                </div>

                {settingsSuccess && (
                  <div className="p-3 bg-emerald-950/40 border border-emerald-800 text-emerald-400 text-xs font-semibold rounded-xl text-center">
                    {settingsSuccess}
                  </div>
                )}

                <form onSubmit={handleSaveSettings} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-400 block">Candidate Profile Name</label>
                    <div className="relative">
                      <FaRegUser className="absolute left-3.5 top-3.5 text-slate-600 text-xs" />
                      <input
                        type="text"
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-900 rounded-xl py-3 pl-10 pr-4 text-xs focus:outline-none focus:border-cyan-400 transition"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-400 block">Gemini API Key Credentials</label>
                    <div className="relative">
                      <FaKey className="absolute left-3.5 top-3.5 text-slate-600 text-xs" />
                      <input
                        type="password"
                        value={geminiKey}
                        onChange={(e) => setGeminiKey(e.target.value)}
                        placeholder="AI-key credentials..."
                        className="w-full bg-slate-950 border border-slate-900 rounded-xl py-3 pl-10 pr-4 text-xs focus:outline-none focus:border-cyan-400 transition"
                      />
                    </div>
                    <span className="text-[10px] text-slate-500 leading-relaxed block pt-1">
                      Optional: Paste a personal `GEMINI_API_KEY` to configure dynamic AI generation workflows. Rest assured, your credentials key remains private to your local browser session.
                    </span>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 bg-gradient-to-r from-cyan-500 to-accentIndigo text-xs font-bold uppercase tracking-wider text-white rounded-xl shadow-neon"
                  >
                    Save Changes
                  </button>
                </form>
              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="w-full max-w-6xl mx-auto px-6 py-6 border-t border-slate-950 text-center text-slate-600 text-[10px] font-bold tracking-wider z-10 flex flex-col sm:flex-row items-center justify-between gap-2">
        <span>© {new Date().getFullYear()} SmartHire AI. All scorecard evaluations run secure HTTPS protocols.</span>
        <span className="flex items-center space-x-1">
          <Shield className="h-3 w-3 text-cyan-400" />
          <span>IBM Hackathon Standard Secure Sandbox</span>
        </span>
      </footer>
    </div>
  );
}
