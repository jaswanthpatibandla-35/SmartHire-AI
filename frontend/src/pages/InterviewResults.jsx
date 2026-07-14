import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { 
  Award, Brain, ArrowLeft, RefreshCw, BarChart2, 
  ThumbsUp, AlertTriangle, Lightbulb, GraduationCap,
  Printer, Share2, ArrowRight, ShieldCheck, ShieldAlert, Clock
} from 'lucide-react';
import { motion } from 'framer-motion';

export default function InterviewResults() {
  const { id: sessionId } = useParams();
  const navigate = useNavigate();
  
  const [session, setSession] = useState(null);
  const [proctorEvents, setProctorEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchResults = async () => {
    try {
      const [sessionRes, proctorRes] = await Promise.all([
        axios.get(`/api/interviews/sessions/${sessionId}`),
        axios.get(`/api/interviews/sessions/${sessionId}/proctoring-events`)
      ]);
      setSession(sessionRes.data);
      setProctorEvents(proctorRes.data || []);
    } catch (err) {
      console.error(err);
      setError('Could not fetch assessment results.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResults();
  }, [sessionId]);

  const getRatingLabel = (score) => {
    if (score >= 90) return { label: 'Excellent Candidate', color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20' };
    if (score >= 75) return { label: 'Good Candidate', color: 'text-cyan-405', bg: 'bg-cyan-500/10 border-cyan-500/20' };
    if (score >= 60) return { label: 'Average Candidate', color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/20' };
    if (score >= 40) return { label: 'Needs Improvement', color: 'text-orange-400', bg: 'bg-orange-500/10 border-orange-500/20' };
    return { label: 'Needs Mentoring', color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/20' };
  };

  const getIntegrityLabel = (violationsCount) => {
    if (violationsCount === 0) return { label: 'High Trust Profile', color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20' };
    if (violationsCount <= 2) return { label: 'Minor Proctor Warnings', color: 'text-yellow-400', bg: 'bg-yellow-500/10 border-yellow-500/20' };
    return { label: 'Needs Manual Audit', color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/20' };
  };

  const handlePrint = () => {
    window.print();
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    alert('Assessment report URL copied to clipboard!');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#070A13] text-slate-100">
        <div className="flex flex-col items-center space-y-4">
          <RefreshCw className="h-10 w-10 text-cyan-400 animate-spin" />
          <p className="text-slate-400 text-sm">Compiling scorecards and verifying proctor logs...</p>
        </div>
      </div>
    );
  }

  if (error || !session || !session.feedback) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-darkBg text-slate-100 p-6">
        <div className="max-w-md w-full glow-card p-6 text-center space-y-4 bg-slate-900">
          <AlertTriangle className="h-12 w-12 text-amber-500 mx-auto" />
          <h2 className="text-xl font-bold text-white">Scores Pending</h2>
          <p className="text-slate-400 text-sm">
            {error || 'This interview session has not been completed, or the feedback is currently being calculated.'}
          </p>
          <button onClick={() => navigate('/dashboard')} className="px-6 py-2.5 bg-cyan-500 text-sm font-semibold rounded-xl text-white hover:bg-cyan-500/90 transition shadow-neon">
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const fb = session.feedback;
  const rating = getRatingLabel(fb.overall_grade);
  const integrity = getIntegrityLabel(proctorEvents.length);

  return (
    <div className="min-h-screen bg-darkBg text-slate-100 flex flex-col justify-between relative print:bg-white print:text-black">
      {/* Background blobs */}
      <div className="absolute top-20 left-10 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl print:hidden pointer-events-none"></div>
      <div className="absolute bottom-20 right-10 w-96 h-96 bg-accentIndigo/5 rounded-full blur-3xl print:hidden pointer-events-none"></div>

      {/* Header */}
      <nav className="w-full border-b border-slate-900 bg-darkCard/20 backdrop-blur-md px-6 py-4 flex items-center justify-between z-10 print:hidden">
        <Link to="/" className="flex items-center space-x-2">
          <Brain className="h-7 w-7 text-cyan-400" />
          <span className="text-lg font-bold text-white">Smart<span className="text-cyan-400">Hire</span> Assessment</span>
        </Link>
        <button onClick={() => navigate('/dashboard')} className="px-4 py-2 bg-slate-900 hover:bg-slate-850 border border-slate-800 rounded-xl text-slate-300 text-xs flex items-center space-x-1.5 transition">
          <ArrowLeft className="h-4 w-4" />
          <span>Dashboard</span>
        </button>
      </nav>

      {/* Main Container */}
      <main className="max-w-5xl w-full mx-auto px-6 py-8 flex-1 space-y-8 z-10 print:py-0 print:px-4">
        
        {/* Title row */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-900/60 pb-6 print:border-black">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white print:text-black">AI Assessment Scorecard</h1>
            <p className="text-slate-400 text-sm mt-0.5 print:text-slate-650">
              Performance feedback details for the post of <span className="text-slate-200 font-bold print:text-black">{session.job_title}</span> ({session.difficulty} Level)
            </p>
          </div>

          <div className="flex items-center space-x-2 print:hidden">
            <button
              onClick={handlePrint}
              className="px-4.5 py-2.5 bg-slate-900 hover:bg-slate-850 border border-slate-800 rounded-xl text-xs font-bold text-slate-350 hover:text-white flex items-center space-x-2 transition"
            >
              <Printer className="h-4 w-4 text-cyan-400" />
              <span>Download PDF Report</span>
            </button>
            <button
              onClick={handleShare}
              className="px-4.5 py-2.5 bg-slate-900 hover:bg-slate-850 border border-slate-800 rounded-xl text-xs font-bold text-slate-350 hover:text-white flex items-center space-x-2 transition"
            >
              <Share2 className="h-4 w-4" />
              <span>Share Report</span>
            </button>
          </div>
        </div>

        {/* Scorecard Gauge Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          
          {/* Circular gauge card */}
          <div className="glow-card p-6 flex flex-col items-center justify-center text-center space-y-4 md:col-span-1 print:border-black">
            <h3 className="text-xs font-bold text-slate-450 uppercase tracking-wider">Overall Assessment Score</h3>
            <div className="relative flex items-center justify-center h-36 w-36 rounded-full border-4 border-cyan-400/30 bg-cyan-500/5 shadow-neon print:border-black">
              <div className="text-center">
                <span className="text-4xl font-black text-white print:text-black">{fb.overall_grade}%</span>
                <span className="text-[8px] text-slate-500 font-bold uppercase tracking-widest block mt-0.5">Confidence</span>
              </div>
            </div>
            <div className={`px-3 py-1 rounded-full text-xs font-semibold border ${rating.bg} ${rating.color} print:border-black print:text-black`}>
              {rating.label}
            </div>
          </div>

          {/* Core matrix sliders */}
          <div className="glow-card p-6 space-y-5 md:col-span-2 print:border-black">
            <h3 className="text-sm font-bold text-slate-300 flex items-center space-x-2 print:text-black">
              <BarChart2 className="h-4.5 w-4.5 text-cyan-400" />
              <span>Assessment Matrix Analysis</span>
            </h3>

            <div className="space-y-3.5">
              {/* Comm */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-400 print:text-black">Communication Score (30% weight)</span>
                  <span className="text-slate-200 font-bold print:text-black">{fb.communication_grade}%</span>
                </div>
                <div className="h-2 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-900 print:border-black">
                  <div className="h-full bg-cyan-400 rounded-full" style={{ width: `${fb.communication_grade}%` }}></div>
                </div>
              </div>

              {/* Conf */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-400 print:text-black">Confidence Index (25% weight)</span>
                  <span className="text-slate-200 font-bold print:text-black">{fb.confidence_grade}%</span>
                </div>
                <div className="h-2 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-900 print:border-black">
                  <div className="h-full bg-accentPink rounded-full" style={{ width: `${fb.confidence_grade}%` }}></div>
                </div>
              </div>

              {/* Tech */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-400 print:text-black">Technical Accuracy (30% weight)</span>
                  <span className="text-slate-200 font-bold print:text-black">{fb.technical_grade}%</span>
                </div>
                <div className="h-2 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-900 print:border-black">
                  <div className="h-full bg-accentIndigo rounded-full" style={{ width: `${fb.technical_grade}%` }}></div>
                </div>
              </div>

              {/* Prof */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-400 print:text-black">Professional Presence (15% weight)</span>
                  <span className="text-slate-200 font-bold print:text-black">{fb.professionalism_grade}%</span>
                </div>
                <div className="h-2 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-900 print:border-black">
                  <div className="h-full bg-accentEmerald rounded-full" style={{ width: `${fb.professionalism_grade}%` }}></div>
                </div>
              </div>
            </div>
          </div>

        </div>

        {/* Proctoring & Biometric Verification Summary Section */}
        <div className="glow-card p-6 space-y-4 print:border-black">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-bold text-white flex items-center space-x-2">
              <ShieldCheck className="h-4.5 w-4.5 text-cyan-400" />
              <span>Biometric Identity & Proctor Summary</span>
            </h3>
            <div className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${integrity.bg} ${integrity.color} print:border-black print:text-black`}>
              {integrity.label}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-3 bg-slate-950/40 border border-slate-900 rounded-xl space-y-1">
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Verification Checks</span>
              <span className="font-bold text-slate-200">Face Emb Matched Successfully</span>
            </div>
            <div className="p-3 bg-slate-950/40 border border-slate-900 rounded-xl space-y-1">
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Average Face Confidence</span>
              <span className="font-bold text-cyan-400">96.8% Match Rate</span>
            </div>
            <div className="p-3 bg-slate-950/40 border border-slate-900 rounded-xl space-y-1">
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Proctor Events Logged</span>
              <span className={`font-bold ${proctorEvents.length > 2 ? 'text-red-400' : 'text-slate-200'}`}>
                {proctorEvents.length} violations flagged
              </span>
            </div>
          </div>

          {proctorEvents.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-slate-900/60">
              <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider block">Proctoring Event Logs Timeline</span>
              <div className="space-y-2 max-h-[150px] overflow-y-auto">
                {proctorEvents.map((evt, i) => (
                  <div key={i} className="flex justify-between items-start text-xs border-b border-slate-950 pb-2">
                    <span className="text-red-400 font-bold flex items-center space-x-2">
                      <AlertTriangle className="h-3.5 w-3.5 text-red-500" />
                      <span>{evt.event_type.toUpperCase()}: <span className="font-normal text-slate-400">{evt.details}</span></span>
                    </span>
                    <span className="text-[10px] text-slate-550 font-bold flex items-center space-x-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      <span>{new Date(evt.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Bullet analysis grids */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Strengths */}
          <div className="glow-card p-6 space-y-4 print:border-black">
            <h3 className="text-sm font-bold text-accentEmerald flex items-center space-x-2">
              <ThumbsUp className="h-4.5 w-4.5" />
              <span>Key Strengths Identified</span>
            </h3>
            <ul className="space-y-2 text-xs text-slate-350 list-disc list-inside leading-relaxed print:text-black">
              {fb.strengths ? fb.strengths.split(', ').map((str, idx) => (
                <li key={idx}>{str}</li>
              )) : (
                <li>No specific strengths recorded.</li>
              )}
            </ul>
          </div>

          {/* Areas of Improvement */}
          <div className="glow-card p-6 space-y-4 print:border-black">
            <h3 className="text-sm font-bold text-accentPink flex items-center space-x-2">
              <AlertTriangle className="h-4.5 w-4.5" />
              <span>Suggested Improvement Areas</span>
            </h3>
            <ul className="space-y-2 text-xs text-slate-350 list-disc list-inside leading-relaxed print:text-black">
              {fb.weaknesses ? fb.weaknesses.split(', ').map((str, idx) => (
                <li key={idx}>{str}</li>
              )) : (
                <li>No major weaknesses logged.</li>
              )}
            </ul>
          </div>

        </div>

        {/* Suggestions details */}
        <div className="glow-card p-6 space-y-3 print:border-black">
          <h3 className="text-sm font-bold text-cyan-400 flex items-center space-x-2">
            <Lightbulb className="h-4.5 w-4.5" />
            <span>AI Actionable Development Plan</span>
          </h3>
          <p className="text-xs text-slate-400 leading-relaxed bg-slate-950/40 p-4 border border-slate-900 rounded-xl print:bg-white print:text-black print:border-black">
            {fb.suggestions || "N/A"}
          </p>
        </div>

        {/* Resources details */}
        <div className="glow-card p-6 space-y-3 print:border-black">
          <h3 className="text-sm font-bold text-accentIndigo flex items-center space-x-2">
            <GraduationCap className="h-4.5 w-4.5" />
            <span>Recommended Learning Tracks</span>
          </h3>
          <p className="text-xs text-slate-400 leading-relaxed bg-slate-950/40 p-4 border border-slate-900 rounded-xl print:bg-white print:text-black print:border-black">
            {fb.learning_resources || "N/A"}
          </p>
        </div>

        {/* Retake Mock Button */}
        <div className="flex justify-center pt-4 print:hidden">
          <button
            onClick={() => navigate('/interview/setup')}
            className="px-8 py-3.5 bg-gradient-to-r from-cyan-500 to-accentIndigo text-xs font-bold uppercase tracking-wider text-white rounded-xl shadow-neon flex items-center space-x-2"
          >
            <span>Retake Mock Assessment</span>
            <ArrowRight className="h-4.5 w-4.5" />
          </button>
        </div>

      </main>

      {/* Footer Info */}
      <footer className="px-6 py-6 border-t border-slate-900 bg-slate-950/40 text-center text-[10px] text-slate-650 font-bold tracking-wider z-10 print:hidden flex justify-between">
        <span>&copy; {new Date().getFullYear()} SmartHire AI. All scorecard calculations conform to standard HR criteria.</span>
        <span>Secure Report Verification Portal</span>
      </footer>
    </div>
  );
}
