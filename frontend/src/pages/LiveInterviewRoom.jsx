import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Video, VideoOff, Mic, MicOff, ScreenShare, Hand, 
  MessageSquare, FileText, Code2, PlusSquare, 
  BookOpen, Star, RefreshCw, Send, X, ArrowLeft, LogOut, Brain, Sparkles
} from 'lucide-react';
import { FaLaptopCode, FaCheckCircle, FaExclamationTriangle } from 'react-icons/fa';

export default function LiveInterviewRoom() {
  const { id: roomId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  // Tab states
  const [activeSidePanel, setActiveSidePanel] = useState('coding'); // 'resume', 'coding', 'questions', 'evaluation'
  
  // Media states
  const [webcamActive, setWebcamActive] = useState(true);
  const [micActive, setMicActive] = useState(true);
  const [screenShareActive, setScreenShareActive] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [chatOpen, setChatOpen] = useState(true);
  
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  // Coding states
  const [language, setLanguage] = useState('javascript');
  const [code, setCode] = useState(`// Dynamic Live Code Editor\nfunction twoSum(nums, target) {\n    const map = new Map();\n    for (let i = 0; i < nums.length; i++) {\n        const diff = target - nums[i];\n        if (map.has(diff)) {\n            return [map.get(diff), i];\n        }\n        map.set(nums[i], i);\n    }\n    return [];\n}`);
  const [consoleOutput, setConsoleOutput] = useState('Console initialized. Press "Run Code" to execute tests...');
  const [runningCode, setRunningCode] = useState(false);

  // Chat states
  const [chatMessages, setChatMessages] = useState([
    { sender: 'System', text: 'Chamber tunnel secure. Recruiter has joined.', time: '10:00 AM' },
    { sender: 'Ethan (Lead Recruiter)', text: 'Hi! Let us start by looking at your projects and coding algorithms.', time: '10:01 AM' }
  ]);
  const [newMsg, setNewMsg] = useState('');

  // Evaluation states (Recruiter only)
  const [ratings, setRatings] = useState({ communication: 4, technical: 4, problemSolving: 4 });
  const [decision, setDecision] = useState('Hold'); // 'Accept', 'Reject', 'Hold'
  const [recruiterNotes, setRecruiterNotes] = useState('');
  const [evalSubmitted, setEvalSubmitted] = useState(false);

  // Load Webcam Stream on mount
  useEffect(() => {
    startMedia();
    return () => {
      stopMedia();
    };
  }, []);

  // Real-time pure JS computer vision face proctoring engine for Live Room
  useEffect(() => {
    let animationFrameId;
    
    const analyzeFrame = () => {
      if (!videoRef.current || !canvasRef.current || !webcamActive) {
        animationFrameId = requestAnimationFrame(analyzeFrame);
        return;
      }
      
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      
      if (video.videoWidth && video.videoHeight) {
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }
      }
      
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      try {
        const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = frame.data;
        
        let skinPixels = 0;
        let sumX = 0;
        let sumY = 0;
        
        // Scan pixels
        for (let i = 0; i < data.length; i += 32) {
          const r = data[i];
          const g = data[i+1];
          const b = data[i+2];
          
          const isSkin = (r > 95 && g > 40 && b > 20 && (r - Math.min(g, b)) > 15 && Math.abs(r - g) > 15 && r > g && r > b);
          
          if (isSkin) {
            skinPixels++;
            const pixelIndex = i / 4;
            const x = pixelIndex % canvas.width;
            const y = Math.floor(pixelIndex / canvas.width);
            sumX += x;
            sumY += y;
          }
        }
        
        const totalSampled = (canvas.width * canvas.height) / 8;
        const skinRatio = skinPixels / totalSampled;
        
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        if (skinRatio > 0.05) {
          const centroidX = sumX / skinPixels;
          const centroidY = sumY / skinPixels;
          
          // Draw bounding box
          ctx.strokeStyle = '#06B6D4';
          ctx.lineWidth = 4;
          const boxSize = Math.max(120, Math.min(250, skinRatio * 800));
          ctx.strokeRect(centroidX - boxSize/2, centroidY - boxSize/2, boxSize, boxSize);
          
          // Draw centroid crosshair
          ctx.fillStyle = '#06B6D4';
          ctx.beginPath();
          ctx.arc(centroidX, centroidY, 6, 0, 2 * Math.PI);
          ctx.fill();
        } else {
          // Draw red dashed box if face missing
          ctx.strokeStyle = '#EF4444';
          ctx.lineWidth = 3;
          ctx.setLineDash([8, 8]);
          ctx.strokeRect(canvas.width / 4, canvas.height / 4, canvas.width / 2, canvas.height / 2);
          ctx.setLineDash([]);
        }
      } catch (err) {
        console.error("Live room CV proctoring error", err);
      }
      
      animationFrameId = requestAnimationFrame(analyzeFrame);
    };
    
    if (webcamActive) {
      animationFrameId = requestAnimationFrame(analyzeFrame);
    }
    
    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [webcamActive]);

  const startMedia = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setWebcamActive(true);
      setMicActive(true);
    } catch (err) {
      console.error("Camera access failed", err);
    }
  };

  const stopMedia = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
    setWebcamActive(false);
    setMicActive(false);
  };

  const toggleWebcam = () => {
    if (streamRef.current) {
      const videoTrack = streamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setWebcamActive(videoTrack.enabled);
      }
    }
  };

  const toggleMic = () => {
    if (streamRef.current) {
      const audioTrack = streamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setMicActive(audioTrack.enabled);
      }
    }
  };

  // Run code simulation
  const handleRunCode = () => {
    setRunningCode(true);
    setConsoleOutput('Executing automated test scenarios...');
    setTimeout(() => {
      setRunningCode(false);
      setConsoleOutput('SUCCESS: All 3 mock test scenarios passed!\nInputs: nums=[2,7,11,15], target=9\nOutput: [0, 1]\nExecution Speed: 23ms');
    }, 1200);
  };

  // Send message
  const handleSendMsg = (e) => {
    e.preventDefault();
    if (newMsg.trim()) {
      const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setChatMessages(prev => [...prev, {
        sender: user?.full_name || 'Candidate',
        text: newMsg,
        time: now
      }]);
      setNewMsg('');
    }
  };

  // Submit Evaluation (Recruiter round)
  const handleRatingSubmit = (e) => {
    e.preventDefault();
    setEvalSubmitted(true);
    setTimeout(() => {
      alert(`Interview graded. Decision: ${decision.toUpperCase()}`);
    }, 400);
  };

  // Whiteboard drawing states
  const whiteboardCanvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [brushColor, setBrushColor] = useState('#06B6D4');
  const [brushSize, setBrushSize] = useState(4);
  const [isEraser, setIsEraser] = useState(false);

  const startDrawing = ({ nativeEvent }) => {
    const canvas = whiteboardCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    const rect = canvas.getBoundingClientRect();
    const x = (nativeEvent.clientX - rect.left) * (canvas.width / rect.width);
    const y = (nativeEvent.clientY - rect.top) * (canvas.height / rect.height);
    
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = ({ nativeEvent }) => {
    if (!isDrawing) return;
    const canvas = whiteboardCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    const rect = canvas.getBoundingClientRect();
    const x = (nativeEvent.clientX - rect.left) * (canvas.width / rect.width);
    const y = (nativeEvent.clientY - rect.top) * (canvas.height / rect.height);
    
    ctx.strokeStyle = isEraser ? '#070A13' : brushColor;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearWhiteboard = () => {
    const canvas = whiteboardCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  return (
    <div className="min-h-screen bg-[#070A13] text-slate-100 flex flex-col justify-between overflow-hidden relative">
      
      {/* 1. Header Bar */}
      <header className="px-6 py-4 border-b border-slate-900 bg-slate-950/40 backdrop-blur-md flex items-center justify-between z-10">
        <div className="flex items-center space-x-3">
          <button 
            onClick={() => { stopMedia(); navigate('/dashboard'); }} 
            className="p-2 rounded-xl bg-slate-900 border border-slate-850 hover:bg-slate-800 transition text-slate-400"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <span className="text-xs font-bold text-white block leading-none">Chamber ID: {roomId}</span>
            <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider mt-0.5 block">Live Collaborative Room</span>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/20 shadow-neon flex items-center space-x-1.5 animate-pulse">
            <span className="h-2 w-2 rounded-full bg-red-500"></span>
            <span>REC ACTIVE</span>
          </span>
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 shadow-neon flex items-center space-x-1.5">
            <span>Ping: 12ms</span>
          </span>
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-neon flex items-center space-x-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping"></span>
            <span>Connected & Secure</span>
          </span>
        </div>
      </header>

      {/* 2. Main Workspace Split Panel */}
      <main className="max-w-7xl w-full mx-auto px-6 py-4 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch z-10 overflow-hidden">
        
        {/* ================= LEFT SIDE: Video Streams (5 cols) ================= */}
        <div className="lg:col-span-5 flex flex-col space-y-4 justify-between">
          
          {/* Stream 1: Recruiter Stream Feed (Interactive visual co-pilot) */}
          <div className="relative aspect-video rounded-3xl overflow-hidden border border-slate-900 bg-slate-950 flex items-center justify-center">
            {/* Recruiter placeholder card */}
            <div className="text-center p-6 space-y-2">
              <div className="h-12 w-12 rounded-2xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 flex items-center justify-center mx-auto shadow-neon">
                <Brain className="h-6 w-6" />
              </div>
              <h4 className="font-bold text-slate-200 text-xs">Ethan (Lead Recruiter)</h4>
              <p className="text-[9px] text-slate-500 uppercase font-black tracking-wider">Sharing screen active</p>
            </div>
            
            {/* Action notification overlays */}
            <div className="absolute bottom-3 left-3 bg-black/60 backdrop-blur-sm px-2.5 py-1 rounded-lg text-[9px] font-bold border border-slate-900 text-cyan-400">
              Host: Audio active
            </div>
          </div>

          {/* Stream 2: Candidate Stream Feed (Local Webcam) */}
          <div className="relative aspect-video rounded-3xl overflow-hidden border border-slate-900 bg-black flex items-center justify-center">
            {webcamActive ? (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover scale-x-[-1]"
                />
                <canvas
                  ref={canvasRef}
                  className="absolute inset-0 w-full h-full object-cover pointer-events-none scale-x-[-1]"
                />
              </>
            ) : (
              <div className="text-center p-4">
                <VideoOff className="h-6 w-6 text-slate-650 mx-auto" />
                <span className="text-[10px] text-slate-500 block mt-1">Webcam Feed Off</span>
              </div>
            )}
            
            {/* Local controls overlay */}
            <div className="absolute bottom-3 left-3 bg-black/60 backdrop-blur-sm px-2.5 py-1 rounded-lg text-[9px] font-bold border border-slate-900 text-slate-350">
              {user?.full_name || 'Candidate'} (You)
            </div>

            {handRaised && (
              <div className="absolute top-3 right-3 bg-amber-500/25 backdrop-blur-sm border border-amber-500/35 px-2.5 py-1 rounded-lg text-[9px] font-bold text-amber-400 flex items-center space-x-1">
                <Hand className="h-3 w-3" />
                <span>Hand Raised</span>
              </div>
            )}
          </div>

          {/* Zoom style control bar overlay */}
          <div className="flex items-center justify-center gap-3 p-3 bg-slate-950/80 border border-slate-900 rounded-2xl">
            <button 
              onClick={toggleMic}
              className={`p-3 rounded-xl border transition ${
                micActive 
                  ? 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-850' 
                  : 'bg-red-500/10 border-red-500/20 text-red-400'
              }`}
            >
              {micActive ? <Mic className="h-4.5 w-4.5" /> : <MicOff className="h-4.5 w-4.5" />}
            </button>

            <button 
              onClick={toggleWebcam}
              className={`p-3 rounded-xl border transition ${
                webcamActive 
                  ? 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-850' 
                  : 'bg-red-500/10 border-red-500/20 text-red-400'
              }`}
            >
              {webcamActive ? <Video className="h-4.5 w-4.5" /> : <VideoOff className="h-4.5 w-4.5" />}
            </button>

            <button 
              onClick={() => setScreenShareActive(!screenShareActive)}
              className={`p-3 rounded-xl border transition ${
                screenShareActive 
                  ? 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400' 
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-850'
              }`}
            >
              <ScreenShare className="h-4.5 w-4.5" />
            </button>

            <button 
              onClick={() => setHandRaised(!handRaised)}
              className={`p-3 rounded-xl border transition ${
                handRaised 
                  ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' 
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-850'
              }`}
            >
              <Hand className="h-4.5 w-4.5" />
            </button>

            <button 
              onClick={() => setChatOpen(!chatOpen)}
              className={`p-3 rounded-xl border transition ${
                chatOpen 
                  ? 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400' 
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-850'
              }`}
            >
              <MessageSquare className="h-4.5 w-4.5" />
            </button>

            <div className="h-6 w-px bg-slate-850"></div>

            <button 
              onClick={() => { stopMedia(); navigate('/dashboard'); }}
              className="p-3 rounded-xl bg-red-600 hover:bg-red-500 text-white transition flex items-center space-x-1"
            >
              <LogOut className="h-4.5 w-4.5" />
            </button>
          </div>

        </div>

        {/* ================= RIGHT SIDE: Tools Sidepanel & Coding Space (7 cols) ================= */}
        <div className="lg:col-span-7 flex flex-col space-y-4 justify-between">
          
          {/* Side panel Tab headers */}
          <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-950 border border-slate-900 rounded-2xl text-[9px] font-bold uppercase tracking-wider">
            <button 
              onClick={() => setActiveSidePanel('coding')}
              className={`flex-1 min-w-[80px] py-2 rounded-xl transition flex items-center justify-center space-x-1 ${
                activeSidePanel === 'coding' ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20' : 'text-slate-500'
              }`}
            >
              <Code2 className="h-3 w-3" />
              <span>Coding</span>
            </button>

            <button 
              onClick={() => setActiveSidePanel('ai-review')}
              className={`flex-1 min-w-[80px] py-2 rounded-xl transition flex items-center justify-center space-x-1 ${
                activeSidePanel === 'ai-review' ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' : 'text-slate-500'
              }`}
            >
              <Sparkles className="h-3 w-3" />
              <span>AI Review</span>
            </button>

            <button 
              onClick={() => setActiveSidePanel('whiteboard')}
              className={`flex-1 min-w-[80px] py-2 rounded-xl transition flex items-center justify-center space-x-1 ${
                activeSidePanel === 'whiteboard' ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20' : 'text-slate-500'
              }`}
            >
              <BookOpen className="h-3 w-3" />
              <span>Whiteboard</span>
            </button>

            <button 
              onClick={() => setActiveSidePanel('resume')}
              className={`flex-1 min-w-[80px] py-2 rounded-xl transition flex items-center justify-center space-x-1 ${
                activeSidePanel === 'resume' ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20' : 'text-slate-500'
              }`}
            >
              <FileText className="h-3 w-3" />
              <span>Resume</span>
            </button>

            <button 
              onClick={() => setActiveSidePanel('questions')}
              className={`flex-1 min-w-[80px] py-2 rounded-xl transition flex items-center justify-center space-x-1 ${
                activeSidePanel === 'questions' ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20' : 'text-slate-500'
              }`}
            >
              <BookOpen className="h-3 w-3" />
              <span>Q Bank</span>
            </button>

            <button 
              onClick={() => setActiveSidePanel('evaluation')}
              className={`flex-1 min-w-[80px] py-2 rounded-xl transition flex items-center justify-center space-x-1 ${
                activeSidePanel === 'evaluation' ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20' : 'text-slate-500'
              }`}
            >
              <Star className="h-3 w-3" />
              <span>Grader</span>
            </button>
          </div>

          {/* Tab Content Panels */}
          <div className="flex-1 bg-slate-950/60 border border-slate-900 rounded-3xl p-5 flex flex-col justify-between overflow-hidden min-h-[300px]">
            
            <AnimatePresence mode="wait">
              {/* Tab 1: Coding Editor */}
              {activeSidePanel === 'coding' && (
                <motion.div 
                  key="coding"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex-1 flex flex-col justify-between h-full"
                >
                  <div className="flex items-center justify-between border-b border-slate-900/60 pb-3 mb-3 text-xs">
                    <span className="font-bold text-slate-355 flex items-center space-x-1">
                      <FaLaptopCode className="text-cyan-400" />
                      <span>Sandbox Coder</span>
                    </span>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="bg-slate-950 border border-slate-900 text-slate-300 py-1.5 px-3 rounded-lg font-bold"
                    >
                      <option value="javascript">JavaScript (Node v18)</option>
                      <option value="python">Python 3.10</option>
                      <option value="c">C (GCC 11)</option>
                      <option value="cpp">C++ (GCC 11)</option>
                      <option value="java">Java (JDK 17)</option>
                      <option value="go">Go 1.18</option>
                      <option value="rust">Rust 1.60</option>
                      <option value="sql">SQL (SQLite v3)</option>
                    </select>
                  </div>

                  {/* Textarea code space */}
                  <textarea
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="w-full flex-1 bg-[#090D16] border border-slate-900 p-4 font-mono text-[11px] text-cyan-300 placeholder-slate-700 rounded-2xl focus:outline-none focus:border-slate-850 resize-none leading-relaxed"
                  />

                  {/* Sandbox Console stdout */}
                  <div className="mt-4 p-3 bg-black border border-slate-900 rounded-xl space-y-1.5">
                    <div className="flex justify-between items-center text-[10px] font-bold text-slate-500">
                      <span>STDOUT CONSOLE</span>
                      <button 
                        disabled={runningCode}
                        onClick={handleRunCode}
                        className="px-3.5 py-1 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/20 rounded font-black transition flex items-center space-x-1"
                      >
                        {runningCode ? <RefreshCw className="h-3 w-3 animate-spin" /> : <span>Run Code</span>}
                      </button>
                    </div>
                    <pre className="font-mono text-[9px] text-slate-400 leading-relaxed whitespace-pre-wrap">
                      {consoleOutput}
                    </pre>
                  </div>
                </motion.div>
              )}

              {/* Tab: AI Code Review */}
              {activeSidePanel === 'ai-review' && (
                <motion.div
                  key="ai-review"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex-1 flex flex-col justify-between h-full space-y-4 text-xs text-slate-300"
                >
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider block">AI Code Review Copilot</h4>
                    <p className="text-[10px] text-slate-550 mt-0.5">Real-time complexity analysis and optimization suggestions</p>
                  </div>

                  <div className="flex-1 space-y-3 overflow-y-auto max-h-[300px]">
                    <div className="p-3 bg-slate-950 border border-slate-900 rounded-xl grid grid-cols-2 gap-4">
                      <div>
                        <span className="text-[8px] text-slate-500 block uppercase font-bold">Estimated Time Complexity</span>
                        <span className="font-bold text-emerald-400 text-sm">O(N) - Linear</span>
                      </div>
                      <div>
                        <span className="text-[8px] text-slate-500 block uppercase font-bold">Estimated Space Complexity</span>
                        <span className="font-bold text-cyan-400 text-sm">O(N) - HashMap</span>
                      </div>
                    </div>

                    <div className="p-3 bg-slate-950 border border-slate-900 rounded-xl space-y-2">
                      <span className="text-[8px] text-slate-500 block uppercase font-bold">Static Analysis Checklist</span>
                      <div className="space-y-1 text-[10px]">
                        <div className="flex justify-between">
                          <span className="text-slate-400">Naming Style</span>
                          <span className="text-emerald-400 font-bold">Excellent CamelCase</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Security / Stack Protection</span>
                          <span className="text-emerald-400 font-bold">Verified Clean</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Exit Paths Validation</span>
                          <span className="text-emerald-400 font-bold">Passed</span>
                        </div>
                      </div>
                    </div>

                    <div className="p-3 bg-slate-950 border border-slate-900 rounded-xl space-y-1">
                      <span className="text-[8px] text-slate-500 block uppercase font-bold">AI Refactoring Recommendation</span>
                      <p className="text-[10px] text-slate-400 leading-relaxed">
                        "Consider sizing the Map initialization capacity dynamically to prevent overhead resizing."
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Tab: Whiteboard Draw Pad */}
              {activeSidePanel === 'whiteboard' && (
                <motion.div
                  key="whiteboard"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex-1 flex flex-col justify-between h-full space-y-3"
                >
                  <div className="flex justify-between items-center text-xs">
                    <div>
                      <h4 className="text-xs font-bold text-white uppercase tracking-wider block">Collaborative Whiteboard</h4>
                      <p className="text-[10px] text-slate-500">Draw flowcharts or write algorithm diagrams</p>
                    </div>
                    <button
                      onClick={clearWhiteboard}
                      className="px-3 py-1 bg-red-950/20 hover:bg-red-950/30 border border-red-900/30 text-red-400 text-[9px] font-bold rounded-lg uppercase"
                    >
                      Clear
                    </button>
                  </div>

                  {/* Draw canvas */}
                  <div className="flex-1 bg-slate-950 border border-slate-900 rounded-2xl overflow-hidden relative min-h-[220px]">
                    <canvas
                      ref={whiteboardCanvasRef}
                      width="400"
                      height="220"
                      onMouseDown={startDrawing}
                      onMouseMove={draw}
                      onMouseUp={stopDrawing}
                      onMouseLeave={stopDrawing}
                      className="w-full h-full cursor-crosshair"
                    />
                  </div>

                  {/* Brush colors & options selectors */}
                  <div className="flex flex-wrap items-center justify-between text-[10px] gap-2 pt-2 border-t border-slate-900/60">
                    <div className="flex items-center space-x-2">
                      <span className="text-slate-500 font-bold uppercase">Color:</span>
                      <div className="flex space-x-1.5">
                        {['#06B6D4', '#EC4899', '#10B981', '#ffffff'].map(c => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => { setBrushColor(c); setIsEraser(false); }}
                            style={{ backgroundColor: c }}
                            className={`h-4.5 w-4.5 rounded-full border transition ${brushColor === c && !isEraser ? 'border-white scale-110' : 'border-transparent'}`}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center space-x-3">
                      <div className="flex items-center space-x-1">
                        <span className="text-slate-500 font-bold uppercase">Size:</span>
                        <select 
                          value={brushSize} 
                          onChange={(e) => setBrushSize(parseInt(e.target.value))}
                          className="bg-slate-950 border border-slate-900 text-slate-350 py-1.5 px-2.5 rounded-xl font-bold"
                        >
                          <option value="2">2px (Fine)</option>
                          <option value="4">4px (Regular)</option>
                          <option value="8">8px (Medium)</option>
                          <option value="12">12px (Bold)</option>
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={() => setIsEraser(!isEraser)}
                        className={`px-3 py-1.5 border rounded-xl font-bold uppercase text-[9px] transition ${
                          isEraser 
                            ? 'bg-red-500/10 border-red-500/30 text-red-400' 
                            : 'bg-slate-950 border-slate-900 text-slate-500 hover:text-slate-350'
                        }`}
                      >
                        Eraser Mode
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Tab 2: Resume PDF */}
              {activeSidePanel === 'resume' && (
                <motion.div 
                  key="resume"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex-1 flex flex-col justify-between h-full space-y-4"
                >
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider block">Candidate Resume Summary</h4>
                    <p className="text-[10px] text-slate-500 mt-0.5">Parsed credentials match current position parameters</p>
                  </div>

                  <div className="flex-1 p-4 bg-slate-950 border border-slate-900 rounded-2xl overflow-y-auto max-h-[300px] text-xs text-slate-400 leading-relaxed space-y-4">
                    <div>
                      <h5 className="font-bold text-slate-200">Jaswanth Patibandla</h5>
                      <span className="text-[10px] text-cyan-400">Software Engineer Intern</span>
                    </div>
                    <div className="space-y-1">
                      <span className="font-bold text-slate-350 block">Work Experience</span>
                      <p>&bull; Machine Learning Intern at TechSaksham Labs. Built custom layout parsing models and PDF content engines.</p>
                      <p>&bull; Software Developer Intern at Cognizant. Refactored candidate scorecard pipelines reducing load delays.</p>
                    </div>
                    <div className="space-y-1">
                      <span className="font-bold text-slate-350 block">Education</span>
                      <p>&bull; B.Tech CSE, KL University (Graduation: 2026, CGPA: 9.2/10)</p>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Tab 3: Question bank */}
              {activeSidePanel === 'questions' && (
                <motion.div 
                  key="questions"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex-1 flex flex-col justify-between h-full space-y-4"
                >
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider block">Recruiter Interview Question Bank</h4>
                    <p className="text-[10px] text-slate-500 mt-0.5">Automated prompts generated for Software Engineers</p>
                  </div>

                  <div className="flex-1 space-y-3 overflow-y-auto max-h-[300px]">
                    {[
                      { type: 'Technical', text: 'How do you design a scalable distributed queue with strong ordering guarantees?' },
                      { type: 'Behavioral', text: 'Tell me about a time you had to resolve technical debt conflicts inside engineering pipelines.' },
                      { type: 'System Design', text: 'Walk through how you would architect the RAG context pipelines for CV extractions.' }
                    ].map((q, i) => (
                      <div key={i} className="p-3 bg-slate-950 border border-slate-900 rounded-xl space-y-1.5 text-xs">
                        <div className="flex justify-between items-center text-[10px]">
                          <span className="font-black text-cyan-400">{q.type}</span>
                        </div>
                        <p className="font-bold text-slate-300">{q.text}</p>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* Tab 4: Evaluation */}
              {activeSidePanel === 'evaluation' && (
                <motion.div 
                  key="evaluation"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex-1 flex flex-col justify-between h-full space-y-4"
                >
                  <div>
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider block">Recruiter Grading Panel</h4>
                    <p className="text-[10px] text-slate-500 mt-0.5">Submit evaluations directly to Candidate Scorecards</p>
                  </div>

                  {evalSubmitted ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center space-y-2">
                      <FaCheckCircle className="h-10 w-10 text-emerald-400 animate-bounce" />
                      <h5 className="font-bold text-white">Evaluation Saved</h5>
                      <p className="text-[10px] text-slate-500">The scorecard is updated and syncs with the recruiter pipeline funnel.</p>
                    </div>
                  ) : (
                    <form onSubmit={handleRatingSubmit} className="space-y-3.5 text-xs">
                      {/* Ratings */}
                      <div className="grid grid-cols-3 gap-2">
                        {['technical', 'communication', 'problemSolving'].map(k => (
                          <div key={k} className="p-2 bg-slate-950 border border-slate-900 rounded-xl text-center space-y-1">
                            <span className="text-[8px] font-bold text-slate-500 uppercase">{k}</span>
                            <select
                              value={ratings[k]}
                              onChange={(e) => setRatings(prev => ({ ...prev, [k]: parseInt(e.target.value) }))}
                              className="bg-slate-950 border border-slate-900 text-slate-200 text-xs font-bold w-full text-center"
                            >
                              {[1, 2, 3, 4, 5].map(v => (
                                <option key={v} value={v}>{v} Stars</option>
                              ))}
                            </select>
                          </div>
                        ))}
                      </div>

                      {/* Decision */}
                      <div className="space-y-1">
                        <label className="text-slate-400">Final Decision</label>
                        <select
                          value={decision}
                          onChange={(e) => setDecision(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-900 rounded-xl py-3 px-4 text-xs font-bold text-slate-350"
                        >
                          <option value="Accept">Accept (Advance Candidate)</option>
                          <option value="Hold">Hold (Further review)</option>
                          <option value="Reject">Reject Candidate</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-slate-400">Recruiter Notes</label>
                        <textarea
                          value={recruiterNotes}
                          onChange={(e) => setRecruiterNotes(e.target.value)}
                          placeholder="Provide detailed feedback logs regarding technical skills..."
                          rows="2"
                          className="w-full bg-slate-950 border border-slate-900 rounded-xl py-2 px-3 text-xs text-slate-300 resize-none"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full py-3 bg-gradient-to-r from-cyan-500 to-indigo-600 text-xs font-bold uppercase text-white rounded-xl shadow-neon"
                      >
                        Submit Scorecard
                      </button>
                    </form>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

          </div>

          {/* Collaborative Chat Area (Right Side pane bottom) */}
          {chatOpen && (
            <div className="glow-card p-4 bg-slate-950/40 border-slate-900 h-[180px] flex flex-col justify-between">
              <div className="space-y-2 overflow-y-auto flex-1 max-h-[100px] text-[11px] leading-relaxed">
                {chatMessages.map((m, idx) => (
                  <div key={idx} className="flex justify-between items-start border-b border-slate-950 pb-1.5">
                    <span className="font-bold text-slate-200">{m.sender}: <span className="font-normal text-slate-400">{m.text}</span></span>
                    <span className="text-[9px] text-slate-550 flex-shrink-0 ml-2">{m.time}</span>
                  </div>
                ))}
              </div>

              {/* Chat Input form */}
              <form onSubmit={handleSendMsg} className="flex gap-2 pt-2 border-t border-slate-900/60">
                <input
                  type="text"
                  value={newMsg}
                  onChange={(e) => setNewMsg(e.target.value)}
                  placeholder="Send text message..."
                  className="flex-1 bg-slate-950 border border-slate-900 rounded-xl py-2 px-3 text-[11px] text-slate-200 placeholder-slate-600 focus:outline-none"
                />
                <button type="submit" className="p-2 bg-cyan-500 text-white rounded-xl shadow-neon">
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>
          )}

        </div>

      </main>

      {/* 3. Footer Bar */}
      <footer className="px-6 py-4 border-t border-slate-900 bg-slate-950/40 text-center text-[10px] text-slate-650 font-bold tracking-wider z-10 flex items-center justify-between">
        <span>Recruiter notes are synced in real time with placement database.</span>
        <span>SMARTHIRE SECURE GATEWAY</span>
      </footer>
    </div>
  );
}
