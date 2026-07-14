import React, { useState, useEffect } from 'react';
import { X, Camera, Edit3, Github, Linkedin, Globe, MapPin, Briefcase, Award, FileText, ChevronRight, Percent } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';

const API = 'http://localhost:8000';

export default function ProfileDrawer({ isOpen, onClose }) {
  const { user, token } = useAuth();
  const [profile, setProfile] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [editMode, setEditMode] = useState(false);
  const [formData, setFormData] = useState({});
  const [completionScore, setCompletionScore] = useState(0);
  const [missingFields, setMissingFields] = useState([]);

  useEffect(() => {
    if (isOpen && token) {
      fetchProfile();
      fetchResumes();
    }
  }, [isOpen, token]);

  const fetchProfile = async () => {
    try {
      const res = await axios.get(`${API}/api/networking/profile`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setProfile(res.data);
      setFormData(res.data);
      calculateCompletion(res.data);
      setLoading(false);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchResumes = async () => {
    try {
      const res = await axios.get(`${API}/api/resumes`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setResumes(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const calculateCompletion = (data) => {
    const fields = [
      { key: 'profile_photo', label: 'Profile Picture' },
      { key: 'linkedin_url', label: 'LinkedIn Profile' },
      { key: 'github_url', label: 'GitHub Profile' },
      { key: 'portfolio_url', label: 'Portfolio Website' },
      { key: 'preferred_job_role', label: 'Preferred Job Role' },
      { key: 'experience_level', label: 'Experience Level' },
      { key: 'location', label: 'Location' },
      { key: 'expected_salary', label: 'Expected Salary' }
    ];

    let filled = 0;
    const missing = [];

    fields.forEach(f => {
      if (data[f.key] && data[f.key].trim() !== '') {
        filled++;
      } else {
        missing.push(f);
      }
    });

    // Base info like name/email is 20%
    const baseScore = 20;
    const fieldScore = (filled / fields.length) * 80;
    
    setCompletionScore(Math.round(baseScore + fieldScore));
    setMissingFields(missing);
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSave = async () => {
    try {
      const res = await axios.put(`${API}/api/networking/profile`, formData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setProfile(res.data);
      calculateCompletion(res.data);
      setEditMode(false);
    } catch (err) {
      console.error(err);
    }
  };

  if (!isOpen) return null;
  
  const latestResume = resumes.length > 0 ? resumes[0] : null;

  return (
    <AnimatePresence>
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end"
        onClick={onClose}
      >
        <motion.div 
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 200 }}
          className="w-full max-w-md bg-slate-950 border-l border-slate-800 h-full overflow-y-auto flex flex-col shadow-2xl"
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="p-6 border-b border-slate-900 flex justify-between items-center sticky top-0 bg-slate-950/90 backdrop-blur-md z-10">
            <h2 className="text-lg font-black text-white">Candidate Profile</h2>
            <button onClick={onClose} className="p-2 bg-slate-900 hover:bg-slate-800 text-slate-400 rounded-xl transition">
              <X className="h-5 w-5" />
            </button>
          </div>

          {loading ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="h-8 w-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <div className="p-6 space-y-8 flex-1">
              
              {/* Profile Header */}
              <div className="flex flex-col items-center text-center space-y-4">
                <div className="relative">
                  <div className="h-24 w-24 rounded-full bg-slate-800 border-4 border-slate-900 flex items-center justify-center overflow-hidden">
                    {profile?.profile_photo ? (
                      <img src={profile.profile_photo} alt="Profile" className="h-full w-full object-cover" />
                    ) : (
                      <span className="text-3xl font-black text-cyan-400">{profile?.full_name?.charAt(0)}</span>
                    )}
                  </div>
                  {editMode && (
                    <button className="absolute bottom-0 right-0 p-2 bg-cyan-500 rounded-full text-white shadow-lg hover:bg-cyan-400 transition">
                      <Camera className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white">{profile?.full_name}</h3>
                  <p className="text-sm text-cyan-400 font-bold">{profile?.preferred_job_role || 'Candidate'}</p>
                  <p className="text-xs text-slate-500 mt-1">{profile?.location || 'Location not set'}</p>
                </div>
                
                {!editMode && (
                  <button onClick={() => setEditMode(true)} className="flex items-center space-x-2 px-4 py-2 bg-slate-900 border border-slate-800 text-xs font-bold text-slate-300 rounded-lg hover:bg-slate-800 transition">
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit Profile</span>
                  </button>
                )}
              </div>

              {/* AI Completion Progress */}
              <div className="p-5 bg-gradient-to-br from-cyan-500/10 to-indigo-500/5 border border-cyan-500/20 rounded-2xl space-y-4">
                <div className="flex justify-between items-center">
                  <div className="flex items-center space-x-2">
                    <Percent className="h-4 w-4 text-cyan-400" />
                    <span className="text-sm font-bold text-slate-200">Profile Strength</span>
                  </div>
                  <span className="text-sm font-black text-cyan-400">{completionScore}%</span>
                </div>
                
                <div className="h-2 w-full bg-slate-900 rounded-full overflow-hidden">
                  <div className="h-full bg-cyan-400 transition-all duration-1000" style={{ width: `${completionScore}%` }} />
                </div>
                
                {missingFields.length > 0 && !editMode && (
                  <div className="space-y-2">
                    <p className="text-xs text-slate-400">Complete your profile to stand out:</p>
                    <ul className="text-xs text-slate-500 space-y-1">
                      {missingFields.slice(0, 3).map((f, i) => (
                        <li key={i} className="flex items-center space-x-2">
                          <span className="h-1 w-1 bg-amber-400 rounded-full" />
                          <span>Add your {f.label}</span>
                        </li>
                      ))}
                      {missingFields.length > 3 && (
                        <li className="text-cyan-400 hover:underline cursor-pointer" onClick={() => setEditMode(true)}>
                          +{missingFields.length - 3} more
                        </li>
                      )}
                    </ul>
                  </div>
                )}
              </div>

              {/* Edit Mode Form */}
              {editMode ? (
                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500 uppercase">Phone Number</label>
                    <input type="text" name="phone_number" value={formData.phone_number || ''} onChange={handleChange} className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 focus:border-cyan-500 outline-none" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500 uppercase">Location</label>
                    <input type="text" name="location" value={formData.location || ''} onChange={handleChange} className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 focus:border-cyan-500 outline-none" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500 uppercase">Preferred Job Role</label>
                    <input type="text" name="preferred_job_role" value={formData.preferred_job_role || ''} onChange={handleChange} className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 focus:border-cyan-500 outline-none" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500 uppercase">LinkedIn URL</label>
                    <input type="text" name="linkedin_url" value={formData.linkedin_url || ''} onChange={handleChange} className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 focus:border-cyan-500 outline-none" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500 uppercase">GitHub URL</label>
                    <input type="text" name="github_url" value={formData.github_url || ''} onChange={handleChange} className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 focus:border-cyan-500 outline-none" />
                  </div>
                  
                  <div className="flex gap-3 pt-4">
                    <button onClick={handleSave} className="flex-1 bg-cyan-500 text-white text-xs font-bold py-3 rounded-xl hover:bg-cyan-400 transition">Save Changes</button>
                    <button onClick={() => setEditMode(false)} className="flex-1 bg-slate-900 text-slate-300 text-xs font-bold py-3 rounded-xl hover:bg-slate-800 transition border border-slate-800">Cancel</button>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Social Links */}
                  <div className="flex justify-center gap-4">
                    {profile?.linkedin_url && (
                      <a href={profile.linkedin_url} target="_blank" rel="noreferrer" className="p-3 bg-slate-900 rounded-xl text-indigo-400 hover:bg-slate-800 transition">
                        <Linkedin className="h-5 w-5" />
                      </a>
                    )}
                    {profile?.github_url && (
                      <a href={profile.github_url} target="_blank" rel="noreferrer" className="p-3 bg-slate-900 rounded-xl text-slate-300 hover:bg-slate-800 transition">
                        <Github className="h-5 w-5" />
                      </a>
                    )}
                    {profile?.portfolio_url && (
                      <a href={profile.portfolio_url} target="_blank" rel="noreferrer" className="p-3 bg-slate-900 rounded-xl text-cyan-400 hover:bg-slate-800 transition">
                        <Globe className="h-5 w-5" />
                      </a>
                    )}
                  </div>

                  {/* Resume Details (Extracted) */}
                  <div className="space-y-4">
                    <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center space-x-2">
                      <FileText className="h-4 w-4 text-cyan-400" />
                      <span>Resume Highlights</span>
                    </h4>
                    
                    {latestResume ? (
                      <div className="space-y-4">
                        {latestResume.skills && (
                          <div className="p-4 bg-slate-900/60 border border-slate-800 rounded-xl">
                            <span className="text-[10px] font-bold text-slate-500 uppercase mb-2 block">Skills</span>
                            <div className="flex flex-wrap gap-1.5">
                              {latestResume.skills.split(',').map((s, i) => (
                                <span key={i} className="px-2 py-1 bg-slate-950 border border-slate-800 text-[10px] text-slate-300 rounded">{s.trim()}</span>
                              ))}
                            </div>
                          </div>
                        )}
                        
                        {latestResume.education && (
                          <div className="p-4 bg-slate-900/60 border border-slate-800 rounded-xl">
                            <span className="text-[10px] font-bold text-slate-500 uppercase mb-2 block">Education</span>
                            <p className="text-xs text-slate-300 line-clamp-3">{latestResume.education}</p>
                          </div>
                        )}
                        
                        {latestResume.projects && (
                          <div className="p-4 bg-slate-900/60 border border-slate-800 rounded-xl">
                            <span className="text-[10px] font-bold text-slate-500 uppercase mb-2 block">Projects</span>
                            <p className="text-xs text-slate-300 line-clamp-3">{latestResume.projects}</p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="p-6 bg-slate-900/60 border border-slate-800 rounded-xl text-center space-y-2">
                        <p className="text-xs text-slate-400">No resume uploaded yet.</p>
                        <a href="/resume-upload" className="text-cyan-400 text-xs font-bold hover:underline">Upload Resume</a>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
