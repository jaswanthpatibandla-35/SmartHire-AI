import React, { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Brain, User as UserIcon, Lock, Mail, Loader2, Award,
  Briefcase, Eye, EyeOff, CheckCircle2, ShieldCheck, AlertCircle, Sparkles
} from 'lucide-react';

// ─────────────────────────────────────────────────────────────────────────────
// Password strength analyser
// ─────────────────────────────────────────────────────────────────────────────
function analysePassword(pwd) {
  const checks = {
    length:    pwd.length >= 8,
    uppercase: /[A-Z]/.test(pwd),
    lowercase: /[a-z]/.test(pwd),
    number:    /[0-9]/.test(pwd),
    special:   /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(pwd),
  };
  const passed = Object.values(checks).filter(Boolean).length;
  let strength = 'Very Weak';
  let color    = 'bg-red-500';
  let width    = '20%';
  if (passed === 2) { strength = 'Weak';      color = 'bg-orange-500'; width = '40%'; }
  if (passed === 3) { strength = 'Fair';      color = 'bg-yellow-500'; width = '60%'; }
  if (passed === 4) { strength = 'Strong';    color = 'bg-cyan-500';   width = '80%'; }
  if (passed === 5) { strength = 'Very Strong'; color = 'bg-emerald-500'; width = '100%'; }
  return { checks, passed, strength, color, width };
}

// ─────────────────────────────────────────────────────────────────────────────
// Requirement row
// ─────────────────────────────────────────────────────────────────────────────
const Req = ({ met, label }) => (
  <div className={`flex items-center space-x-1.5 text-[10px] font-bold transition ${met ? 'text-emerald-400' : 'text-slate-600'}`}>
    <CheckCircle2 className="h-3 w-3 flex-shrink-0" />
    <span>{label}</span>
  </div>
);

// ─────────────────────────────────────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────────────────────────────────────
export default function Register() {
  const { registerUser } = useAuth();
  const navigate = useNavigate();

  // Form fields
  const [fullName,        setFullName]        = useState('');
  const [email,           setEmail]           = useState('');
  const [password,        setPassword]        = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role,            setRole]            = useState('candidate');
  const [agreedTerms,     setAgreedTerms]     = useState(false);
  const [agreedPrivacy,   setAgreedPrivacy]   = useState(false);

  // UI states — completely separate from login state
  const [showPassword,        setShowPassword]        = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting,          setSubmitting]          = useState(false);
  const [registerSuccess,     setRegisterSuccess]     = useState(false);
  const [newPublicId,         setNewPublicId]         = useState('');
  const [newRole,             setNewRole]             = useState('');

  // Registration-specific error map: { field: message }
  const [errors, setErrors] = useState({});

  // Live password analysis
  const pwAnalysis = useMemo(() => analysePassword(password), [password]);

  // ─────────────────────────────────────────────────────────────────────────
  // Client-side validation (registration rules ONLY)
  // ─────────────────────────────────────────────────────────────────────────
  const validate = () => {
    const newErrors = {};

    if (!fullName.trim())
      newErrors.fullName = 'Full name is required.';

    if (!email.trim())
      newErrors.email = 'Email address is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      newErrors.email = 'Please enter a valid email address.';

    if (!password)
      newErrors.password = 'Password is required.';
    else if (password.length < 8)
      newErrors.password = 'Password must be at least 8 characters long.';
    else if (pwAnalysis.passed < 4)
      newErrors.password = 'Password must contain uppercase, lowercase, number, and special character.';

    if (!confirmPassword)
      newErrors.confirmPassword = 'Please confirm your password.';
    else if (password !== confirmPassword)
      newErrors.confirmPassword = 'Passwords do not match.';

    if (!agreedTerms)
      newErrors.terms = 'You must accept the Terms & Conditions to continue.';

    if (!agreedPrivacy)
      newErrors.privacy = 'You must accept the Privacy Policy to continue.';

    return newErrors;
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Submit
  // ─────────────────────────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();

    // Clear old errors (never inherit login errors)
    setErrors({});

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);

    const result = await registerUser({ email, password, fullName, role });

    setSubmitting(false);

    if (result.success) {
      setNewPublicId(result.publicId || '');
      setNewRole(result.role || 'candidate');
      setRegisterSuccess(true);
    } else {
      // Place error on the specific field returned from the API
      setErrors({ [result.field || 'general']: result.error });
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Email Verification Success Screen
  // ─────────────────────────────────────────────────────────────────────────
  if (registerSuccess) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 relative bg-[#070A13]">
        <div className="absolute top-1/4 left-1/3 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-1/4 right-1/3 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />

        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="max-w-md w-full glow-card p-10 bg-slate-900 border border-slate-800 z-10 text-center space-y-6"
        >
          <div className="flex justify-center">
            <div className="relative h-20 w-20 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
              <div className="absolute inset-0 bg-emerald-500/10 rounded-full animate-ping" />
              <CheckCircle2 className="h-10 w-10 text-emerald-400 relative z-10" />
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl font-black text-white">Account Created!</h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Your SmartHire account has been successfully created.
            </p>
            {newPublicId && (
              <div className="mt-3 px-4 py-2 bg-cyan-500/10 border border-cyan-500/20 rounded-xl inline-block">
                <span className="text-xs font-black text-cyan-400 tracking-widest">
                  SmartHire ID: {newPublicId}
                </span>
              </div>
            )}
          </div>

          <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-left space-y-1">
            <div className="flex items-center space-x-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400 flex-shrink-0" />
              <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Registration Complete</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed pl-6">
              Your account is fully set up and ready to use. There is no email verification required.
            </p>
          </div>

          <div className="space-y-3">
            <button
              onClick={() => navigate(newRole === 'recruiter' || newRole === 'admin' ? '/recruiter/dashboard' : '/candidate/dashboard')}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 font-bold text-white text-sm shadow-neon hover:opacity-90 transition"
            >
              Enter Dashboard
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Registration Form
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8 relative bg-[#070A13]">
      <div className="absolute top-1/4 left-1/3 w-96 h-96 bg-accentIndigo/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/3 w-96 h-96 bg-accentPink/5 rounded-full blur-3xl pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="max-w-md w-full glow-card p-8 bg-slate-900 border border-slate-800 z-10 space-y-6"
      >
        {/* Header */}
        <div className="text-center space-y-2">
          <Link to="/" className="inline-flex items-center space-x-2 justify-center">
            <Brain className="h-10 w-10 text-accentIndigo" />
            <span className="text-2xl font-bold tracking-tight text-white">
              Smart<span className="text-accentIndigo">Hire</span> AI
            </span>
          </Link>
          <h2 className="text-xl font-bold text-slate-200">Create Your Account</h2>
          <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">
            Join the AI-powered hiring platform
          </p>
        </div>

        {/* General error banner */}
        <AnimatePresence>
          {errors.general && (
            <motion.div
              key="general-err"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center space-x-2 p-3 bg-red-950/40 border border-red-800 rounded-xl text-red-400 text-xs font-bold"
            >
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              <span>{errors.general}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>

          {/* Full Name */}
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Full Name</label>
            <div className="relative">
              <UserIcon className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-500" />
              <input
                type="text"
                value={fullName}
                onChange={(e) => { setFullName(e.target.value); setErrors(p => ({ ...p, fullName: '' })); }}
                placeholder="John Doe"
                className={`w-full bg-slate-950 border rounded-xl py-3 pl-10 pr-4 text-slate-100 placeholder-slate-600 focus:outline-none transition ${
                  errors.fullName ? 'border-red-600 focus:border-red-500' : 'border-slate-800 focus:border-accentIndigo'
                }`}
              />
            </div>
            {errors.fullName && (
              <p className="text-red-400 text-[10px] font-bold flex items-center space-x-1">
                <AlertCircle className="h-3 w-3" /><span>{errors.fullName}</span>
              </p>
            )}
          </div>

          {/* Email */}
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-500" />
              <input
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setErrors(p => ({ ...p, email: '' })); }}
                placeholder="you@example.com"
                className={`w-full bg-slate-950 border rounded-xl py-3 pl-10 pr-4 text-slate-100 placeholder-slate-600 focus:outline-none transition ${
                  errors.email ? 'border-red-600 focus:border-red-500' : 'border-slate-800 focus:border-accentIndigo'
                }`}
              />
            </div>
            {errors.email && (
              <p className="text-red-400 text-[10px] font-bold flex items-center space-x-1">
                <AlertCircle className="h-3 w-3" /><span>{errors.email}</span>
              </p>
            )}
          </div>

          {/* Password */}
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Password</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-500" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => { setPassword(e.target.value); setErrors(p => ({ ...p, password: '' })); }}
                placeholder="Min 8 chars, mixed complexity"
                className={`w-full bg-slate-950 border rounded-xl py-3 pl-10 pr-12 text-slate-100 placeholder-slate-600 focus:outline-none transition ${
                  errors.password ? 'border-red-600 focus:border-red-500' : 'border-slate-800 focus:border-accentIndigo'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(v => !v)}
                className="absolute right-3.5 top-3.5 text-slate-500 hover:text-slate-300 transition"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {/* Password strength meter */}
            {password && (
              <div className="space-y-2 pt-1">
                <div className="h-1.5 w-full bg-slate-950 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${pwAnalysis.color}`}
                    style={{ width: pwAnalysis.width }}
                  />
                </div>
                <div className="flex justify-between items-center text-[9px]">
                  <span className={`font-black uppercase tracking-wider ${pwAnalysis.color.replace('bg-', 'text-')}`}>
                    {pwAnalysis.strength}
                  </span>
                  <span className="text-slate-600">{pwAnalysis.passed}/5 requirements met</span>
                </div>
                <div className="grid grid-cols-2 gap-y-1 gap-x-3">
                  <Req met={pwAnalysis.checks.length}    label="At least 8 characters" />
                  <Req met={pwAnalysis.checks.uppercase} label="Uppercase letter (A-Z)" />
                  <Req met={pwAnalysis.checks.lowercase} label="Lowercase letter (a-z)" />
                  <Req met={pwAnalysis.checks.number}    label="Number (0-9)" />
                  <Req met={pwAnalysis.checks.special}   label="Special character (!@#...)" />
                </div>
              </div>
            )}

            {errors.password && (
              <p className="text-red-400 text-[10px] font-bold flex items-center space-x-1">
                <AlertCircle className="h-3 w-3" /><span>{errors.password}</span>
              </p>
            )}
          </div>

          {/* Confirm Password */}
          <div className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Confirm Password</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-500" />
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => { setConfirmPassword(e.target.value); setErrors(p => ({ ...p, confirmPassword: '' })); }}
                placeholder="Re-enter password"
                className={`w-full bg-slate-950 border rounded-xl py-3 pl-10 pr-12 text-slate-100 placeholder-slate-600 focus:outline-none transition ${
                  errors.confirmPassword ? 'border-red-600 focus:border-red-500'
                  : confirmPassword && confirmPassword === password ? 'border-emerald-600'
                  : 'border-slate-800 focus:border-accentIndigo'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(v => !v)}
                className="absolute right-3.5 top-3.5 text-slate-500 hover:text-slate-300 transition"
                tabIndex={-1}
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
              {confirmPassword && confirmPassword === password && (
                <CheckCircle2 className="absolute right-10 top-3.5 h-4 w-4 text-emerald-400" />
              )}
            </div>
            {errors.confirmPassword && (
              <p className="text-red-400 text-[10px] font-bold flex items-center space-x-1">
                <AlertCircle className="h-3 w-3" /><span>{errors.confirmPassword}</span>
              </p>
            )}
          </div>

          {/* Role Selector */}
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Select Your Role</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                id="role-candidate"
                onClick={() => setRole('candidate')}
                className={`py-3 px-4 rounded-xl border flex items-center justify-center space-x-2 transition text-sm font-semibold ${
                  role === 'candidate'
                    ? 'bg-accentIndigo/10 border-accentIndigo text-accentIndigo'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:bg-slate-900'
                }`}
              >
                <Award className="h-4 w-4" />
                <span>Candidate</span>
              </button>
              <button
                type="button"
                id="role-recruiter"
                onClick={() => setRole('recruiter')}
                className={`py-3 px-4 rounded-xl border flex items-center justify-center space-x-2 transition text-sm font-semibold ${
                  role === 'recruiter'
                    ? 'bg-accentPink/10 border-accentPink text-accentPink'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:bg-slate-900'
                }`}
              >
                <Briefcase className="h-4 w-4" />
                <span>Recruiter</span>
              </button>
            </div>
          </div>

          {/* Terms & Privacy Checkboxes */}
          <div className="space-y-2">
            <label
              className={`flex items-start space-x-3 cursor-pointer group ${errors.terms ? 'opacity-100' : ''}`}
            >
              <div
                onClick={() => { setAgreedTerms(v => !v); setErrors(p => ({ ...p, terms: '' })); }}
                className={`mt-0.5 flex-shrink-0 h-4 w-4 rounded border-2 flex items-center justify-center transition ${
                  agreedTerms ? 'bg-accentIndigo border-accentIndigo' : 'border-slate-700 bg-slate-950'
                }`}
              >
                {agreedTerms && <CheckCircle2 className="h-3 w-3 text-white" />}
              </div>
              <span className="text-xs text-slate-400">
                I agree to the{' '}
                <span className="text-accentIndigo hover:underline cursor-pointer">Terms & Conditions</span>
              </span>
            </label>
            {errors.terms && (
              <p className="text-red-400 text-[10px] font-bold flex items-center space-x-1 pl-7">
                <AlertCircle className="h-3 w-3" /><span>{errors.terms}</span>
              </p>
            )}

            <label className="flex items-start space-x-3 cursor-pointer">
              <div
                onClick={() => { setAgreedPrivacy(v => !v); setErrors(p => ({ ...p, privacy: '' })); }}
                className={`mt-0.5 flex-shrink-0 h-4 w-4 rounded border-2 flex items-center justify-center transition ${
                  agreedPrivacy ? 'bg-accentIndigo border-accentIndigo' : 'border-slate-700 bg-slate-950'
                }`}
              >
                {agreedPrivacy && <CheckCircle2 className="h-3 w-3 text-white" />}
              </div>
              <span className="text-xs text-slate-400">
                I have read and accept the{' '}
                <span className="text-accentIndigo hover:underline cursor-pointer">Privacy Policy</span>
              </span>
            </label>
            {errors.privacy && (
              <p className="text-red-400 text-[10px] font-bold flex items-center space-x-1 pl-7">
                <AlertCircle className="h-3 w-3" /><span>{errors.privacy}</span>
              </p>
            )}
          </div>

          {/* Submit */}
          <button
            type="submit"
            id="register-submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-accentIndigo to-purple-600 font-bold text-white text-sm transition flex items-center justify-center space-x-2 shadow-neon disabled:opacity-50 hover:opacity-90"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Creating Account...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>Create SmartHire Account</span>
              </>
            )}
          </button>
        </form>

        <div className="text-center text-xs text-slate-500 pt-2">
          Already have an account?{' '}
          <Link to="/login" className="text-accentIndigo hover:underline font-semibold">
            Sign in here
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
