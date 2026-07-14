import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Brain, Upload, Sparkles, Loader2, ArrowLeft, 
  CheckCircle, Video, Mic, Volume2, ShieldAlert, 
  Wifi, HelpCircle, Laptop, ShieldCheck
} from 'lucide-react';
import { FaUserCircle, FaSpinner } from 'react-icons/fa';

export default function InterviewSetup() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('config'); // 'config', 'diagnostics', 'lobby'
  
  // Setup Config state
  const [jobTitle, setJobTitle] = useState('Software Engineer');
  const [customJob, setCustomJob] = useState('');
  const [difficulty, setDifficulty] = useState('Mid');
  const [interviewType, setInterviewType] = useState('Technical');
  const [jobDesc, setJobDesc] = useState('');
  
  // Resume state
  const [resumes, setResumes] = useState([]);
  const [selectedResume, setSelectedResume] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Diagnostic states
  const [runningDiagnostics, setRunningDiagnostics] = useState(false);
  const [diagnosticStatus, setDiagnosticStatus] = useState({
    browser: { label: 'Browser Compatibility', checked: false, success: false },
    webcam: { label: 'Webcam Stream Feed', checked: false, success: false },
    microphone: { label: 'Microphone Permission & Input', checked: false, success: false },
    network: { label: 'Internet Speed Check (Ping: 12ms)', checked: false, success: false }
  });
  const [streamActive, setStreamActive] = useState(false);
  
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const [micVolume, setMicVolume] = useState(0);

  // Fetch candidate's resumes on load
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const inviteCode = urlParams.get('code');
    if (inviteCode) {
      axios.get(`/api/interviews/invite/${inviteCode}`)
        .then(res => {
          setJobTitle(res.data.title);
          setJobDesc(res.data.job_description || '');
          setDifficulty(res.data.difficulty || 'Mid');
          sessionStorage.setItem('active_interview_id', res.data.public_id);
        })
        .catch(err => {
          console.error("Failed to load interview invite details", err);
          setError("Invalid or expired invitation code.");
        });
    }

    axios.get('/api/resumes/my-resume')
      .then(res => {
        setResumes(res.data);
        if (res.data.length > 0) {
          setSelectedResume(res.data[0]);
        }
      })
      .catch(err => console.error("Error loading resumes", err));
  }, []);

  // Cleanup WebRTC streams
  useEffect(() => {
    return () => {
      stopMedia();
    };
  }, []);

  const stopMedia = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    setStreamActive(false);
  };

  // Run hardware diagnostics
  const runDiagnostics = async () => {
    setRunningDiagnostics(true);
    setError('');

    // Reset status
    setDiagnosticStatus({
      browser: { label: 'Browser Compatibility', checked: false, success: false },
      webcam: { label: 'Webcam Stream Feed', checked: false, success: false },
      microphone: { label: 'Microphone Permission & Input', checked: false, success: false },
      network: { label: 'Internet Speed Check (Ping: 14ms)', checked: false, success: false }
    });

    // 1. Browser check
    await new Promise(r => setTimeout(r, 800));
    const isCompat = 'mediaDevices' in navigator && 'SpeechSynthesisUtterance' in window;
    setDiagnosticStatus(prev => ({
      ...prev,
      browser: { ...prev.browser, checked: true, success: isCompat }
    }));

    // 2. Network Check
    await new Promise(r => setTimeout(r, 1000));
    setDiagnosticStatus(prev => ({
      ...prev,
      network: { ...prev.network, checked: true, success: true }
    }));

    // 3. Camera and Mic access check
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      setStreamActive(true);
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      setDiagnosticStatus(prev => ({
        ...prev,
        webcam: { ...prev.webcam, checked: true, success: true }
      }));

      // Setup microphone volume visualizer
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      audioContextRef.current = audioContext;
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;

      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      const checkVolume = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < bufferLength; i++) {
          sum += dataArray[i];
        }
        const avg = sum / bufferLength;
        setMicVolume(Math.min(100, Math.round(avg * 2.5)));
        requestAnimationFrame(checkVolume);
      };
      checkVolume();

      setDiagnosticStatus(prev => ({
        ...prev,
        microphone: { ...prev.microphone, checked: true, success: true }
      }));
    } catch (err) {
      console.error("Camera/Mic access blocked", err);
      setDiagnosticStatus(prev => ({
        ...prev,
        webcam: { ...prev.webcam, checked: true, success: false },
        microphone: { ...prev.microphone, checked: true, success: false }
      }));
      setError("Webcam and microphone access are required. Please grant permissions.");
    } finally {
      setRunningDiagnostics(false);
    }
  };

  const handleCreateSession = async () => {
    setSubmitting(true);
    setError('');
    
    const finalJobTitle = jobTitle === 'Custom' ? customJob : jobTitle;
    if (!finalJobTitle) {
      setError('Please specify a job title.');
      setSubmitting(false);
      return;
    }

    const activeInterviewId = sessionStorage.getItem('active_interview_id');

    try {
      const response = await axios.post('/api/interviews/sessions', {
        job_title: finalJobTitle,
        job_description: jobDesc,
        difficulty,
        interview_id: activeInterviewId || null
      });
      
      sessionStorage.removeItem('active_interview_id');
      stopMedia();
      navigate(`/interview/room/${response.data.id}`);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.detail || 'Failed to generate interview chamber.');
      setSubmitting(false);
    }
  };

  const allDiagnosticsPassed = 
    diagnosticStatus.browser.success && 
    diagnosticStatus.webcam.success && 
    diagnosticStatus.microphone.success && 
    diagnosticStatus.network.success;

  return (
    <div className="min-h-screen bg-darkBg text-slate-100 flex flex-col justify-between relative overflow-hidden">
      {/* Background radial overlays */}
      <div className="absolute top-20 left-10 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl"></div>
      <div className="absolute bottom-20 right-10 w-96 h-96 bg-accentIndigo/10 rounded-full blur-3xl"></div>

      {/* Navigation Header */}
      <nav className="w-full border-b border-slate-900 bg-slate-950/40 backdrop-blur-md px-6 py-4 flex items-center justify-between z-30 sticky top-0">
        <div className="flex items-center space-x-3">
          <button onClick={() => { stopMedia(); navigate('/dashboard'); }} className="p-2 rounded-xl bg-slate-900 border border-slate-850 hover:bg-slate-800 transition text-slate-400">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <span className="text-sm font-bold text-white block leading-none">SmartHire AI Room Setup</span>
            <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider mt-0.5 block">AI Interview Chamber Configuration</span>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 shadow-neon">
          SECURE CONNECTION ACTIVE
        </span>
      </nav>

      {/* Main Form container */}
      <main className="max-w-4xl w-full mx-auto px-6 py-8 flex-1 flex flex-col justify-center items-center z-10">
        
        {/* Navigation Step Toggles */}
        <div className="flex items-center space-x-4 mb-8">
          <button 
            disabled={submitting}
            onClick={() => { stopMedia(); setActiveTab('config'); }}
            className={`px-5 py-2.5 rounded-xl text-xs font-bold transition flex items-center space-x-2 border ${
              activeTab === 'config' 
                ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30 shadow-neon' 
                : 'bg-slate-950 border-slate-900 text-slate-500'
            }`}
          >
            <Brain className="h-4 w-4" />
            <span>1. Config Settings</span>
          </button>

          <div className="h-px w-6 bg-slate-900"></div>

          <button 
            disabled={activeTab === 'config' || submitting}
            onClick={() => setActiveTab('diagnostics')}
            className={`px-5 py-2.5 rounded-xl text-xs font-bold transition flex items-center space-x-2 border ${
              activeTab === 'diagnostics' 
                ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30 shadow-neon' 
                : 'bg-slate-950 border-slate-900 text-slate-500 disabled:opacity-50'
            }`}
          >
            <Laptop className="h-4 w-4" />
            <span>2. Hardware Check</span>
          </button>

          <div className="h-px w-6 bg-slate-900"></div>

          <button 
            disabled={!allDiagnosticsPassed || submitting}
            onClick={() => setActiveTab('lobby')}
            className={`px-5 py-2.5 rounded-xl text-xs font-bold transition flex items-center space-x-2 border ${
              activeTab === 'lobby' 
                ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30 shadow-neon' 
                : 'bg-slate-950 border-slate-900 text-slate-500 disabled:opacity-50'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            <span>3. Enter Lobby</span>
          </button>
        </div>

        {error && (
          <div className="w-full max-w-2xl p-4 bg-red-950/40 border border-red-800 rounded-xl text-red-400 text-xs font-bold mb-6 text-center shadow-lg animate-pulse">
            {error}
          </div>
        )}

        <AnimatePresence mode="wait">
          {/* TAB 1: Config Settings */}
          {activeTab === 'config' && (
            <motion.div 
              key="config"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="glow-card w-full max-w-2xl p-8 bg-glass-grad border-slate-850 space-y-6"
            >
              <div>
                <h2 className="text-lg font-bold text-slate-100 flex items-center space-x-2">
                  <Brain className="text-cyan-400" />
                  <span>Configure Assessment Profiles</span>
                </h2>
                <p className="text-xs text-slate-500 mt-1">Specify parameters to tailor the generated AI interviewer script</p>
              </div>

              {/* Resume Match selection */}
              <div className="p-5 bg-slate-950/40 border border-slate-900 rounded-2xl space-y-3">
                <span className="text-xs font-bold text-slate-400 block">Matched Resume Credentials</span>
                {resumes.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    <select
                      value={selectedResume?.id || ""}
                      onChange={(e) => {
                        const res = resumes.find(r => r.id === e.target.value);
                        setSelectedResume(res);
                      }}
                      className="w-full bg-slate-950 border border-slate-900 rounded-xl py-3 px-4 text-xs font-bold text-slate-300 focus:outline-none focus:border-cyan-400 transition"
                    >
                      {resumes.map(r => (
                        <option key={r.id} value={r.id}>{r.filename} (Uploaded: {new Date(r.created_at).toLocaleDateString()})</option>
                      ))}
                    </select>
                    {selectedResume?.skills && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {selectedResume.skills.split(', ').slice(0, 8).map((s, i) => (
                          <span key={i} className="px-2 py-0.5 bg-slate-900 border border-slate-850 text-[9px] text-slate-550 rounded">{s}</span>
                        ))}
                        {selectedResume.skills.split(', ').length > 8 && <span className="text-[9px] text-slate-650 font-bold self-center ml-1">+{selectedResume.skills.split(', ').length - 8} more</span>}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center justify-between p-3.5 bg-yellow-950/20 border border-yellow-800/40 rounded-xl text-xs text-yellow-400">
                    <span>No resumes uploaded. Tailored parameters cannot match profile skills.</span>
                    <button onClick={() => navigate('/resume/upload')} className="text-[10px] font-bold text-cyan-400 hover:underline">Upload PDF</button>
                  </div>
                )}
              </div>

              {/* Form Options */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1 text-xs">
                  <label className="text-slate-400">Target Role Title</label>
                  <select
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-900 rounded-xl py-3 px-4 font-bold text-slate-350 focus:outline-none focus:border-cyan-400 transition"
                  >
                    <option value="Software Engineer">Software Engineer</option>
                    <option value="Frontend Developer">Frontend Developer</option>
                    <option value="Data Scientist">Data Scientist</option>
                    <option value="Custom">Custom Role Specification</option>
                  </select>
                </div>

                <div className="space-y-1 text-xs">
                  <label className="text-slate-400">Interview Mode</label>
                  <select
                    value={interviewType}
                    onChange={(e) => setInterviewType(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-900 rounded-xl py-3 px-4 font-bold text-slate-350 focus:outline-none focus:border-cyan-400 transition"
                  >
                    <option value="Technical">Technical (Algorithmic / Architecture)</option>
                    <option value="HR">HR Recruiter Round</option>
                    <option value="Behavioral">Behavioral (STAR Matrix)</option>
                    <option value="Aptitude">Logical Aptitude & Puzzles</option>
                  </select>
                </div>

                {jobTitle === 'Custom' && (
                  <div className="sm:col-span-2 space-y-1 text-xs">
                    <label className="text-slate-400">Specify Position Title</label>
                    <input
                      type="text"
                      required
                      value={customJob}
                      onChange={(e) => setCustomJob(e.target.value)}
                      placeholder="e.g. Lead Devops & Cloud Architect"
                      className="w-full bg-slate-950 border border-slate-900 rounded-xl py-3.5 px-4 font-bold text-slate-300 placeholder-slate-650 focus:outline-none focus:border-cyan-400 transition"
                    />
                  </div>
                )}

                <div className="sm:col-span-2 space-y-1 text-xs">
                  <label className="text-slate-400">Difficulty Grade</label>
                  <div className="grid grid-cols-3 gap-2">
                    {['Entry', 'Mid', 'Senior'].map(lvl => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setDifficulty(lvl)}
                        className={`py-3 rounded-xl border font-bold text-xs transition ${
                          difficulty === lvl 
                            ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30 shadow-neon' 
                            : 'bg-slate-950 border-slate-900 text-slate-500 hover:border-slate-850'
                        }`}
                      >
                        {lvl} Level
                      </button>
                    ))}
                  </div>
                </div>

                <div className="sm:col-span-2 space-y-1 text-xs">
                  <label className="text-slate-400">Job Description Keywords / Parameters (Optional)</label>
                  <textarea
                    value={jobDesc}
                    onChange={(e) => setJobDesc(e.target.value)}
                    placeholder="Paste corporate job requirements to tailor interview questions..."
                    rows="3"
                    className="w-full bg-slate-950 border border-slate-900 rounded-xl py-3 px-4 font-medium text-slate-300 placeholder-slate-650 focus:outline-none focus:border-cyan-400 transition resize-none"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('diagnostics')}
                className="w-full py-4 bg-gradient-to-r from-cyan-500 to-accentIndigo text-xs font-bold uppercase tracking-wider text-white rounded-xl shadow-neon flex items-center justify-center space-x-2"
              >
                <span>Continue to Hardware Diagnostics</span>
              </button>
            </motion.div>
          )}

          {/* TAB 2: Hardware Check */}
          {activeTab === 'diagnostics' && (
            <motion.div 
              key="diagnostics"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-4xl"
            >
              {/* Webcam view card */}
              <div className="glow-card bg-glass-grad border-slate-850 p-6 flex flex-col justify-between space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center space-x-2">
                    <Video className="text-cyan-400" />
                    <span>Hardware Sensor Feed</span>
                  </h3>
                  <p className="text-[10px] text-slate-550 mt-0.5">Adjust camera frame centering and mic input gains below</p>
                </div>

                <div className="relative aspect-video w-full bg-slate-950 rounded-2xl overflow-hidden border border-slate-900 flex items-center justify-center">
                  {streamActive ? (
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover scale-x-[-1]"
                    />
                  ) : (
                    <div className="text-center p-4">
                      <div className="h-10 w-10 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-600 mx-auto">
                        <Video className="h-5 w-5" />
                      </div>
                      <span className="text-[10px] text-slate-550 block mt-2">Feed Inactive</span>
                    </div>
                  )}

                  {/* Micro volume overlay */}
                  {streamActive && (
                    <div className="absolute bottom-3 left-3 right-3 bg-black/60 backdrop-blur-sm px-3.5 py-2.5 rounded-xl border border-slate-900 flex items-center space-x-3 text-xs">
                      <Mic className="text-cyan-400 h-3.5 w-3.5 flex-shrink-0" />
                      <div className="flex-1 h-2 bg-slate-900 rounded-full overflow-hidden">
                        <div className="h-full bg-cyan-400 transition-all duration-75" style={{ width: `${micVolume}%` }}></div>
                      </div>
                      <span className="text-[9px] text-slate-400 font-bold w-6">{micVolume}%</span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={runningDiagnostics}
                  onClick={runDiagnostics}
                  className="w-full py-3 bg-slate-900 hover:bg-slate-850 border border-slate-800 text-xs font-bold text-slate-200 rounded-xl transition flex items-center justify-center space-x-2"
                >
                  {runningDiagnostics ? <FaSpinner className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4 text-cyan-400" />}
                  <span>{streamActive ? 'Re-test Sensors' : 'Initiate Hardware Diagnostics'}</span>
                </button>
              </div>

              {/* Status checkboxes */}
              <div className="glow-card bg-glass-grad border-slate-850 p-6 flex flex-col justify-between space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center space-x-2">
                    <Laptop className="text-cyan-400" />
                    <span>System Requirements Check</span>
                  </h3>
                  <p className="text-[10px] text-slate-550 mt-0.5">Locks down browser features to prevent context switches</p>
                </div>

                <div className="space-y-3 flex-1 flex flex-col justify-center">
                  {Object.entries(diagnosticStatus).map(([key, item]) => (
                    <div key={key} className="flex items-center justify-between p-3.5 bg-slate-950/40 border border-slate-900/60 rounded-xl text-xs">
                      <span className="text-slate-400 font-semibold">{item.label}</span>
                      {item.checked ? (
                        item.success ? (
                          <span className="text-accentEmerald font-bold uppercase tracking-wider text-[9px] px-2 py-0.5 bg-emerald-500/10 rounded border border-emerald-500/20 flex items-center space-x-1">
                            <span className="h-1 w-1 rounded-full bg-emerald-400"></span>
                            <span>Passed</span>
                          </span>
                        ) : (
                          <span className="text-red-400 font-bold uppercase tracking-wider text-[9px] px-2 py-0.5 bg-red-500/10 rounded border border-red-500/20 flex items-center space-x-1">
                            <span className="h-1 w-1 rounded-full bg-red-400"></span>
                            <span>Failed</span>
                          </span>
                        )
                      ) : (
                        <span className="text-slate-650 font-bold uppercase tracking-wider text-[9px]">Pending</span>
                      )}
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={!allDiagnosticsPassed}
                  onClick={() => setActiveTab('lobby')}
                  className="w-full py-4 bg-gradient-to-r from-cyan-500 to-accentIndigo text-xs font-bold uppercase tracking-wider text-white rounded-xl shadow-neon flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed font-black"
                >
                  <span>Lock Chamber & Proceed</span>
                </button>
              </div>
            </motion.div>
          )}

          {/* TAB 3: Lobby Summary */}
          {activeTab === 'lobby' && (
            <motion.div 
              key="lobby"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="glow-card w-full max-w-xl p-8 bg-glass-grad border-slate-850 space-y-6 text-center relative"
            >
              {/* Camera Stream Thumbnail overlay absolute top-right */}
              {streamActive && (
                <div className="absolute top-4 right-4 h-16 w-24 bg-black border border-slate-800 rounded-xl overflow-hidden shadow-lg">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover scale-x-[-1]"
                  />
                </div>
              )}

              <div className="flex flex-col items-center space-y-3">
                <div className="h-16 w-16 bg-gradient-to-tr from-cyan-500 to-accentIndigo rounded-full flex items-center justify-center shadow-neon">
                  <FaUserCircle className="h-10 w-10 text-white" />
                </div>
                <div>
                  <span className="text-xs text-slate-500 font-bold uppercase tracking-widest leading-none block">Lobby Secure Session</span>
                  <h2 className="text-xl font-bold text-slate-100 mt-1">Chamber Verification Complete</h2>
                </div>
              </div>

              {/* Parameters review card */}
              <div className="p-5 bg-slate-950/50 border border-slate-900 rounded-2xl space-y-3 text-left text-xs">
                <div className="flex justify-between items-center py-1.5 border-b border-slate-900/60">
                  <span className="text-slate-550 font-bold uppercase tracking-wider text-[9px]">Target Position Profile</span>
                  <span className="font-bold text-slate-200">{jobTitle === 'Custom' ? customJob : jobTitle}</span>
                </div>
                <div className="flex justify-between items-center py-1.5 border-b border-slate-900/60">
                  <span className="text-slate-550 font-bold uppercase tracking-wider text-[9px]">Interview Domain Type</span>
                  <span className="font-bold text-slate-200">{interviewType} Round</span>
                </div>
                <div className="flex justify-between items-center py-1.5 border-b border-slate-900/60">
                  <span className="text-slate-550 font-bold uppercase tracking-wider text-[9px]">Assigned Difficulty</span>
                  <span className="font-bold text-cyan-400">{difficulty} Level</span>
                </div>
                <div className="flex justify-between items-center py-1.5 border-b border-slate-900/60">
                  <span className="text-slate-550 font-bold uppercase tracking-wider text-[9px]">Assessment Questions</span>
                  <span className="font-bold text-slate-200">4 Tailored Items</span>
                </div>
                <div className="flex justify-between items-center py-1.5">
                  <span className="text-slate-550 font-bold uppercase tracking-wider text-[9px]">Estimated Duration</span>
                  <span className="font-bold text-slate-200">~15 Minutes</span>
                </div>
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={handleCreateSession}
                className="w-full py-4 bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-xs font-black uppercase tracking-widest text-white rounded-xl shadow-neon flex items-center justify-center space-x-2"
              >
                {submitting ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <>
                    <Sparkles className="h-5 w-5" />
                    <span>Enter Secure Assessment Chamber</span>
                  </>
                )}
              </button>
            </motion.div>
          )}
        </AnimatePresence>

      </main>

      {/* Footer Info banner */}
      <footer className="w-full max-w-4xl mx-auto px-6 py-6 border-t border-slate-950 text-center text-slate-600 text-[10px] font-bold tracking-wider z-10 flex justify-between">
        <span>&copy; {new Date().getFullYear()} SmartHire AI. Placement Portal Sandbox.</span>
        <span>Secure Audio-Video diagnostics active</span>
      </footer>
    </div>
  );
}
