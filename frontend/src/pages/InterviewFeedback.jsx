import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';
import {
  CheckCircle2, XCircle, Lightbulb, ArrowLeft, Download, Trophy,
  MessageSquare, Shield, Cpu, Briefcase, Star, TrendingUp, Brain
} from 'lucide-react';

const API = 'http://localhost:8000';

function ScoreGauge({ score, size = 160 }) {
  const radius = (size - 20) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const color = score >= 85 ? '#10b981' : score >= 75 ? '#06b6d4' : score >= 60 ? '#f59e0b' : '#ef4444';
  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="rotate-[-90deg]">
        <circle cx={size/2} cy={size/2} r={radius} fill="none" stroke="#1e293b" strokeWidth="12" />
        <motion.circle
          cx={size/2} cy={size/2} r={radius} fill="none"
          stroke={color} strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.5, ease: 'easeOut' }}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="text-4xl font-black" style={{ color }}>{score}</span>
        <span className="text-xs text-slate-500 font-bold">/100</span>
      </div>
    </div>
  );
}

function ScoreBar({ label, score, icon: Icon, color }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Icon className="h-4 w-4" style={{ color }} />
          <span className="text-sm font-semibold text-slate-300">{label}</span>
        </div>
        <span className="text-sm font-black" style={{ color }}>{score}</span>
      </div>
      <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: color }}
          initial={{ width: 0 }}
          animate={{ width: `${score}%` }}
          transition={{ duration: 1, ease: 'easeOut', delay: 0.3 }}
        />
      </div>
    </div>
  );
}

function parseList(raw) {
  if (!raw) return [];
  try { const p = JSON.parse(raw); if (Array.isArray(p)) return p; } catch {}
  return raw.split(/[•\n,;]+/).map(s => s.trim()).filter(Boolean);
}

export default function InterviewFeedback() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!sessionId) return;
    axios.get(`${API}/api/interviews/sessions/${sessionId}`, {
      headers: { Authorization: `Bearer ${token}` }
    }).then(res => {
      setSession(res.data);
      setFeedback(res.data.feedback || null);
    }).catch(err => {
      setError('Could not load feedback. Please try again.');
    }).finally(() => setLoading(false));
  }, [sessionId]);

  if (loading) return (
    <div className="min-h-screen bg-[#070A13] flex items-center justify-center">
      <div className="text-center space-y-4">
        <div className="h-16 w-16 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-cyan-400 font-bold text-sm">Loading Feedback Report...</p>
      </div>
    </div>
  );

  if (error) return (
    <div className="min-h-screen bg-[#070A13] flex items-center justify-center">
      <div className="text-center space-y-4">
        <XCircle className="h-12 w-12 text-red-400 mx-auto" />
        <p className="text-red-400">{error}</p>
        <button onClick={() => navigate(-1)} className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl font-semibold text-sm">Go Back</button>
      </div>
    </div>
  );

  const score = feedback ? Math.round(feedback.overall_grade) : 0;
  const positives = parseList(feedback?.positive_points || feedback?.strengths);
  const negatives = parseList(feedback?.negative_points || feedback?.weaknesses);
  const suggestions = parseList(feedback?.improvement_plan || feedback?.suggestions);

  return (
    <div className="min-h-screen bg-[#070A13] text-white">
      {/* Header */}
      <div className="bg-slate-900/80 border-b border-slate-800 sticky top-0 z-50 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Brain className="h-7 w-7 text-cyan-400" />
            <span className="text-lg font-black text-white">Smart<span className="text-cyan-400">Hire</span> AI</span>
            <span className="text-slate-600">›</span>
            <span className="text-slate-400 text-sm">Feedback Report</span>
          </div>
          <div className="flex items-center space-x-3">
            <button
              onClick={() => window.print()}
              className="flex items-center space-x-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-semibold text-sm transition border border-slate-700"
            >
              <Download className="h-4 w-4" />
              <span>Download Report</span>
            </button>
            <button
              onClick={() => navigate('/candidate/dashboard')}
              className="flex items-center space-x-2 px-4 py-2 bg-gradient-to-r from-cyan-500 to-indigo-600 rounded-xl font-bold text-sm text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Dashboard</span>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-10 space-y-8">
        {/* Header Card */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
          className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row items-center gap-6">
          <ScoreGauge score={score} size={160} />
          <div className="flex-1 text-center md:text-left">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">AI Interview Feedback</div>
            <h1 className="text-2xl font-black text-white mb-1">{session?.job_title || 'Interview'}</h1>
            <div className="flex flex-wrap gap-3 justify-center md:justify-start mt-3">
              {session?.public_id && (
                <span className="px-3 py-1 bg-cyan-500/10 border border-cyan-500/20 rounded-lg text-xs font-bold text-cyan-400">
                  Session: {session.public_id}
                </span>
              )}
              <span className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                score >= 85 ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' :
                score >= 70 ? 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400' :
                'bg-amber-500/10 border-amber-500/20 text-amber-400'
              }`}>
                Overall Score: {score}/100
              </span>
            </div>
          </div>
        </motion.div>

        {!feedback ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center space-y-4">
            <div className="h-12 w-12 border-2 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-amber-400 font-bold">AI Analysis in Progress...</p>
            <p className="text-slate-500 text-sm">Your feedback will appear here once the interview analysis is complete.</p>
          </div>
        ) : (
          <>
            {/* Score Breakdown */}
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-5">Score Breakdown</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <ScoreBar label="Communication" score={Math.round(feedback.communication_grade)} icon={MessageSquare} color="#06b6d4" />
                <ScoreBar label="Confidence" score={Math.round(feedback.confidence_grade)} icon={Shield} color="#6366f1" />
                <ScoreBar label="Technical Knowledge" score={Math.round(feedback.technical_grade)} icon={Cpu} color="#10b981" />
                <ScoreBar label="Professionalism" score={Math.round(feedback.professionalism_grade)} icon={Briefcase} color="#f59e0b" />
              </div>
            </motion.div>

            {/* Positive Points */}
            {positives.length > 0 && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
                className="bg-emerald-950/30 border border-emerald-700/40 rounded-2xl p-6">
                <h2 className="flex items-center space-x-2 text-emerald-400 font-bold text-base mb-4">
                  <CheckCircle2 className="h-5 w-5" />
                  <span>Positive Points</span>
                </h2>
                <ul className="space-y-3">
                  {positives.map((p, i) => (
                    <motion.li key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.3 + i * 0.08 }}
                      className="flex items-start space-x-3">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                      <span className="text-sm text-slate-300">{p}</span>
                    </motion.li>
                  ))}
                </ul>
              </motion.div>
            )}

            {/* Areas to Improve */}
            {negatives.length > 0 && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
                className="bg-red-950/30 border border-red-700/40 rounded-2xl p-6">
                <h2 className="flex items-center space-x-2 text-red-400 font-bold text-base mb-4">
                  <XCircle className="h-5 w-5" />
                  <span>Areas to Improve</span>
                </h2>
                <ul className="space-y-3">
                  {negatives.map((n, i) => (
                    <motion.li key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.4 + i * 0.08 }}
                      className="flex items-start space-x-3">
                      <XCircle className="h-4 w-4 text-red-400 flex-shrink-0 mt-0.5" />
                      <span className="text-sm text-slate-300">{n}</span>
                    </motion.li>
                  ))}
                </ul>
              </motion.div>
            )}

            {/* Improvement Suggestions */}
            {suggestions.length > 0 && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
                className="bg-amber-950/20 border border-amber-700/30 rounded-2xl p-6">
                <h2 className="flex items-center space-x-2 text-amber-400 font-bold text-base mb-4">
                  <Lightbulb className="h-5 w-5" />
                  <span>Improvement Suggestions</span>
                </h2>
                <ul className="space-y-3">
                  {suggestions.map((s, i) => (
                    <motion.li key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.5 + i * 0.08 }}
                      className="flex items-start space-x-3">
                      <Lightbulb className="h-4 w-4 text-amber-400 flex-shrink-0 mt-0.5" />
                      <span className="text-sm text-slate-300">{s}</span>
                    </motion.li>
                  ))}
                </ul>
              </motion.div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
