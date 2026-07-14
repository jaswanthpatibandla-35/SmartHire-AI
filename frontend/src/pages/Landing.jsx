import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  ArrowRight, Video, Sparkles, Brain, Shield, 
  ChevronRight, CheckCircle2, Star, Eye, Smile, 
  Terminal, BarChart3, Award, MessageSquare, FileText
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function Landing() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [showLiveModal, setShowLiveModal] = useState(false);
  const [sessionCode, setSessionCode] = useState('');

  const handleJoinLive = (e) => {
    e.preventDefault();
    const code = sessionCode.trim();
    if (code) {
      if (code.toLowerCase().startsWith('live-')) {
        navigate(`/live-interview/room/${code}`);
      } else {
        navigate(`/interview/setup?code=${code}`);
      }
    }
  };

  return (
    <div className="relative min-h-screen bg-darkBg text-slate-100 flex flex-col justify-between overflow-hidden">
      {/* Background vector glow overlays */}
      <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-900/10 via-darkBg to-darkBg pointer-events-none z-0"></div>
      <div className="absolute top-20 left-10 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none z-0 animate-pulse"></div>
      <div className="absolute bottom-20 right-10 w-96 h-96 bg-accentIndigo/10 rounded-full blur-3xl pointer-events-none z-0"></div>

      {/* Global Navigation Header */}
      <header className="w-full border-b border-slate-900/60 bg-slate-950/40 backdrop-blur-md px-6 py-4 flex items-center justify-between z-30 sticky top-0">
        <Link to="/" className="flex items-center space-x-2">
          <Brain className="h-8 w-8 text-cyan-400" />
          <span className="text-xl font-bold tracking-tight text-white">Smart<span className="text-cyan-400">Hire</span> AI</span>
        </Link>

        {/* Desktop Navbar items */}
        <nav className="hidden md:flex items-center space-x-6 text-xs font-bold uppercase tracking-wider text-slate-400">
          <a href="#features" className="hover:text-white transition">Features</a>
          <a href="#workflow" className="hover:text-white transition">AI Workflow</a>
          <a href="#recruitment" className="hover:text-white transition">Live Chambers</a>
          <span className="h-4 w-px bg-slate-800"></span>
          {user && (
            <Link to="/dashboard" className="text-cyan-400 hover:text-cyan-300 transition">My Console</Link>
          )}
        </nav>

        <div className="flex items-center space-x-4">
          {user ? (
            <Link to="/dashboard" className="px-4.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 hover:bg-slate-850 text-slate-200 text-xs font-bold transition flex items-center space-x-1.5 shadow-neon">
              <span>Go to Dashboard</span>
              <ArrowRight className="h-4 w-4 text-cyan-400" />
            </Link>
          ) : (
            <>
              <Link to="/login" className="text-xs font-bold uppercase tracking-wider text-slate-300 hover:text-white transition">Login</Link>
              <Link to="/register" className="px-4.5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:opacity-95 text-white text-xs font-bold transition shadow-neon">Register</Link>
            </>
          )}
        </div>
      </header>

      {/* Hero Section Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-16 flex flex-col items-center justify-center space-y-16 z-10 relative">
        
        {/* Core Headline block */}
        <div className="text-center max-w-4xl space-y-6">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-850 text-cyan-400 text-[10px] font-bold uppercase tracking-widest leading-none">
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI Hiring & Mock Assessment Suite</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white leading-tight">
            Practice, Perform and <br className="hidden sm:inline" />
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-indigo-500">Get Hired with AI</span>
          </h1>

          <p className="text-slate-400 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed">
            Prepare for technical, HR and behavioural interviews using automated AI mock sessions or participate in live coder recruiter chambers from one platform.
          </p>

          {/* Primary Call-to-action buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Link 
              to="/interview/setup" 
              className="w-full sm:w-auto px-8 py-4 bg-gradient-to-r from-cyan-500 to-indigo-600 text-xs font-bold uppercase tracking-wider text-white rounded-xl shadow-neon flex items-center justify-center space-x-2 hover:opacity-95 transition"
            >
              <Brain className="h-4.5 w-4.5" />
              <span>Start AI Interview</span>
            </Link>

            <button 
              onClick={() => setShowLiveModal(true)}
              className="w-full sm:w-auto px-8 py-4 bg-slate-900 hover:bg-slate-850 border border-slate-800 text-xs font-bold uppercase tracking-wider text-slate-200 rounded-xl transition flex items-center justify-center space-x-2"
            >
              <Video className="h-4.5 w-4.5 text-cyan-400" />
              <span>Join Live Interview</span>
            </button>

            <Link 
              to="/resume-upload" 
              className="w-full sm:w-auto px-8 py-4 bg-slate-950/60 hover:bg-slate-900 border border-slate-900 text-xs font-bold uppercase tracking-wider text-slate-350 hover:text-white rounded-xl transition flex items-center justify-center space-x-2"
            >
              <FileText className="h-4.5 w-4.5" />
              <span>Upload Resume</span>
            </Link>
          </div>
        </div>

        {/* Global Statistics Scorecard */}
        <div className="w-full max-w-4xl grid grid-cols-2 md:grid-cols-4 gap-4 p-6 bg-slate-950/40 border border-slate-900 rounded-2xl">
          {[
            { metric: '20,000+', desc: 'Mock Candidates' },
            { metric: '500+', desc: 'Active Recruiters' },
            { metric: '95%', desc: 'Hiring Success' },
            { metric: '100+', desc: 'Tier 1 Corporates' }
          ].map((item, i) => (
            <div key={i} className="text-center p-3">
              <span className="text-2xl font-black text-white block">{item.metric}</span>
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block mt-1">{item.desc}</span>
            </div>
          ))}
        </div>

        {/* SECTION 2: Platform Features Section */}
        <section id="features" className="w-full space-y-8 pt-12 border-t border-slate-900/60">
          <div className="text-center">
            <h2 className="text-xl font-bold uppercase tracking-wider text-slate-350">Features Console</h2>
            <p className="text-xs text-slate-500 mt-1">High-tech sensors grading speech patterns and eye movements</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { icon: FileText, title: 'AI Resume Analysis', desc: 'Parses resume syntax structure pointing out ATS vulnerabilities.', color: 'text-cyan-400' },
              { icon: Brain, title: 'AI Skill Extraction', desc: 'OCR layout parser mapping historical tech and certification credentials.', color: 'text-indigo-400' },
              { icon: Video, title: 'Mock AI Interview', desc: 'Secure assessment chambers featuring customizable difficulty levels.', color: 'text-purple-400' },
              { icon: Star, title: 'Live Recruiter Room', desc: 'Teams-styled code editor screens with video audio feeds.', color: 'text-amber-400' },
              { icon: MessageSquare, title: 'Speech Analysis', desc: 'Monitors speaking pacing and highlights grammatical filler words.', color: 'text-red-400' },
              { icon: Smile, title: 'Emotion Detection', desc: 'Facial model reading happy or thinking states in real time.', color: 'text-pink-400' },
              { icon: Eye, title: 'Eye Tracking', desc: 'Detects candidate screen focus indexes during speech.', color: 'text-cyan-400' },
              { icon: BarChart3, title: 'Reports Dashboard', desc: 'Deep circular scorecard indicators grading performance values.', color: 'text-emerald-400' }
            ].map((feat, i) => (
              <div key={i} className="glow-card p-6 bg-glass-grad border-slate-850 hover:border-slate-800 transition duration-300 space-y-4">
                <div className={`h-10 w-10 rounded-xl bg-slate-950 border border-slate-900 flex items-center justify-center ${feat.color}`}>
                  <feat.icon className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-bold text-white leading-none">{feat.title}</h3>
                <p className="text-xs text-slate-450 leading-relaxed">{feat.desc}</p>
              </div>
            ))}
          </div>
        </section>

      </main>

      {/* Join Live Session Code Modal */}
      <AnimatePresence>
        {showLiveModal && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="glow-card max-w-sm w-full p-6 space-y-6 relative bg-slate-900 border-slate-850"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center space-x-2">
                  <Video className="text-cyan-400" />
                  <span>Join Live Chamber</span>
                </h3>
                <button 
                  onClick={() => setShowLiveModal(false)}
                  className="text-xs font-bold text-slate-500 hover:text-white"
                >
                  Close
                </button>
              </div>

              <form onSubmit={handleJoinLive} className="space-y-4">
                <div className="space-y-1.5 text-xs">
                  <label className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Chamber Reference Code</label>
                  <input
                    type="text"
                    required
                    value={sessionCode}
                    onChange={(e) => setSessionCode(e.target.value)}
                    placeholder="Enter code (e.g. live-3829)"
                    className="w-full bg-slate-950 border border-slate-850 rounded-xl py-3 px-4 font-bold text-slate-350 focus:outline-none focus:border-cyan-400 transition text-center"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-gradient-to-r from-cyan-500 to-indigo-600 text-xs font-bold uppercase text-white rounded-xl shadow-neon"
                >
                  Connect to Chamber
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Global Footer */}
      <footer className="w-full max-w-7xl mx-auto px-6 py-8 border-t border-slate-900/60 text-center text-slate-650 text-xs z-10 flex justify-between">
        <span>&copy; {new Date().getFullYear()} SmartHire AI. Placement Portal Sandbox.</span>
        <span>Secure ATS Gateway active</span>
      </footer>
    </div>
  );
}
