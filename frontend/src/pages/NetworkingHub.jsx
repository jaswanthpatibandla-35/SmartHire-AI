import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { Search, Users, MessageSquare, Check, X, ArrowLeft, ArrowRight } from 'lucide-react';
import ChatWindow from '../components/ChatWindow';

const API = 'http://localhost:8000';

export default function NetworkingHub() {
  const { token, user } = useAuth();
  const navigate = useNavigate();
  
  const [activeTab, setActiveTab] = useState('search'); // search, connections, messages
  const [searchQuery, setSearchQuery] = useState('');
  const [candidates, setCandidates] = useState([]);
  const [connections, setConnections] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);

  useEffect(() => {
    if (activeTab === 'search') searchCandidates();
    if (activeTab === 'connections') fetchConnections();
    if (activeTab === 'messages') fetchConversations();
  }, [activeTab]);

  const searchCandidates = async () => {
    try {
      const res = await axios.get(`${API}/api/networking/search?q=${searchQuery}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setCandidates(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchConnections = async () => {
    try {
      const res = await axios.get(`${API}/api/networking/connections`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setConnections(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchConversations = async () => {
    try {
      const res = await axios.get(`${API}/api/networking/conversations`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setConversations(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSendRequest = async (receiverId) => {
    try {
      await axios.post(`${API}/api/networking/connections/request?receiver_id=${receiverId}`, null, {
        headers: { Authorization: `Bearer ${token}` }
      });
      alert('Connection request sent!');
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to send request');
    }
  };

  const handleAccept = async (connId) => {
    try {
      await axios.post(`${API}/api/networking/connections/${connId}/accept`, null, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchConnections();
    } catch (err) {
      console.error(err);
    }
  };

  const handleReject = async (connId) => {
    try {
      await axios.post(`${API}/api/networking/connections/${connId}/reject`, null, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchConnections();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="min-h-screen bg-[#070A13] text-slate-100 p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <button onClick={() => navigate(-1)} className="p-2 bg-slate-900 rounded-xl hover:bg-slate-800 transition">
              <ArrowLeft className="h-5 w-5 text-slate-400" />
            </button>
            <div>
              <h1 className="text-2xl font-black text-white">Networking Hub</h1>
              <p className="text-sm text-slate-500">Connect with other candidates and chat.</p>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex space-x-2 border-b border-slate-900 pb-px">
          {[
            { id: 'search', label: 'Discover Candidates', icon: Search },
            { id: 'connections', label: 'My Connections', icon: Users },
            { id: 'messages', label: 'Messages', icon: MessageSquare }
          ].map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 px-6 py-3 border-b-2 font-bold text-sm transition ${
                  activeTab === tab.id ? 'border-cyan-400 text-cyan-400' : 'border-transparent text-slate-500 hover:text-slate-300'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className="pt-4">
          
          {/* SEARCH TAB */}
          {activeTab === 'search' && (
            <div className="space-y-6">
              <div className="flex gap-4">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search by name, ID, or role..."
                  className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-5 py-3 text-sm text-white focus:outline-none focus:border-cyan-500"
                  onKeyDown={e => e.key === 'Enter' && searchCandidates()}
                />
                <button onClick={searchCandidates} className="px-6 py-3 bg-cyan-500 text-white font-bold rounded-xl hover:bg-cyan-400 transition">
                  Search
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {candidates.map(c => (
                  <div key={c.id} className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6 flex flex-col items-center text-center hover:border-slate-700 transition">
                    <div className="h-16 w-16 bg-slate-800 rounded-full mb-4 flex items-center justify-center text-2xl font-black text-cyan-400">
                      {c.profile_photo ? <img src={c.profile_photo} className="h-full w-full rounded-full object-cover" /> : c.full_name.charAt(0)}
                    </div>
                    <h3 className="text-base font-bold text-white">{c.full_name}</h3>
                    <p className="text-xs text-cyan-400 font-bold mb-4">{c.preferred_job_role || 'Candidate'}</p>
                    <div className="flex gap-2 w-full mt-auto">
                      <button onClick={() => navigate(`/profile/${c.public_id}`)} className="flex-1 py-2 bg-slate-800 text-xs font-bold text-slate-300 rounded-lg hover:bg-slate-700 transition">View Profile</button>
                      <button onClick={() => handleSendRequest(c.id)} className="flex-1 py-2 bg-indigo-500 text-xs font-bold text-white rounded-lg hover:bg-indigo-400 transition">Connect</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CONNECTIONS TAB */}
          {activeTab === 'connections' && (
            <div className="space-y-6">
              <h3 className="text-lg font-bold text-white">Pending Requests</h3>
              <div className="grid grid-cols-1 gap-4">
                {connections.filter(c => c.status === 'Pending' && c.receiver_id === user.id).map(c => (
                  <div key={c.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex justify-between items-center">
                    <div>
                      <div className="font-bold text-white text-sm">Someone wants to connect</div>
                      <div className="text-xs text-slate-400">Connection ID: {c.id}</div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => handleAccept(c.id)} className="p-2 bg-emerald-500/10 text-emerald-400 rounded-lg hover:bg-emerald-500/20"><Check className="h-4 w-4" /></button>
                      <button onClick={() => handleReject(c.id)} className="p-2 bg-red-500/10 text-red-400 rounded-lg hover:bg-red-500/20"><X className="h-4 w-4" /></button>
                    </div>
                  </div>
                ))}
              </div>

              <h3 className="text-lg font-bold text-white mt-8">My Connections</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {connections.filter(c => c.status === 'Accepted').map(c => {
                  const isSender = c.sender_id === user.id;
                  const friendId = isSender ? c.receiver_id : c.sender_id;
                  return (
                    <div key={c.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex justify-between items-center">
                      <span className="font-bold text-sm text-slate-300">Connected with ID: {friendId}</span>
                      <button onClick={() => setActiveTab('messages')} className="text-xs text-cyan-400 font-bold">Message</button>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* MESSAGES TAB */}
          {activeTab === 'messages' && (
            <div className="flex h-[600px] border border-slate-800 rounded-2xl overflow-hidden bg-slate-950">
              <div className="w-1/3 border-r border-slate-800 overflow-y-auto">
                <div className="p-4 border-b border-slate-900 font-bold text-white">Conversations</div>
                {conversations.map(c => (
                  <div key={c.id} onClick={() => setActiveConversation(c)} className={`p-4 border-b border-slate-900 cursor-pointer transition ${activeConversation?.id === c.id ? 'bg-slate-900' : 'hover:bg-slate-900/50'}`}>
                    <div className="font-bold text-sm text-slate-200">{c.other_user?.full_name}</div>
                    <div className="text-xs text-slate-500 truncate">{c.last_message?.message || 'No messages yet'}</div>
                  </div>
                ))}
              </div>
              <div className="flex-1 bg-slate-900/30 flex items-center justify-center relative">
                {activeConversation ? (
                  <ChatWindow conversation={activeConversation} onClose={() => setActiveConversation(null)} />
                ) : (
                  <div className="text-slate-500 text-sm font-bold flex flex-col items-center">
                    <MessageSquare className="h-8 w-8 mb-2 opacity-50" />
                    Select a conversation to start chatting
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
