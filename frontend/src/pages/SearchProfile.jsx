import React, { useState, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';
import {
  Search, Brain, User, Users, Building2, Calendar,
  Trophy, Star, ArrowRight, Loader2, ChevronRight, Briefcase, Code
} from 'lucide-react';

const API = 'http://localhost:8000';

function CandidateCard({ candidate, onInvite }) {
  const score = candidate.avg_score || 0;
  const scoreColor = score >= 85 ? 'text-emerald-400' : score >= 70 ? 'text-cyan-400' : 'text-amber-400';
  const skillsList = candidate.skills ? candidate.skills.split(',').slice(0, 4).map(s => s.trim()).filter(Boolean) : [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-slate-900 border border-slate-800 hover:border-cyan-500/30 rounded-2xl p-5 transition-all duration-200"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center space-x-4">
          <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 flex items-center justify-center font-black text-white text-lg flex-shrink-0">
            {candidate.name?.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="font-bold text-white text-base">{candidate.name}</div>
            <div className="text-xs text-slate-500 font-mono mt-0.5">{candidate.public_id}</div>
            {candidate.job_role && (
              <div className="text-xs text-cyan-400 font-semibold mt-0.5">{candidate.job_role}</div>
            )}
          </div>
        </div>
        <div className="text-right flex-shrink-0">
          <div className={`text-2xl font-black ${scoreColor}`}>{score || '—'}</div>
          <div className="text-xs text-slate-500">Avg Score</div>
        </div>
      </div>

      {skillsList.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-3">
          {skillsList.map((skill, i) => (
            <span key={i} className="px-2 py-0.5 bg-slate-800 border border-slate-700 rounded-md text-xs text-slate-400 font-mono">
              {skill}
            </span>
          ))}
        </div>
      )}

      <div className="flex items-center gap-3 mt-4 pt-4 border-t border-slate-800">
        <div className="flex-1 grid grid-cols-2 gap-3 text-xs text-slate-500">
          <div><span className="font-bold text-slate-400">{candidate.total_interviews}</span> Interviews</div>
          <div><span className="font-bold text-slate-400">{candidate.best_score || '—'}</span> Best Score</div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to={`/profile/${candidate.public_id}`}
            className="px-3 py-1.5 text-xs font-bold text-cyan-400 border border-cyan-500/30 rounded-lg hover:bg-cyan-500/10 transition"
          >
            View Profile
          </Link>
          <button
            onClick={() => onInvite(candidate)}
            className="px-3 py-1.5 text-xs font-bold text-white bg-gradient-to-r from-cyan-500 to-indigo-600 rounded-lg hover:opacity-90 transition"
          >
            Invite
          </button>
        </div>
      </div>
    </motion.div>
  );
}

export default function SearchProfile() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const doSearch = useCallback(async (q) => {
    if (!q.trim() || q.trim().length < 2) { setResults(null); return; }
    setLoading(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${API}/api/search`, {
        params: { q: q.trim() },
        headers: { Authorization: `Bearer ${token}` }
      });
      setResults(res.data);
    } catch (err) {
      setError('Search failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleInput = (e) => {
    const val = e.target.value;
    setQuery(val);
    if (val.trim().length >= 2) {
      clearTimeout(window._searchTimer);
      window._searchTimer = setTimeout(() => doSearch(val), 350);
    } else {
      setResults(null);
    }
  };

  const totalResults = results
    ? (results.candidates?.length || 0) + (results.recruiters?.length || 0) + (results.companies?.length || 0) + (results.sessions?.length || 0)
    : 0;

  return (
    <div className="min-h-screen bg-[#070A13] text-white">
      {/* Header */}
      <div className="bg-slate-900/80 border-b border-slate-800 sticky top-0 z-50 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/candidate/dashboard" className="flex items-center space-x-2">
            <Brain className="h-7 w-7 text-cyan-400" />
            <span className="text-lg font-black">Smart<span className="text-cyan-400">Hire</span> AI</span>
          </Link>
          <button onClick={() => navigate(-1)} className="text-sm text-slate-400 hover:text-white transition">← Back</button>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-6 py-12">
        {/* Hero */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center space-x-2 px-3 py-1.5 bg-cyan-500/10 border border-cyan-500/20 rounded-full mb-4">
            <Search className="h-3.5 w-3.5 text-cyan-400" />
            <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider">Global Search</span>
          </div>
          <h1 className="text-3xl font-black text-white mb-2">Search by SmartHire ID</h1>
          <p className="text-slate-400 text-sm">Find candidates, recruiters, and sessions by ID or name</p>
        </div>

        {/* Search Input */}
        <div className="relative mb-8">
          <Search className="absolute left-4 top-4 h-5 w-5 text-slate-500" />
          {loading && <Loader2 className="absolute right-4 top-4 h-5 w-5 text-cyan-400 animate-spin" />}
          <input
            type="text"
            value={query}
            onChange={handleInput}
            placeholder="SH-CAN-2026-000145, Rohit Kumar, rohit@email.com..."
            className="w-full bg-slate-900 border border-slate-700 focus:border-cyan-500 rounded-2xl py-4 pl-12 pr-12 text-white placeholder-slate-600 focus:outline-none text-sm transition-all"
            autoFocus
          />
        </div>

        {error && (
          <div className="p-4 bg-red-950/40 border border-red-800 rounded-xl text-red-400 text-sm mb-6">{error}</div>
        )}

        <AnimatePresence>
          {results && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
              {totalResults === 0 ? (
                <div className="text-center py-16 text-slate-500">
                  <Search className="h-12 w-12 mx-auto mb-3 opacity-30" />
                  <p className="font-bold">No results found</p>
                  <p className="text-sm mt-1">Try a different ID or name</p>
                </div>
              ) : (
                <>
                  <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">
                    {totalResults} result{totalResults !== 1 ? 's' : ''} found
                  </p>

                  {results.candidates?.length > 0 && (
                    <div>
                      <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center space-x-2">
                        <User className="h-3.5 w-3.5" />
                        <span>Candidates ({results.candidates.length})</span>
                      </h3>
                      <div className="space-y-3">
                        {results.candidates.map((c, i) => (
                          <CandidateCard key={i} candidate={c} onInvite={(cand) => {
                            navigate('/interview/setup', { state: { inviteCandidate: cand } });
                          }} />
                        ))}
                      </div>
                    </div>
                  )}

                  {results.recruiters?.length > 0 && (
                    <div>
                      <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center space-x-2">
                        <Briefcase className="h-3.5 w-3.5" />
                        <span>Recruiters ({results.recruiters.length})</span>
                      </h3>
                      <div className="space-y-3">
                        {results.recruiters.map((r, i) => (
                          <div key={i} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
                            <div>
                              <div className="font-bold text-white">{r.name}</div>
                              <div className="text-xs font-mono text-slate-500">{r.public_id}</div>
                            </div>
                            <span className="text-xs px-2 py-1 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-lg font-bold uppercase">{r.role}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {results.sessions?.length > 0 && (
                    <div>
                      <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center space-x-2">
                        <Code className="h-3.5 w-3.5" />
                        <span>Sessions ({results.sessions.length})</span>
                      </h3>
                      <div className="space-y-3">
                        {results.sessions.map((s, i) => (
                          <div key={i} className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                            <div className="flex items-center justify-between">
                              <div>
                                <div className="font-bold text-white text-sm">{s.job_title}</div>
                                <div className="text-xs font-mono text-slate-500">{s.public_id}</div>
                              </div>
                              <span className={`text-xs px-2 py-1 rounded-lg font-bold border ${
                                s.status === 'completed' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' :
                                s.status === 'in_progress' ? 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400' :
                                'bg-slate-700 border-slate-600 text-slate-400'
                              }`}>{s.status}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {!results && !loading && (
          <div className="text-center py-16 text-slate-600">
            <Search className="h-16 w-16 mx-auto mb-4 opacity-20" />
            <p className="text-sm">Start typing to search across SmartHire AI</p>
            <div className="mt-6 grid grid-cols-2 gap-3 max-w-xs mx-auto text-xs">
              <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl text-slate-500">SH-CAN-2026-000001</div>
              <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl text-slate-500">Rohit Kumar</div>
              <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl text-slate-500">SES-2026-000001</div>
              <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl text-slate-500">john@email.com</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
