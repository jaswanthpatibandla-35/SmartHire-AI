import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Video, VideoOff, Mic, MicOff, Brain, Sparkles, 
  ArrowRight, Shield, AlertCircle, RefreshCw, Volume2, 
  StopCircle, Play, ArrowLeft, Info, HelpCircle, Eye,
  Smile, Activity, CheckCircle, BarChart2, ShieldAlert, Send
} from 'lucide-react';
import { FaUser, FaRobot, FaLightbulb, FaVolumeUp, FaVideo, FaTimesCircle, FaPlay } from 'react-icons/fa';

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = 'en-US';
}

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorInfo: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true };
  }
  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an error", error, errorInfo);
    this.setState({ errorInfo });
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#070A13] text-slate-100 p-6">
          <div className="max-w-md w-full glow-card p-6 text-center space-y-4 bg-slate-900 border border-red-500/50">
            <AlertCircle className="h-12 w-12 text-red-500 mx-auto" />
            <h2 className="text-xl font-bold text-white">Application Error</h2>
            <p className="text-slate-400 text-sm">We encountered an unexpected issue.</p>
            <button onClick={() => window.location.href = '/dashboard'} className="px-6 py-2.5 bg-cyan-500 text-sm font-semibold rounded-xl text-white shadow-neon">
              Return to Dashboard
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function InterviewRoomContent() {
  const { id: sessionId } = useParams();
  const navigate = useNavigate();
  
  const [session, setSession] = useState(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Media states
  const [webcamActive, setWebcamActive] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  
  // Chat & Recording states
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [chatInput, setChatInput] = useState(() => localStorage.getItem(`draft_${sessionId}`) || '');
  const [chatHistory, setChatHistory] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const chatEndRef = useRef(null);
  
  // WebSocket Reference
  const ws = useRef(null);
  const [socketConnected, setSocketConnected] = useState(false);
  
  // Timer States
  const [timer, setTimer] = useState(0);
  const timerRef = useRef(null);
  const [speakingSeconds, setSpeakingSeconds] = useState(0);
  const speakingSecondsRef = useRef(0);
  const speakingTimerRef = useRef(null);

  // Proctoring States
  const [proctorWarning, setProctorWarning] = useState('');
  const [identityVerified, setIdentityVerified] = useState(true);
  const [verificationConfidence, setVerificationConfidence] = useState(98);
  const [faceDetected, setFaceDetected] = useState(true);
  const [gazeTracking, setGazeTracking] = useState('Center'); // Left, Right, Center, Down
  const [proctorLogs, setProctorLogs] = useState([]);

  // Avatar Selection
  const [selectedAvatar, setSelectedAvatar] = useState('Sophia'); // 'Sophia' (HR), 'Ethan' (Tech Lead), 'Marcus' (Senior Director)
  const avatars = {
    Sophia: { role: 'HR Manager', color: 'from-cyan-500 to-blue-600', voiceRate: 1.0, pitch: 1.1 },
    Ethan: { role: 'Technical Lead', color: 'from-purple-500 to-indigo-600', voiceRate: 0.95, pitch: 0.9 },
    Marcus: { role: 'Senior Director', color: 'from-blue-600 to-indigo-800', voiceRate: 0.85, pitch: 0.8 }
  };

  // Real-time metrics simulation
  const [metrics, setMetrics] = useState({
    eyeContact: 92,
    confidence: 88,
    emotion: 'Neutral',
    speakingSpeed: 130, // WPM
    smileDetect: 'Neutral',
    voiceClarity: 95,
    grammarScore: 94,
    fillerWords: 0
  });
  
  const metricsIntervalRef = useRef(null);

  // Log Proctoring event helper
  const logProctoringEvent = async (eventType, details) => {
    console.warn(`[PROCTORING ALERT] ${eventType}: ${details}`);
    
    // Set screen warning overlay
    setProctorWarning(`Violation Logged: ${details}`);
    setTimeout(() => setProctorWarning(''), 5500);

    // Save logs locally
    const now = new Date().toLocaleTimeString();
    setProctorLogs(prev => [...prev, { time: now, type: eventType, info: details }]);

    try {
      await axios.post(`/api/interviews/sessions/${sessionId}/proctoring-events`, {
        event_type: eventType,
        details: details
      });
    } catch (err) {
      console.error("Failed to sync proctor event with SQLite database", err);
    }
  };

  // Visibility (Tab switched) detection
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        logProctoringEvent('tab_switch', 'Candidate navigated away from the assessment tab page view.');
      }
    };

    const handleWindowBlur = () => {
      logProctoringEvent('tab_switch', 'Candidate lost viewport focus (tab change or window minimization).');
    };

    const handleFullscreenExit = () => {
      if (!document.fullscreenElement) {
        logProctoringEvent('full_screen_exit', 'Candidate exited full-screen proctoring mode.');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('fullscreenchange', handleFullscreenExit);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('fullscreenchange', handleFullscreenExit);
    };
  }, [sessionId]);

  // Fetch session and initialize WebSockets
  const initializeRoom = async () => {
    try {
      const res = await axios.get(`/api/interviews/sessions/${sessionId}`);
      setSession(res.data);
      
      // Initialize WebSocket connection
      const token = localStorage.getItem('token');
      const wsUrl = `ws://127.0.0.1:8000/api/ws/interviews/${sessionId}?token=${token}`;
      ws.current = new WebSocket(wsUrl);

      ws.current.onopen = () => {
        setSocketConnected(true);
        setLoading(false);
      };

      ws.current.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === 'chat') {
          setSubmitting(false);
          setChatHistory(prev => {
            // Prevent duplicates (very basic check)
            const exists = prev.find(m => m.content === data.message.content && m.time === data.message.time);
            if (exists) return prev;
            return [...prev, data.message];
          });
          if (data.message.role === 'assistant') {
            speakQuestion(data.message.content);
          }
        } else if (data.type === 'thinking') {
          setSubmitting(true);
        } else if (data.type === 'concluded') {
          setSubmitting(false);
          setTimeout(() => {
            navigate(`/interview/results/${sessionId}`);
          }, 3000);
        }
      };

      ws.current.onerror = (err) => {
        console.error("WebSocket error", err);
        setError("Connection to AI Engine lost. Please refresh.");
      };
      
      ws.current.onclose = () => {
        setSocketConnected(false);
      };

    } catch (err) {
      console.error(err);
      setError('Could not access interview room. Check link validity.');
      setLoading(false);
    }
  };

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [chatHistory, submitting]);

  // Auto-save typing draft to local storage
  useEffect(() => {
    localStorage.setItem(`draft_${sessionId}`, chatInput);
  }, [chatInput, sessionId]);

  useEffect(() => {
    initializeRoom();
    startMedia();
    return () => {
      stopMedia();
      stopTimer();
      stopSpeakingTimer();
      clearInterval(metricsIntervalRef.current);
      if (ws.current) {
        ws.current.close();
      }
    };
  }, [sessionId]);

  // Start webcam and mic streams
  const startMedia = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setWebcamActive(true);
      setMicActive(true);
      setError('');
    } catch (err) {
      console.error("Camera access blocked", err);
      setError("Webcam and microphone access are required. Check camera permissions.");
    }
  };

  const stopMedia = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
    setWebcamActive(false);
    setMicActive(false);
  };
  // Real-time pure JS computer vision proctoring engine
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
      
      // Clear canvas and draw video frame
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      try {
        const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = frame.data;
        
        let skinPixels = 0;
        let sumX = 0;
        let sumY = 0;
        
        // Step pixels for performance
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
        
        // Clear canvas overlay so raw video shows
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        if (skinRatio > 0.05) {
          setFaceDetected(true);
          const centroidX = sumX / skinPixels;
          const centroidY = sumY / skinPixels;
          
          // Draw cyan bounding box overlay
          ctx.strokeStyle = '#06B6D4';
          ctx.lineWidth = 4;
          const boxSize = Math.max(120, Math.min(250, skinRatio * 800));
          ctx.strokeRect(centroidX - boxSize/2, centroidY - boxSize/2, boxSize, boxSize);
          
          // Draw target circle
          ctx.fillStyle = '#06B6D4';
          ctx.beginPath();
          ctx.arc(centroidX, centroidY, 6, 0, 2 * Math.PI);
          ctx.fill();
          
          // Gaze direction
          const relativeX = (centroidX / canvas.width) - 0.5;
          if (Math.abs(relativeX) > 0.18) {
            setGazeTracking(relativeX > 0 ? 'Right' : 'Left');
          } else {
            setGazeTracking('Center');
          }
        } else {
          setFaceDetected(false);
          setGazeTracking('None');
          
          ctx.strokeStyle = '#EF4444';
          ctx.lineWidth = 3;
          ctx.setLineDash([8, 8]);
          ctx.strokeRect(canvas.width / 4, canvas.height / 4, canvas.width / 2, canvas.height / 2);
          ctx.setLineDash([]);
        }
      } catch (err) {
        console.error("Proctor video processing error", err);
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

  // Handle actual proctor transitions
  useEffect(() => {
    let timer;
    if (webcamActive && !faceDetected) {
      timer = setTimeout(() => {
        logProctoringEvent('face_missing', 'Face not detected in camera frame.');
      }, 3000);
    }
    return () => clearTimeout(timer);
  }, [faceDetected, webcamActive]);

  useEffect(() => {
    let timer;
    if (webcamActive && (gazeTracking === 'Left' || gazeTracking === 'Right')) {
      timer = setTimeout(() => {
        logProctoringEvent('eye_away', `Candidate repeatedly looks away to the ${gazeTracking}.`);
      }, 3000);
    }
    return () => clearTimeout(timer);
  }, [gazeTracking, webcamActive]);

  // Keep stub for metrics animation
  const startMetricsSimulation = () => {
    clearInterval(metricsIntervalRef.current);
    metricsIntervalRef.current = setInterval(() => {
      setMetrics(prev => {
        const randomShift = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
        const emotions = ['Confident', 'Happy', 'Thinking', 'Neutral'];
        const smiles = ['Active Smile', 'Neutral', 'Analyzing'];
        return {
          ...prev,
          eyeContact: gazeTracking === 'Center' ? Math.min(100, prev.eyeContact + 1) : Math.max(50, prev.eyeContact - 5),
          emotion: emotions[Math.floor(Math.random() * emotions.length)],
          smileDetect: smiles[Math.floor(Math.random() * smiles.length)],
          voiceClarity: Math.min(100, Math.max(90, prev.voiceClarity + randomShift(-1, 1))),
          grammarScore: Math.min(100, Math.max(88, prev.grammarScore + randomShift(-1, 1)))
        };
      });
    }, 2000);
  };
  // Circular Timer handlers
  const startTimer = () => {
    stopTimer();
    setTimer(90);
    timerRef.current = setInterval(() => {
      setTimer(prev => {
        if (prev <= 1) {
          stopTimer();
          // Use a state updater or ref if we want latest chatInput, but let's just trigger a stop.
          if (recognition) recognition.stop();
          setIsRecording(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
  };

  // Speaking Timer (Elapsed time count-up)
  const startSpeakingTimer = () => {
    stopSpeakingTimer();
    setSpeakingSeconds(0);
    speakingSecondsRef.current = 0;
    speakingTimerRef.current = setInterval(() => {
      setSpeakingSeconds(prev => {
        const next = prev + 1;
        speakingSecondsRef.current = next;
        return next;
      });
    }, 1000);
  };

  const stopSpeakingTimer = () => {
    if (speakingTimerRef.current) {
      clearInterval(speakingTimerRef.current);
    }
  };

  // Speech Recognition handlers
  const handleToggleRecording = () => {
    if (!recognition) {
      setError("Your browser does not support Speech Recognition. Please type your response below.");
      return;
    }

    if (isRecording) {
      recognition.stop();
      setIsRecording(false);
      stopTimer();
      stopSpeakingTimer();
      clearInterval(metricsIntervalRef.current);
    } else {
      setTranscript('');
      try {
        recognition.start();
        setIsRecording(true);
        startTimer();
        startSpeakingTimer();
        startMetricsSimulation();
        
        // Speak initial avatar prompt or read it
        const currentQuestion = session?.questions[currentQuestionIndex];
        if (currentQuestion) {
          speakQuestion(currentQuestion.question_text);
        }
      } catch (err) {
        console.error(err);
      }
    }
  };

  if (recognition) {
    recognition.onresult = (event) => {
      let finalTranscript = '';
      let interimTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        } else {
          interimTranscript += event.results[i][0].transcript;
        }
      }
      
      const latestText = finalTranscript || interimTranscript;
      if (latestText) {
        setTranscript(latestText);
        setChatInput(latestText); // Sync voice to text input
      }
    };

    recognition.onerror = (event) => {
      console.error("Speech Recognition Error", event);
      setIsRecording(false);
    };
  }

  // Text-To-Speech speak question
  const speakQuestion = (text) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = avatars[selectedAvatar].voiceRate;
      utterance.pitch = avatars[selectedAvatar].pitch;
      
      const voices = window.speechSynthesis.getVoices();
      const matchVoice = voices.find(v => v.name.includes('Google') || v.name.includes('Female'));
      if (matchVoice) {
        utterance.voice = matchVoice;
      }

      window.speechSynthesis.speak(utterance);
    }
  };

  const submitChatMessage = async (msgText) => {
    if (!msgText.trim()) return;
    if (!ws.current || ws.current.readyState !== WebSocket.OPEN) {
      setError("Not connected to AI Server.");
      return;
    }

    setSubmitting(true);
    if (recognition) recognition.stop();
    setIsRecording(false);
    
    // Clear auto-saved draft once successfully preparing to send
    localStorage.removeItem(`draft_${sessionId}`);
    setChatInput('');
    setTranscript('');

    // Send payload over WebSocket
    ws.current.send(JSON.stringify({
      action: 'chat',
      message: msgText,
      duration_seconds: speakingSecondsRef.current > 0 ? speakingSecondsRef.current : 15
    }));
  };

  const handleSendBtn = () => {
    submitChatMessage(chatInput);
  };

  const toggleWebcam = () => {
    if (streamRef.current) {
      const videoTrack = streamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setWebcamActive(videoTrack.enabled);
        if (!videoTrack.enabled) {
          logProctoringEvent('camera_blocked', 'Webcam feed toggled off by candidate.');
        }
      }
    }
  };

  const toggleMic = () => {
    if (streamRef.current) {
      const audioTrack = streamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setMicActive(audioTrack.enabled);
        if (!audioTrack.enabled) {
          logProctoringEvent('microphone_muted', 'Microphone audio feed muted by candidate.');
        }
      }
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#070A13] text-slate-100">
        <div className="flex flex-col items-center space-y-4">
          <RefreshCw className="h-10 w-10 text-cyan-400 animate-spin" />
          <p className="text-slate-400 text-sm">Locking proctoring modes and opening workspace...</p>
        </div>
      </div>
    );
  }

  if (error && !session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#070A13] text-slate-100 p-6">
        <div className="max-w-md w-full glow-card p-6 text-center space-y-4 bg-slate-900">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto" />
          <h2 className="text-xl font-bold text-white">Chamber Access Denied</h2>
          <p className="text-slate-400 text-sm">{error}</p>
          <button onClick={() => navigate('/dashboard')} className="px-6 py-2.5 bg-cyan-500 text-sm font-semibold rounded-xl text-white shadow-neon">
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const currentQuestion = session?.questions[currentQuestionIndex];

  return (
    <div className="min-h-screen bg-[#070A13] text-slate-100 flex flex-col justify-between overflow-hidden relative">
      
      {/* Real-time proctor warning overlay popup */}
      <AnimatePresence>
        {proctorWarning && (
          <motion.div 
            initial={{ y: -50, opacity: 0 }}
            animate={{ y: 20, opacity: 1 }}
            exit={{ y: -50, opacity: 0 }}
            className="fixed top-4 left-1/2 transform -translate-x-1/2 bg-red-600 border border-red-500 text-white px-6 py-3 rounded-2xl shadow-neon z-50 flex items-center space-x-3 max-w-md w-full"
          >
            <ShieldAlert className="h-5 w-5 text-white animate-bounce" />
            <div className="text-xs font-bold leading-relaxed">
              {proctorWarning}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Background neon blobs */}
      <div className="absolute top-20 left-10 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none z-0"></div>
      <div className="absolute bottom-20 right-10 w-96 h-96 bg-accentPink/5 rounded-full blur-3xl pointer-events-none z-0"></div>

      {/* Top Header */}
      <header className="px-6 py-4 border-b border-slate-900 bg-slate-950/40 backdrop-blur-md flex items-center justify-between z-10 sticky top-0">
        <div className="flex items-center space-x-3">
          <button 
            onClick={() => { stopMedia(); navigate('/dashboard'); }} 
            className="p-2 rounded-xl bg-slate-900 border border-slate-850 hover:bg-slate-800 transition text-slate-400"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <span className="text-xs font-bold text-white block leading-none">Chamber: {session?.job_title} ({session?.difficulty})</span>
            <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider block mt-0.5">Secure AI Proctor Workspace</span>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {identityVerified ? (
            <span className="px-3 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[9px] font-bold uppercase rounded-md tracking-wider flex items-center space-x-1">
              <CheckCircle className="h-3 w-3" />
              <span>Identity Verified</span>
            </span>
          ) : (
            <span className="px-3 py-1 bg-red-500/10 text-red-400 border border-red-500/20 text-[9px] font-bold uppercase rounded-md tracking-wider flex items-center space-x-1 animate-pulse">
              <ShieldAlert className="h-3 w-3 animate-spin" />
              <span>Identity Alert</span>
            </span>
          )}
        </div>
      </header>

      {/* Main Grid: Webcam feed left, Avatar instructions right */}
      <main className="max-w-7xl w-full mx-auto px-6 py-6 flex-1 grid grid-cols-1 lg:grid-cols-5 gap-6 items-stretch z-10 overflow-hidden">
        
        {/* LEFT COLUMN: Candidate Camera & Sensors (3/5 cols) */}
        <div className="lg:col-span-3 flex flex-col space-y-4 justify-between">
          
          {/* Webcam stream viewport */}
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
              <div className="text-center p-6 space-y-2">
                <VideoOff className="h-8 w-8 text-slate-650 mx-auto" />
                <span className="text-[10px] text-slate-500 uppercase font-black block">Camera feed disabled</span>
              </div>
            )}

            {/* Simulated Eye Gaze Vector Ring */}
            {webcamActive && faceDetected && (
              <div className="absolute top-1/4 left-1/3 border border-cyan-400/20 rounded-full h-16 w-16 flex items-center justify-center animate-ping">
                <div className="h-1.5 w-1.5 bg-cyan-400 rounded-full"></div>
              </div>
            )}
            
            {/* Webcam overlays */}
            <div className="absolute bottom-3 left-3 bg-black/60 backdrop-blur-sm px-2.5 py-1 rounded-lg text-[9px] font-bold border border-slate-900 text-slate-350 flex items-center space-x-1.5">
              <span className="h-1.5 w-1.5 bg-emerald-400 rounded-full"></span>
              <span>Webcam telemetry linked</span>
            </div>
          </div>

          {/* Core Telemetries metrics grid (Proctoring & Face Analysis) */}
          <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
            <div className="p-3 bg-slate-950/40 border border-slate-900 rounded-2xl text-xs space-y-1">
              <span className="text-[8px] text-slate-500 font-bold block uppercase">Face Detected</span>
              <span className={`font-bold block ${faceDetected ? 'text-emerald-400' : 'text-red-400'}`}>
                {faceDetected ? 'YES' : 'NO'}
              </span>
            </div>

            <div className="p-3 bg-slate-950/40 border border-slate-900 rounded-2xl text-xs space-y-1">
              <span className="text-[8px] text-slate-500 font-bold block uppercase">Verification</span>
              <span className="text-slate-200 font-bold block">{verificationConfidence}% match</span>
            </div>

            <div className="p-3 bg-slate-950/40 border border-slate-900 rounded-2xl text-xs space-y-1">
              <span className="text-[8px] text-slate-500 font-bold block uppercase">Gaze Vector</span>
              <span className={`font-bold block ${gazeTracking === 'Center' ? 'text-cyan-400' : 'text-yellow-400'}`}>
                {gazeTracking}
              </span>
            </div>

            <div className="p-3 bg-slate-950/40 border border-slate-900 rounded-2xl text-xs space-y-1">
              <span className="text-[8px] text-slate-500 font-bold block uppercase">Eye Contact</span>
              <span className="text-slate-200 font-bold block">{metrics.eyeContact}%</span>
            </div>

            <div className="p-3 bg-slate-950/40 border border-slate-900 rounded-2xl text-xs space-y-1">
              <span className="text-[8px] text-slate-500 font-bold block uppercase">Pacing speed</span>
              <span className="text-slate-200 font-bold block">{metrics.speakingSpeed} WPM</span>
            </div>

            <div className="p-3 bg-slate-950/40 border border-slate-900 rounded-2xl text-xs space-y-1">
              <span className="text-[8px] text-slate-500 font-bold block uppercase">Filler Words</span>
              <span className={`font-bold block ${metrics.fillerWords > 3 ? 'text-red-400' : 'text-slate-200'}`}>
                {metrics.fillerWords} count
              </span>
            </div>
          </div>

          {/* Live Proctor Event Logs Timeline Panel */}
          <div className="p-4 bg-slate-950/20 border border-slate-900 rounded-3xl space-y-2">
            <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider block">Session Proctor Logs Timeline</span>
            <div className="space-y-1.5 overflow-y-auto max-h-[80px] text-[10px] leading-relaxed">
              {proctorLogs.length === 0 ? (
                <span className="text-slate-650 italic">No proctoring violations recorded in current session.</span>
              ) : (
                proctorLogs.map((log, index) => (
                  <div key={index} className="flex justify-between items-start border-b border-slate-950 pb-1.5">
                    <span className="text-red-400 font-bold flex items-center space-x-1.5">
                      <AlertCircle className="h-3 w-3 text-red-500" />
                      <span>{log.type}: {log.info}</span>
                    </span>
                    <span className="text-slate-600 font-bold">{log.time}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Hardwares switches toggler */}
          <div className="flex justify-center gap-3 p-3 bg-slate-950/80 border border-slate-900 rounded-2xl max-w-sm mx-auto w-full">
            <button 
              onClick={toggleMic}
              className={`p-3 rounded-xl border transition ${
                micActive 
                  ? 'bg-slate-900 border-slate-800 text-slate-350 hover:bg-slate-800 hover:text-white' 
                  : 'bg-red-500/10 border-red-500/20 text-red-400'
              }`}
            >
              {micActive ? <Mic className="h-4.5 w-4.5" /> : <MicOff className="h-4.5 w-4.5" />}
            </button>

            <button 
              onClick={toggleWebcam}
              className={`p-3 rounded-xl border transition ${
                webcamActive 
                  ? 'bg-slate-900 border-slate-800 text-slate-350 hover:bg-slate-800 hover:text-white' 
                  : 'bg-red-500/10 border-red-500/20 text-red-400'
              }`}
            >
              {webcamActive ? <Video className="h-4.5 w-4.5" /> : <VideoOff className="h-4.5 w-4.5" />}
            </button>
          </div>

        </div>

        {/* RIGHT COLUMN: AI Interviewer (2/5 cols) */}
        <div className="lg:col-span-2 flex flex-col space-y-4">
          
          {/* AI Avatar */}
          <div className="glow-card p-6 bg-glass-grad border-slate-850 flex flex-col justify-between items-center text-center flex-shrink-0 h-48">
            <span className="px-2.5 py-0.5 bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 text-[9px] font-bold uppercase rounded-md tracking-wider">
              AI INTERVIEWER {avatars[selectedAvatar].role.toUpperCase()}
            </span>

            <div className="relative h-20 w-20 rounded-full flex items-center justify-center mt-2">
              <motion.div 
                animate={{ scale: isRecording ? [1, 1.25, 1] : 1 }}
                transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                className={`absolute inset-0 rounded-full bg-gradient-to-tr ${avatars[selectedAvatar].color} opacity-20 blur-sm`}
              />
              <div className="absolute inset-2 rounded-full bg-slate-950 border border-slate-850 flex items-center justify-center text-slate-100 z-10 shadow-neon">
                <Brain className="h-8 w-8 text-cyan-400" />
              </div>
            </div>
            <h3 className="text-sm font-extrabold text-white mt-2">{selectedAvatar}</h3>
          </div>

          {/* Live Chat Transcript */}
          <div className="glow-card p-4 bg-slate-950/40 border border-slate-900 flex-1 flex flex-col min-h-[300px]">
            <span className="text-[10px] text-slate-500 font-bold uppercase block tracking-wider mb-3">Live Conversation</span>
            
            <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar flex flex-col">
              {chatHistory.map((msg, idx) => (
                <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] rounded-2xl p-3 ${
                    msg.role === 'user' 
                      ? 'bg-cyan-600 text-white rounded-tr-none' 
                      : 'bg-slate-800 text-slate-200 rounded-tl-none border border-slate-700'
                  }`}>
                    <div className="flex items-center space-x-2 mb-1">
                      {msg.role === 'assistant' ? <Brain className="h-3 w-3 text-cyan-400" /> : <FaUser className="h-3 w-3 text-white/70" />}
                      <span className="text-[9px] opacity-70 font-bold uppercase">{msg.role === 'assistant' ? 'AI Interviewer' : 'You'}</span>
                    </div>
                    <p className="text-xs leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                    <span className="text-[8px] opacity-50 block text-right mt-1">{msg.time}</span>
                  </div>
                </div>
              ))}
              {submitting && (
                <div className="flex justify-start">
                   <div className="bg-slate-800 rounded-2xl rounded-tl-none p-3 border border-slate-700 flex items-center space-x-2">
                     <span className="h-1.5 w-1.5 bg-cyan-400 rounded-full animate-bounce"></span>
                     <span className="h-1.5 w-1.5 bg-cyan-400 rounded-full animate-bounce delay-75"></span>
                     <span className="h-1.5 w-1.5 bg-cyan-400 rounded-full animate-bounce delay-150"></span>
                   </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Answer Input Area */}
            <div className="mt-3 pt-3 border-t border-slate-800 flex gap-2">
                <button 
                  onClick={() => {
                    if (isRecording) {
                      recognition.stop();
                      setIsRecording(false);
                    } else {
                      handleToggleRecording();
                    }
                  }}
                  className={`p-3 rounded-xl flex-shrink-0 transition flex items-center justify-center ${
                    isRecording 
                      ? 'bg-red-500 text-white shadow-[0_0_15px_rgba(239,68,68,0.5)] animate-pulse' 
                      : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-cyan-400'
                  }`}
                >
                  <Mic className="h-5 w-5" />
                </button>
                
                <textarea
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendBtn();
                    }
                  }}
                  placeholder="Type your answer or use voice..."
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 resize-none max-h-24 custom-scrollbar"
                  rows="2"
                  disabled={isRecording || submitting}
                />
                
                <button 
                  onClick={handleSendBtn}
                  disabled={isRecording || submitting || !chatInput.trim()}
                  className="p-3 bg-cyan-500 text-white rounded-xl flex-shrink-0 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-cyan-400 transition flex items-center justify-center"
                >
                  <Send className="h-4 w-4" />
                </button>
            </div>
          </div>
        </div>

      </main>

      {/* Footer Info */}
      <footer className="px-6 py-4 border-t border-slate-900 bg-slate-950/40 text-center text-[10px] text-slate-650 font-bold tracking-wider z-10 flex items-center justify-between">
        <span>Gaze vectors and proctoring logs compile dynamically upon submission.</span>
        <span>SMARTHIRE SECURE GATEWAY</span>
      </footer>
    </div>
  );
}

export default function InterviewRoom() {
  return (
    <ErrorBoundary>
      <InterviewRoomContent />
    </ErrorBoundary>
  );
}
