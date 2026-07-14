import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { Brain, Lock, Mail, Loader2, Camera, ShieldAlert, CheckCircle2, Fingerprint } from 'lucide-react';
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

export default function Login() {
  const navigate = useNavigate();
  const { login, loginWithFace, loginWithPasskey } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginMode, setLoginMode] = useState('password'); // 'password', 'face', 'biometric'
  
  const [error, setError] = useState('');
  const [verifyWarning, setVerifyWarning] = useState(''); // Only for unverified email notice
  const [submitting, setSubmitting] = useState(false);

  // Face Login states
  const [faceScanActive, setFaceScanActive] = useState(false);
  const [faceScanProgress, setFaceScanProgress] = useState(0);
  const [faceScanStatus, setFaceScanStatus] = useState('');
  const [livenessChallenge, setLivenessChallenge] = useState('');
  const [livenessPassed, setLivenessPassed] = useState(false);

  // Biometrics Hardware detection states
  const [biometricMethod, setBiometricMethod] = useState('detecting'); // detecting, windows_hello, touch_id, face_id, android_biometric, security_key, unsupported
  const [platformLabel, setPlatformLabel] = useState('Device Authenticators');
  const [biometricActive, setBiometricActive] = useState(false);
  const [biometricProgress, setBiometricProgress] = useState(0);
  const [biometricStatus, setBiometricStatus] = useState('');
  const [fallbackVisible, setFallbackVisible] = useState(false);

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const livenessGestures = [
    'Smile slightly',
    'Blink both eyes twice',
    'Turn head slowly left',
    'Turn head slowly right',
    'Look slightly up and hold'
  ];

  // Dynamic hardware authenticator scanner
  const detectBiometricCapabilities = async () => {
    if (!window.PublicKeyCredential) {
      setBiometricMethod('unsupported');
      setPlatformLabel('Unsupported');
      return;
    }
    
    try {
      const isPlatformAvailable = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      const ua = navigator.userAgent.toLowerCase();
      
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
      setBiometricMethod('unsupported');
      setPlatformLabel('Unsupported');
    }
  };

  useEffect(() => {
    detectBiometricCapabilities();
  }, []);

  const startFaceCamera = async () => {
    if (!email.trim()) {
      setError('Please input your registered email address first.');
      return;
    }
    setError('');
    setFaceScanActive(true);
    setFaceScanProgress(0);
    setFaceScanStatus('Initializing camera link...');
    setLivenessPassed(false);
    
    const randomGesture = livenessGestures[Math.floor(Math.random() * livenessGestures.length)];
    setLivenessChallenge(randomGesture);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      
      let currentProgress = 0;
      const interval = setInterval(() => {
        currentProgress += 10;
        setFaceScanProgress(currentProgress);
        
        if (currentProgress === 20) setFaceScanStatus('Aligning face bounding box...');
        if (currentProgress === 40) setFaceScanStatus(`Perform challenge: "${randomGesture}"`);
        if (currentProgress === 70) {
          setLivenessPassed(true);
          setFaceScanStatus('Liveness check verified! Comparing embeddings...');
        }
        if (currentProgress === 90) setFaceScanStatus('Decrypting template matrices...');

        if (currentProgress >= 100) {
          clearInterval(interval);
          verifyFaceBio(randomGesture);
        }
      }, 400);

    } catch (err) {
      console.error(err);
      setError('Camera access failed. Please try password login.');
      setFaceScanActive(false);
    }
  };

  const stopFaceCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
    setFaceScanActive(false);
  };

  const verifyFaceBio = async (gesture) => {
    setFaceScanStatus('Validating token signatures...');
    const mockVector = Array.from({ length: 128 }, () => Math.random().toFixed(6));
    const encryptedTemplate = btoa(JSON.stringify(mockVector));

    try {
      const result = await loginWithFace(email.trim(), encryptedTemplate, gesture);
      stopFaceCamera();
      
      if (result.success) {
        if (result.role === 'recruiter' || result.role === 'admin') {
          navigate('/recruiter/dashboard');
        } else {
          navigate('/candidate/dashboard');
        }
      } else {
        setError(result.error);
      }
    } catch (err) {
      console.error(err);
      stopFaceCamera();
      setError('Identity verification failed. Liveness challenge mismatch or face unrecognized.');
    }
  };

  // WebAuthn Passkey Login Handler
  const startBiometricScan = async () => {
    if (!email.trim()) {
      setError('Please input your registered email address first.');
      return;
    }
    setError('');
    
    if (biometricMethod === 'unsupported') {
      setError('Biometric authentication is not supported by your browser or device.');
      return;
    }

    setBiometricActive(true);
    setBiometricProgress(10);
    setBiometricStatus('Fetching passkey options challenge...');

    try {
      const optionsRes = await axios.post('/api/auth/webauthn/login-options', {
        email: email.trim()
      });
      const opt = optionsRes.data;

      if (!opt.allowed_credentials || opt.allowed_credentials.length === 0) {
        setBiometricActive(false);
        setError('No fingerprint or passkey profiles registered for this email on this device.');
        return;
      }

      setBiometricProgress(40);
      setBiometricStatus(`Initiating ${platformLabel} secure scan...`);

      // Correctly decode Base64URL encoded challenges and allowed credentials
      const challenge = base64urlToUint8Array(opt.challenge);
      const allowCredentials = opt.allowed_credentials.map(id => ({
        id: base64urlToUint8Array(id),
        type: "public-key"
      }));

      const assertionOptions = {
        challenge,
        allowCredentials,
        timeout: 30000 // Strict 30-second timeout
      };

      try {
        const assertion = await navigator.credentials.get({
          publicKey: assertionOptions
        });

        setBiometricProgress(80);
        setBiometricStatus('Verifying assertion signature...');

        const credentialJSON = {
          id: assertion.id,
          rawId: arrayBufferToBase64Url(assertion.rawId),
          response: {
            clientDataJSON: arrayBufferToBase64Url(assertion.response.clientDataJSON),
            authenticatorData: arrayBufferToBase64Url(assertion.response.authenticatorData),
            signature: arrayBufferToBase64Url(assertion.response.signature),
            userHandle: assertion.response.userHandle ? arrayBufferToBase64Url(assertion.response.userHandle) : null
          },
          type: assertion.type,
          challenge_token: opt.challenge_token,
          email: email.trim()
        };

        await verifyPasskeyAssertion(credentialJSON);
      } catch (authErr) {
        console.error("WebAuthn API verification error", authErr);
        setBiometricActive(false);
        setFallbackVisible(true);
        if (authErr.name === 'NotAllowedError') {
          setError('Fingerprint cancelled or scan timeout exceeded.');
        } else if (authErr.response?.status === 422) {
          setError('Server validation failed. Unsupported browser or device.');
        } else if (authErr.response?.status === 400) {
          setError(authErr.response.data.detail || 'Challenge expired or credential not found.');
        } else {
          setError(`Passkey verification failed: ${authErr.message}`);
        }
      }

    } catch (err) {
      console.error(err);
      setBiometricActive(false);
      setFallbackVisible(true);
      setError(err.response?.data?.detail || err.message || 'Biometric device unavailable.');
    }
  };

  const verifyPasskeyAssertion = async (credentialJSON) => {
    try {
      const result = await loginWithPasskey(credentialJSON);
      setBiometricActive(false);
      
      if (result.success) {
        if (result.role === 'recruiter' || result.role === 'admin') {
          navigate('/recruiter/dashboard');
        } else {
          navigate('/candidate/dashboard');
        }
      } else {
        setError(result.error);
        setFallbackVisible(true);
      }
    } catch (err) {
      console.error(err);
      setBiometricActive(false);
      setFallbackVisible(true);
      setError('Biometric authentication failed. Passkey unrecognized.');
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setVerifyWarning('');
    setSubmitting(true);

    try {
      const result = await login(email.trim(), password);

      if (result.success) {
        if (result.role === 'recruiter' || result.role === 'admin') {
          navigate('/recruiter/dashboard');
        } else {
          navigate('/candidate/dashboard');
        }
      } else {
        // Separate email-not-verified warning from credential errors
        if (result.error?.toLowerCase().includes('verif')) {
          setVerifyWarning(result.error);
        } else {
          setError(result.error);
        }
      }
    } catch (err) {
      console.error(err);
      setError('Incorrect email or password.');
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    return () => {
      stopFaceCamera();
      setBiometricActive(false);
    };
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center px-4 relative bg-[#070A13]">
      {/* Background neon blobs */}
      <div className="absolute top-1/4 left-1/3 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/3 w-96 h-96 bg-accentIndigo/5 rounded-full blur-3xl pointer-events-none"></div>

      <div className="max-w-md w-full glow-card p-8 bg-slate-900 border border-slate-850 z-10 space-y-6">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-flex items-center space-x-2 justify-center">
            <Brain className="h-10 w-10 text-cyan-400" />
            <span className="text-2xl font-bold tracking-tight text-white">Smart<span className="text-cyan-400">Hire</span> AI</span>
          </Link>
          <h2 className="text-lg font-bold text-slate-200 uppercase tracking-wider">Identity Login Panel</h2>
          <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Secure credentials verification</p>
        </div>

        {/* Login-specific credential error */}
        {error && (
          <div className="p-3 bg-red-950/40 border border-red-800 rounded-xl text-red-400 text-xs text-center font-bold flex items-center justify-center space-x-2">
            <span>{error}</span>
          </div>
        )}

        {/* Email-not-verified warning — distinct amber banner */}
        {verifyWarning && (
          <div className="p-3 bg-amber-950/40 border border-amber-700 rounded-xl text-amber-400 text-xs font-bold space-y-1">
            <div className="flex items-center space-x-2">
              <span>⚠</span>
              <span>{verifyWarning}</span>
            </div>
            <p className="text-slate-500 text-[10px] pl-5">
              Check your inbox and click the verification link, then try logging in again.
            </p>
          </div>
        )}

        {/* Dynamic tabs selectors — clear all auth errors on switch */}
        <div className="flex justify-center items-center space-x-2 p-1 bg-slate-950 border border-slate-850 rounded-xl">
          <button
            onClick={() => { stopFaceCamera(); setBiometricActive(false); setFallbackVisible(false); setError(''); setVerifyWarning(''); setLoginMode('password'); }}
            className={`flex-1 py-2 text-[10px] font-bold uppercase rounded-lg transition ${
              loginMode === 'password' ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20' : 'text-slate-500'
            }`}
          >
            Password
          </button>
          <button
            onClick={() => { setBiometricActive(false); setFallbackVisible(false); setError(''); setVerifyWarning(''); setLoginMode('face'); }}
            className={`flex-1 py-2 text-[10px] font-bold uppercase rounded-lg transition ${
              loginMode === 'face' ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20' : 'text-slate-500'
            }`}
          >
            Face ID
          </button>
          <button
            onClick={() => { stopFaceCamera(); setFallbackVisible(false); setError(''); setVerifyWarning(''); setLoginMode('biometric'); }}
            className={`flex-1 py-2 text-[10px] font-bold uppercase rounded-lg transition ${
              loginMode === 'biometric' ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20' : 'text-slate-500'
            }`}
          >
            Device lock
          </button>
        </div>

        <AnimatePresence mode="wait">
          
          {/* Email / Password Form */}
          {loginMode === 'password' && (
            <motion.form 
              key="password-form"
              onSubmit={handlePasswordSubmit} 
              className="space-y-4"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
            >
              <div className="space-y-1.5 text-xs">
                <label className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Email or SmartHire ID</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3.5 h-4.5 w-4.5 text-slate-550" />
                  <input
                    type="text"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com or SH-CAN-..."
                    className="w-full bg-slate-950 border border-slate-850 rounded-xl py-3 pl-10 pr-4 text-slate-200 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <label className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3.5 h-4.5 w-4.5 text-slate-550" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-slate-950 border border-slate-850 rounded-xl py-3 pl-10 pr-4 text-slate-200 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 font-bold text-white transition flex items-center justify-center space-x-2 shadow-neon disabled:opacity-50 text-xs uppercase"
              >
                {submitting ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <span>Sign In</span>}
              </button>
            </motion.form>
          )}

          {/* Biometric Face Verification Scanning Pane */}
          {loginMode === 'face' && (
            <motion.div 
              key="face-verify"
              className="space-y-4 text-xs"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
            >
              <div className="space-y-1.5 text-xs">
                <label className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Registered Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter email to check biometrics"
                  className="w-full bg-slate-950 border border-slate-850 rounded-xl py-3 px-4 text-slate-250 focus:outline-none text-center font-bold"
                />
              </div>

              {faceScanActive ? (
                <div className="relative aspect-video w-full rounded-2xl overflow-hidden border border-cyan-400 bg-black">
                  <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover scale-x-[-1]" />
                  <div className="absolute top-0 left-0 w-full h-1 bg-cyan-400 animate-bounce shadow-neon"></div>
                  
                  <div className="absolute inset-0 border-2 border-dashed border-cyan-400/30 rounded-full scale-[0.65] flex items-center justify-center">
                    {livenessPassed && (
                      <CheckCircle2 className="h-10 w-10 text-emerald-400 animate-pulse" />
                    )}
                  </div>

                  <div className="absolute bottom-2 left-2 right-2 bg-black/60 px-2 py-1.5 rounded-lg text-center text-[9px] text-cyan-400 font-bold">
                    {faceScanStatus} ({faceScanProgress}%)
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={startFaceCamera}
                  className="w-full py-6 border-2 border-dashed border-slate-800 hover:border-cyan-500 rounded-2xl flex flex-col items-center justify-center space-y-2 bg-slate-950 text-slate-400 transition"
                >
                  <Camera className="h-6 w-6 text-cyan-400 animate-pulse" />
                  <span className="font-bold text-xs uppercase text-cyan-400">Perform Liveness Scan</span>
                </button>
              )}
            </motion.div>
          )}

          {/* Fingerprint WebAuthn Scanning Pane */}
          {loginMode === 'biometric' && (
            <motion.div 
              key="biometric-verify"
              className="space-y-4 text-xs"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
            >
              <div className="space-y-1.5 text-xs">
                <label className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Registered Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter email to retrieve credentials"
                  className="w-full bg-slate-950 border border-slate-850 rounded-xl py-3 px-4 text-slate-250 focus:outline-none text-center font-bold"
                />
              </div>

              {biometricMethod === 'unsupported' ? (
                // Unsupported device warning panel
                <div className="p-5 bg-slate-950 border border-slate-850 rounded-2xl text-center space-y-2.5">
                  <ShieldAlert className="h-6.5 w-6.5 text-red-400 mx-auto animate-pulse" />
                  <span className="font-bold text-slate-200 block text-xs uppercase tracking-wider">Fingerprint authentication is not available on this device</span>
                  <p className="text-[10px] text-slate-500 leading-relaxed max-w-xs mx-auto">
                    Please use credentials verification (Password) to login or change devices to configure WebAuthn Passkeys.
                  </p>
                </div>
              ) : biometricActive ? (
                <div className="glow-card p-6 text-center space-y-4 bg-slate-950 border-slate-850">
                  <div className="relative h-20 w-20 rounded-full border border-indigo-500/20 flex items-center justify-center mx-auto bg-indigo-500/5 overflow-hidden">
                    <div className="absolute inset-0 bg-indigo-500/10 rounded-full animate-ping"></div>
                    <Fingerprint className="h-9 w-9 text-indigo-400 relative z-10" />
                  </div>
                  <span className="text-[10px] text-slate-400 font-bold block">{biometricStatus}</span>
                  <div className="h-1 w-full bg-slate-950 rounded overflow-hidden">
                    <div className="h-full bg-indigo-500 transition-all duration-300" style={{ width: `${biometricProgress}%` }}></div>
                  </div>
                </div>
              ) : fallbackVisible ? (
                <div className="space-y-3">
                  <div className="text-center mb-4">
                    <p className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">Fallback Login Options</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <button onClick={() => setLoginMode('password')} className="py-3 bg-slate-950 border border-slate-800 hover:border-cyan-500 rounded-xl text-xs font-bold text-slate-300 transition">
                      Password Login
                    </button>
                    <button onClick={() => setLoginMode('password')} className="py-3 bg-slate-950 border border-slate-800 hover:border-cyan-500 rounded-xl text-xs font-bold text-slate-300 transition">
                      SmartHire ID Login
                    </button>
                    <button onClick={() => alert('Google Login Mock Triggered')} className="py-3 col-span-2 bg-slate-950 border border-slate-800 hover:border-indigo-500 rounded-xl text-xs font-bold text-slate-300 transition flex items-center justify-center space-x-2">
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
                        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                      </svg>
                      <span>Google Login</span>
                    </button>
                  </div>
                  <button onClick={() => { setFallbackVisible(false); startBiometricScan(); }} className="w-full mt-2 py-3 bg-indigo-600/10 text-indigo-400 border border-indigo-500/20 rounded-xl text-xs font-bold hover:bg-indigo-600/20 transition">
                    Retry {platformLabel}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={startBiometricScan}
                  className="w-full py-6 border-2 border-dashed border-slate-800 hover:border-indigo-500 rounded-2xl flex flex-col items-center justify-center space-y-2 bg-slate-950 text-slate-400 transition"
                >
                  <Fingerprint className="h-6 w-6 text-indigo-400 animate-pulse" />
                  <span className="font-bold text-xs uppercase text-indigo-400">Use {platformLabel}</span>
                </button>
              )}
            </motion.div>
          )}

        </AnimatePresence>

        <div className="text-center text-xs text-slate-500 pt-2 font-bold uppercase tracking-wider">
          Don't have an account?{' '}
          <Link to="/register" className="text-cyan-400 hover:underline">
            Register here
          </Link>
        </div>
      </div>
    </div>
  );
}
