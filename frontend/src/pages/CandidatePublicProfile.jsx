import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { UserPlus, ArrowLeft, Mail, Phone, MapPin, Briefcase, Github, Linkedin, Globe, Award, CheckCircle } from 'lucide-react';

const API = 'http://localhost:8000';

export default function CandidatePublicProfile() {
  const { publicId } = useParams();
  const { token, user } = useAuth();
  const navigate = useNavigate();
  
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [requestSent, setRequestSent] = useState(false);

  useEffect(() => {
    fetchProfile();
  }, [publicId]);

  const fetchProfile = async () => {
    try {
      const res = await axios.get(`${API}/api/networking/profile/${publicId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setProfile(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleConnect = async () => {
    try {
      await axios.post(`${API}/api/networking/connections/request?receiver_id=${profile.id}`, null, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setRequestSent(true);
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to send request');
    }
  };

  if (loading) return <div className="min-h-screen bg-[#070A13] flex items-center justify-center"><div className="h-8 w-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" /></div>;
  if (!profile) return <div className="min-h-screen bg-[#070A13] text-white flex items-center justify-center">Profile not found.</div>;

  return (
    <div className="min-h-screen bg-[#070A13] text-slate-100 p-8">
      <div className="max-w-4xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="flex items-center space-x-4">
          <button onClick={() => navigate(-1)} className="p-2 bg-slate-900 rounded-xl hover:bg-slate-800 transition">
            <ArrowLeft className="h-5 w-5 text-slate-400" />
          </button>
          <h1 className="text-2xl font-black text-white">Public Profile</h1>
        </div>

        {/* Profile Card */}
        <div className="bg-slate-900/50 border border-slate-800 rounded-3xl p-8 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl" />
          
          <div className="relative flex flex-col md:flex-row items-start gap-8">
            <div className="h-32 w-32 bg-slate-800 border-4 border-slate-900 rounded-full flex items-center justify-center text-4xl font-black text-cyan-400 overflow-hidden flex-shrink-0">
              {profile.profile_photo ? <img src={profile.profile_photo} className="h-full w-full object-cover" /> : profile.full_name.charAt(0)}
            </div>
            
            <div className="flex-1 space-y-4">
              <div>
                <h2 className="text-3xl font-black text-white">{profile.full_name}</h2>
                <p className="text-cyan-400 font-bold text-lg">{profile.preferred_job_role || 'Candidate'}</p>
                <div className="flex items-center space-x-4 mt-2 text-sm text-slate-400">
                  {profile.location && profile.location !== 'Hidden' && (
                    <span className="flex items-center space-x-1"><MapPin className="h-4 w-4" /> <span>{profile.location}</span></span>
                  )}
                  {profile.experience_level && (
                    <span className="flex items-center space-x-1"><Briefcase className="h-4 w-4" /> <span>{profile.experience_level}</span></span>
                  )}
                </div>
              </div>
              
              <div className="flex flex-wrap gap-4">
                {profile.email !== 'Hidden' && (
                  <span className="flex items-center space-x-2 text-sm text-slate-300 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
                    <Mail className="h-4 w-4 text-slate-500" /> <span>{profile.email}</span>
                  </span>
                )}
                {profile.phone_number && profile.phone_number !== 'Hidden' && (
                  <span className="flex items-center space-x-2 text-sm text-slate-300 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800">
                    <Phone className="h-4 w-4 text-slate-500" /> <span>{profile.phone_number}</span>
                  </span>
                )}
              </div>

              {profile.about_me && (
                <div className="text-sm text-slate-400 leading-relaxed max-w-2xl">
                  {profile.about_me}
                </div>
              )}
              
              <div className="flex gap-4 pt-4">
                {profile.id !== user?.id && (
                  <button 
                    onClick={handleConnect}
                    disabled={requestSent}
                    className={`flex items-center space-x-2 px-6 py-2.5 rounded-xl font-bold transition ${requestSent ? 'bg-emerald-500/20 text-emerald-400' : 'bg-cyan-500 hover:bg-cyan-400 text-white'}`}
                  >
                    {requestSent ? <CheckCircle className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                    <span>{requestSent ? 'Request Sent' : 'Connect'}</span>
                  </button>
                )}
                
                <div className="flex gap-2 ml-auto">
                  {profile.linkedin_url && (
                    <a href={profile.linkedin_url} target="_blank" className="p-2.5 bg-slate-900 border border-slate-800 rounded-xl text-indigo-400 hover:bg-slate-800"><Linkedin className="h-5 w-5" /></a>
                  )}
                  {profile.github_url && (
                    <a href={profile.github_url} target="_blank" className="p-2.5 bg-slate-900 border border-slate-800 rounded-xl text-slate-300 hover:bg-slate-800"><Github className="h-5 w-5" /></a>
                  )}
                  {profile.portfolio_url && (
                    <a href={profile.portfolio_url} target="_blank" className="p-2.5 bg-slate-900 border border-slate-800 rounded-xl text-cyan-400 hover:bg-slate-800"><Globe className="h-5 w-5" /></a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
        
      </div>
    </div>
  );
}
