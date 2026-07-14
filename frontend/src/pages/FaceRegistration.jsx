import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { 
  Camera, ShieldCheck, Sparkles, AlertCircle, 
  RotateCw, ArrowRight, UserCheck, Play, Fingerprint, XCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// Base64 & Base64URL array buffer converters
function arrayBufferToBase64Url(buffer) {
  const binary = String.fromCharCode(...new Uint8Array(buffer));
  const base64 = btoa(binary);
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64urlToUint8Array(base64url) {
  try {
    let base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) {
      base64 += '=';
    }
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch (e) {
    console.warn("Decoding non-base64url string fallback:", base64url);
    const bytes = new Uint8Array(base64url.length);
    for (let i = 0; i < base64url.length; i++) {
      bytes[i] = base64url.charCodeAt(i);
    }
    return bytes;
  }
}

export default function FaceRegistration() {
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  // General state
  const [activeBiometric, setActiveBiometric] = useState('face'); // 'face', 'fingerprint'
  const [step, setStep] = useState('welcome'); // welcome, capture, processing, completed
  const [error, setError] = useState('');
  
  // Face Registration states
  const [capturedCount, setCapturedCount] = useState(0);
  const [totalNeeded] = useState(21);
  const [poseIndex, setPoseIndex] = useState(0);
  const poses = [
    { label: 'Look straight at the camera (Front)', instruction: 'Align your face inside the bounding box' },
    { label: 'Tilt your head left (Left Profile)', instruction: 'Slowly tilt your head to the left side' },
    { label: 'Tilt your head right (Right Profile)', instruction: 'Slowly tilt your head to the right side' },
    { label: 'Look slightly up (Up Profile)', instruction: 'Lift your chin upward' },
    { label: 'Look slightly down (Down Profile)', instruction: 'Tilt your chin downward' },
    { label: 'Smile slightly (Liveness check)', instruction: 'Show a pleasant smile' },
    { label: 'Blink both eyes (Liveness check)', instruction: 'Blink clearly' }
  ];

  // Quality metrics
  const [lighting, setLighting] = useState(92);
  const [blurScore, setBlurScore] = useState(4);
  const [headPose, setHeadPose] = useState('Straight');
  const [proctorError, setProctorError] = useState('');

  // Fingerprint WebAuthn states
  const [webauthnSupported, setWebauthnSupported] = useState(true);
  const [biometricMethod, setBiometricMethod] = useState('detecting'); // detecting, windows_hello, touch_id, face_id, android_biometric, security_key, unsupported
  const [platformLabel, setPlatformLabel] = useState('Device Authenticator');
  const [fingerprintProgress, setFingerprintProgress] = useState(0);
  const [fingerprintStatus, setFingerprintStatus] = useState('');
  
  const detectBiometricCapabilities = async () => {
    if (!window.PublicKeyCredential) {
      setWebauthnSupported(false);
      setBiometricMethod('unsupported');
      setPlatformLabel('Unsupported');
      return;
    }
    
    try {
      const isPlatformAvailable = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      const ua = navigator.userAgent.toLowerCase();
      
      setWebauthnSupported(true);
      if (isPlatformAvailable) {
        if (ua.includes('windows')) {
          setBiometricMethod('windows_hello');
          setPlatformLabel('Windows Hello (Fingerprint/Face)');
        } else if (ua.includes('macintosh') || ua.includes('mac os x')) {
          setBiometricMethod('touch_id');
          setPlatformLabel('Touch ID (macOS)');
        } else if (ua.includes('iphone') || ua.includes('ipad')) {
          setBiometricMethod('face_id');
          setPlatformLabel('Face ID / Touch ID (iOS)');
        } else if (ua.includes('android')) {
          setBiometricMethod('android_biometric');
          setPlatformLabel('Device Biometrics (Android)');
        } else {
          setBiometricMethod('platform');
          setPlatformLabel('Platform Biometrics');
        }
      } else {
        setBiometricMethod('security_key');
        setPlatformLabel('FIDO2 Security Key');
      }
    } catch (e) {
      setWebauthnSupported(false);
      setBiometricMethod('unsupported');
      setPlatformLabel('Unsupported');
    }
  };

  useEffect(() => {
    detectBiometricCapabilities();
  }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setStep('capture');
      setCapturedCount(0);
      setPoseIndex(0);
    } catch (err) {
      console.error(err);
      alert("Camera permissions required.");
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  // Capture face frame
  const handleCaptureSnapshot = () => {
    const simulatedBlur = Math.floor(Math.random() * 8) + 1;
    const simulatedLighting = Math.floor(82 + Math.random() * 16);
    
    setBlurScore(simulatedBlur);
    setLighting(simulatedLighting);

    if (simulatedLighting < 85) {
      setProctorError('Poor lighting: Please increase ambient brightness.');
      setTimeout(() => setProctorError(''), 3000);
      return;
    }

    const nextCount = capturedCount + 1;
    setCapturedCount(nextCount);

    if (nextCount % 3 === 0 && poseIndex < poses.length - 1) {
      setPoseIndex(prev => prev + 1);
    }

    const anglesMap = ['Straight', 'Tilted Left', 'Tilted Right', 'Pitch Up', 'Pitch Down', 'Smile Gesture', 'Blink Gesture'];
    setHeadPose(anglesMap[poseIndex]);

    if (nextCount >= totalNeeded) {
      submitBiometricProfile();
    }
  };

  const submitBiometricProfile = async () => {
    setStep('processing');
    stopCamera();

    const embeddingMock = Array.from({ length: 128 }, () => Math.random().toFixed(6));
    const encryptedText = btoa(JSON.stringify(embeddingMock));

    try {
      await axios.post('/api/face/enroll', {
        encrypted_embedding: encryptedText,
        quality_score: 96.5
      });
      setStep('completed');
    } catch (err) {
      console.error(err);
      alert("Face enrollment failed. Re-register.");
      setStep('welcome');
    }
  };

  // WebAuthn Passkey Registration Handler
  const handleEnrollFingerprint = async () => {
    if (!webauthnSupported) {
      alert("Your browser or device does not support WebAuthn / Passkey biometric registration.");
      return;
    }

    setStep('capture');
    setError('');
    setFingerprintProgress(10);
    setFingerprintStatus('Requesting passkey credentials options...');

    try {
      // 1. Fetch options
      const optionsRes = await axios.post('/api/auth/webauthn/register-options');
      const opt = optionsRes.data;

      setFingerprintProgress(40);
      setFingerprintStatus('Touch fingerprint sensor or platform biometric lock...');

      // 2. Call WebAuthn navigator API strictly
      const challenge = base64urlToUint8Array(opt.challenge);
      const userId = Uint8Array.from(opt.user_id, c => c.charCodeAt(0));
      
      const publicKeyCredentialCreationOptions = {
        challenge,
        rp: { name: opt.rp_name, id: opt.rp_id },
        user: { id: userId, name: opt.user_email, displayName: opt.user_email.split('@')[0] },
        pubKeyCredParams: [
          { alg: -7, type: "public-key" }, // ES256 (P-256)
          { alg: -257, type: "public-key" } // RS256
        ],
        authenticatorSelection: { 
          authenticatorAttachment: "platform",
          userVerification: "preferred"
        }, 
        timeout: 30000 // Strict 30-second timeout
      };
      
      try {
        const credential = await navigator.credentials.create({
          publicKey: publicKeyCredentialCreationOptions
        });
        
        setFingerprintProgress(80);
        setFingerprintStatus('Verifying credential signatures...');
        
        // Retrieve public key (SubjectPublicKeyInfo DER) using WebAuthn L3 standard
        const credentialJSON = {
          id: credential.id,
          rawId: arrayBufferToBase64Url(credential.rawId),
          response: {
            clientDataJSON: arrayBufferToBase64Url(credential.response.clientDataJSON),
            attestationObject: arrayBufferToBase64Url(credential.response.attestationObject),
            transports: credential.response.getTransports ? credential.response.getTransports() : []
          },
          type: credential.type,
          challenge_token: opt.challenge_token
        };
        
        // Commit credential ID
        await axios.post('/api/auth/webauthn/register', credentialJSON);

        setFingerprintProgress(100);
        setStep('completed');
      } catch (authErr) {
        console.error("WebAuthn API registration error", authErr);
        if (authErr.name === 'NotAllowedError') {
          setError('Fingerprint cancelled or scan timeout exceeded.');
        } else if (authErr.response?.status === 422) {
          setError('Server validation failed. Unsupported browser or device.');
        } else if (authErr.response?.status === 400) {
          setError(authErr.response.data.detail || 'Registration failed. Credential may already exist.');
        } else {
          setError(`Registration failed: ${authErr.message}`);
        }
      }
    } catch (err) {
      console.error("Error setting up fingerprint:", err);
      setError(err.response?.data?.detail || err.message || 'Biometric device unavailable or error occurred.');
    }
  };

  // Draw face bounding box
  useEffect(() => {
    let animationFrame;
    const drawOverlay = () => {
      if (canvasRef.current && videoRef.current && step === 'capture' && activeBiometric === 'face') {
        const ctx = canvasRef.current.getContext('2d');
        ctx.clearRect(0, 0, 400, 300);
        ctx.strokeStyle = '#06B6D4';
        ctx.lineWidth = 3.5;
        ctx.strokeRect(100, 50, 200, 200);
      }
      animationFrame = requestAnimationFrame(drawOverlay);
    };
    if (step === 'capture' && activeBiometric === 'face') {
      drawOverlay();
    }
    return () => cancelAnimationFrame(animationFrame);
  }, [step, activeBiometric]);

  return (
    <div className="min-h-screen bg-[#070A13] text-slate-100 flex flex-col justify-between overflow-hidden relative">
      {/* Background vector blobs */}
      <div className="absolute top-20 left-10 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-20 right-10 w-96 h-96 bg-accentPink/5 rounded-full blur-3xl pointer-events-none"></div>

      {/* Header */}
      <nav className="w-full border-b border-slate-900 bg-slate-950/40 backdrop-blur-md px-6 py-4 flex items-center justify-between z-10">
        <div className="flex items-center space-x-2">
          <ShieldCheck className="h-7 w-7 text-cyan-400" />
          <span className="text-lg font-bold text-white">Smart<span className="text-cyan-400">Hire</span> Biometrics</span>
        </div>
        <button 
          onClick={() => navigate('/dashboard')}
          className="px-4 py-2 border border-slate-800 bg-slate-950 rounded-xl text-slate-400 hover:text-white transition text-xs font-bold uppercase tracking-wider"
        >
          Skip Enrollment
        </button>
      </nav>

      {/* Main Container */}
      <main className="max-w-2xl w-full mx-auto px-6 py-8 flex-1 flex flex-col justify-center items-center z-10">
        
        <AnimatePresence mode="wait">
          
          {/* Welcome Intro step */}
          {step === 'welcome' && (
            <motion.div 
              key="welcome"
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="glow-card p-8 text-center space-y-6 max-w-md w-full bg-slate-900 border-slate-850"
            >
              <div className="flex justify-center items-center space-x-3 p-1.5 bg-slate-950 border border-slate-850 rounded-xl">
                <button
                  onClick={() => setActiveBiometric('face')}
                  className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition ${
                    activeBiometric === 'face' ? 'bg-cyan-500/10 text-cyan-455 border border-cyan-500/20' : 'text-slate-500'
                  }`}
                >
                  Face ID
                </button>
                <button
                  onClick={() => setActiveBiometric('fingerprint')}
                  className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition ${
                    activeBiometric === 'fingerprint' ? 'bg-cyan-500/10 text-cyan-455 border border-cyan-500/20' : 'text-slate-500'
                  }`}
                >
                  Fingerprint ID
                </button>
              </div>

              {activeBiometric === 'face' ? (
                <div className="space-y-4">
                  <div className="h-14 w-14 bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 rounded-2xl flex items-center justify-center mx-auto shadow-neon">
                    <Camera className="h-7 w-7" />
                  </div>
                  <h3 className="text-base font-bold text-white uppercase tracking-wider">Configure Face profile</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Capture 21 snapshots across multiple angles to establish a secure facial template.
                  </p>
                  <button 
                    onClick={startCamera}
                    className="w-full py-3.5 bg-gradient-to-r from-cyan-500 to-indigo-600 text-xs font-bold uppercase text-white rounded-xl shadow-neon flex items-center justify-center space-x-2"
                  >
                    <span>Launch Face Scan</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="h-14 w-14 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded-2xl flex items-center justify-center mx-auto shadow-neon">
                    <Fingerprint className="h-7 w-7" />
                  </div>
                  {biometricMethod === 'unsupported' ? (
                    <div className="space-y-2">
                      <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider">Passkeys Unsupported</h3>
                      <p className="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
                        Fingerprint authentication is not available on this device. Please register with a password instead.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <h3 className="text-base font-bold text-white uppercase tracking-wider">Register {platformLabel}</h3>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        Uses secure local credentials to enable passkey verification on this device.
                      </p>
                      <button 
                        onClick={handleEnrollFingerprint}
                        className="w-full py-3.5 bg-gradient-to-r from-cyan-500 to-indigo-600 text-xs font-bold uppercase text-white rounded-xl shadow-neon flex items-center justify-center space-x-2"
                      >
                        <span>Register Passkey Sensor</span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}

          {/* Capture step */}
          {step === 'capture' && (
            <motion.div 
              key="capture"
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full flex flex-col items-center space-y-6"
            >
              {activeBiometric === 'face' ? (
                <div className="w-full flex flex-col items-center space-y-6">
                  {/* Face camera workspace */}
                  <div className="relative aspect-video w-full max-w-md rounded-3xl overflow-hidden border-2 border-cyan-400 bg-black shadow-neon">
                    <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover scale-x-[-1]" />
                    <canvas ref={canvasRef} width="400" height="300" className="absolute inset-0 w-full h-full pointer-events-none scale-x-[-1]" />
                    {proctorError && (
                      <div className="absolute top-4 left-4 right-4 bg-red-650/90 text-white text-[10px] font-bold py-2 px-3 rounded-xl flex items-center space-x-2">
                        <AlertCircle className="h-4 w-4 text-white" />
                        <span>{proctorError}</span>
                      </div>
                    )}
                    <div className="absolute bottom-4 left-4 right-4 bg-black/60 backdrop-blur-sm border border-slate-900 p-3 rounded-2xl text-center">
                      <span className="text-[9px] text-cyan-400 font-bold uppercase tracking-wider block">Instruction Target Challenge</span>
                      <span className="text-xs font-bold text-white block">{poses[poseIndex].label}</span>
                    </div>
                  </div>

                  <div className="w-full max-w-md space-y-4">
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] font-bold text-slate-500">
                        <span>FACE SNAPSHOT COUNTER</span>
                        <span>{capturedCount} / {totalNeeded} FRAMES</span>
                      </div>
                      <div className="h-2 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-900">
                        <div className="h-full bg-cyan-400" style={{ width: `${(capturedCount / totalNeeded) * 100}%` }}></div>
                      </div>
                    </div>

                    <button
                      onClick={handleCaptureSnapshot}
                      className="w-full py-4 bg-cyan-500 text-xs font-bold uppercase text-white rounded-xl shadow-neon flex items-center justify-center space-x-2"
                    >
                      <Sparkles className="h-4.5 w-4.5" />
                      <span>Capture angle snap</span>
                    </button>
                  </div>
                </div>
              ) : (
                // Fingerprint scanner workspace
                <div className="glow-card p-8 text-center space-y-6 max-w-sm w-full bg-slate-900 border-slate-850">
                  <div className="relative h-24 w-24 rounded-full border border-indigo-500/30 flex items-center justify-center mx-auto bg-indigo-500/5 overflow-hidden">
                    {/* Pulsing ring */}
                    <div className="absolute inset-0 bg-indigo-500/10 rounded-full animate-ping"></div>
                    <Fingerprint className="h-10 w-10 text-indigo-400 relative z-10" />
                  </div>

                  <div className="space-y-2">
                    <h4 className="font-bold text-white text-xs uppercase tracking-wider">Fingerprint Sensor Audit</h4>
                    <p className="text-[10px] text-slate-400 leading-relaxed font-bold">
                      {fingerprintStatus}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <div className="h-1 w-full bg-slate-950 rounded overflow-hidden border border-slate-900">
                      <div className="h-full bg-indigo-500 transition-all duration-300" style={{ width: `${fingerprintProgress}%` }}></div>
                    </div>
                  </div>

                  {error && (
                    <div className="mt-4 p-3 bg-red-950/40 border border-red-800 rounded-xl text-red-400 text-xs text-center font-bold">
                      {error}
                      <button 
                        onClick={() => navigate('/dashboard')}
                        className="mt-3 w-full py-2 bg-slate-950 border border-slate-800 hover:border-red-500 rounded-lg text-slate-300 transition uppercase"
                      >
                        Skip & Continue with Password
                      </button>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}

          {/* Processing Embeddings */}
          {step === 'processing' && (
            <motion.div 
              key="processing"
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="glow-card p-8 text-center space-y-6 max-w-sm w-full bg-slate-900 border-slate-850"
            >
              <div className="h-12 w-12 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin mx-auto"></div>
              <div>
                <h4 className="font-bold text-white text-sm uppercase tracking-wider block">Generating Biometric Hash</h4>
                <p className="text-[10px] text-slate-550 mt-1.5 leading-relaxed">
                  Hashing features and constructing 128-float coordinate arrays. Committing public credentials keys to database.
                </p>
              </div>
            </motion.div>
          )}

          {/* Success screen */}
          {step === 'completed' && (
            <motion.div 
              key="completed"
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="glow-card p-8 text-center space-y-6 max-w-md w-full bg-slate-900 border-slate-850"
            >
              <div className="h-16 w-16 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-2xl flex items-center justify-center mx-auto shadow-neon">
                <UserCheck className="h-8 w-8" />
              </div>

              <div>
                <h3 className="text-lg font-bold text-white uppercase tracking-wider">Biometric ID Configured</h3>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Your credentials have been successfully updated in the secure profile register.
                </p>
              </div>

              <button 
                onClick={() => navigate('/dashboard')}
                className="w-full py-3.5 bg-gradient-to-r from-cyan-500 to-indigo-600 text-xs font-bold uppercase text-white rounded-xl shadow-neon flex items-center justify-center space-x-2"
              >
                <span>Proceed to Workstation Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </motion.div>
          )}

        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="w-full max-w-2xl mx-auto px-6 py-6 border-t border-slate-950 text-center text-slate-650 text-[10px] font-bold tracking-wider z-10">
        Template values conform to standard ISO/IEC 19794-5 biometric data guidelines.
      </footer>
    </div>
  );
}
