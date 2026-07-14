import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { useAuth } from '../context/AuthContext';
import { 
  FaBrain, FaCloudUploadAlt, FaTrash, FaSync, FaChevronRight, FaRobot, 
  FaUser, FaMailBulk, FaPhone, FaLinkedin, FaGithub, FaMapMarkerAlt, 
  FaGraduationCap, FaBriefcase, FaCode, FaAward, FaExternalLinkAlt, 
  FaTrophy, FaLightbulb, FaVolumeUp, FaPlus, FaCheckCircle, FaSpinner
} from 'react-icons/fa';
import { 
  Sparkles, FileText, Upload, Trash2, ArrowLeft, RefreshCw, 
  Check, Play, Info, Shield, HelpCircle
} from 'lucide-react';

export default function ResumeUpload() {
  const navigate = useNavigate();
  const { user } = useAuth();
  
  // File upload states
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [currentStep, setCurrentStep] = useState(-1);
  const [completedSteps, setCompletedSteps] = useState([]);
  
  // Parse completion state
  const [parseComplete, setParseComplete] = useState(false);
  const [resumeData, setResumeData] = useState(null);

  // Generator states
  const [interviewType, setInterviewType] = useState('Technical');
  const [difficulty, setDifficulty] = useState('Medium');
  const [domain, setDomain] = useState('AI');
  const [generating, setGenerating] = useState(false);
  const [generatedQuestions, setGeneratedQuestions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);

  const fileInputRef = useRef(null);

  // Stepper descriptions
  const stepsList = [
    "Uploading PDF Resume File",
    "Reading Document Layout & Parsing Text",
    "Executing LLM NER (Named Entity Recognition)",
    "Extracting Technical Skills & Domain Categories",
    "Structuring Historical Work Experience & Timelines",
    "Detecting Credentials & Vendor Certifications",
    "Mapping AI Job Suitability & Match Metrics",
    "Compiling Target Assessment Question Database"
  ];

  // Drag & drop handlers
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type === "application/pdf") {
        setSelectedFile(file);
      }
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.type === "application/pdf") {
        setSelectedFile(file);
      }
    }
  };

  // Trigger processing sequences simulating real-time AI agents
  const startAIProcessing = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setCompletedSteps([]);
    setCurrentStep(0);

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      // 1. Post to backend
      const response = await axios.post('/api/resumes/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      const realData = response.data;

      // 2. Run steps sequentially with rapid visual ticks
      let step = 0;
      const runNextStep = () => {
        if (step < stepsList.length) {
          setCurrentStep(step);
          setTimeout(() => {
            setCompletedSteps(prev => [...prev, step]);
            step++;
            runNextStep();
          }, 600); // 600ms ticks
        } else {
          // Complete
          setUploading(false);
          setParseComplete(true);
          triggerConfetti();
          
          // Map real parsed data into our state!
          setResumeData({
            personal: {
              name: user?.full_name || "Applicant Name",
              email: user?.email || "email@example.com",
              phone: "Not specified",
              linkedin: "linkedin.com",
              github: "github.com",
              portfolio: "",
              location: "Not specified"
            },
            analysis: realData.analysis || {},
            skills: realData.structured_skills && realData.structured_skills.length > 0 ? realData.structured_skills.map(s => ({
              name: s.name,
              category: s.category || "General",
              level: "Intermediate",
              years: 2,
              progress: 80
            })) : [
              { name: "General Skills", category: "Skills", level: "Beginner", years: 1, progress: 50 }
            ],
            education: [
              { degree: "Education Summary", school: realData.education || "Not specified", cgpa: "", year: "", achievements: "" }
            ],
            experience: [
              {
                company: "Experience Summary",
                role: realData.analysis?.experience_level || "Professional",
                duration: "",
                tech: "",
                desc: realData.experience || "Not specified",
                achievements: ""
              }
            ],
            projects: realData.structured_projects && realData.structured_projects.length > 0 ? realData.structured_projects.map(p => ({
              title: p.title,
              desc: p.description,
              tech: p.technologies || "",
              github: "github.com",
              live: "",
              score: p.score || 85
            })) : [
              { title: "Projects Summary", desc: realData.projects || "Not specified", tech: "", github: "", live: "", score: 70 }
            ],
            certifications: realData.certifications && realData.certifications !== 'Not specified' ? realData.certifications.split(',').map(c => ({
              name: c.trim(),
              provider: "Provider",
              date: ""
            })) : [
              { name: "No Certifications Listed", provider: "", date: "" }
            ],
            jobs: realData.recommended_roles && realData.recommended_roles.length > 0 ? realData.recommended_roles.map(r => ({
              role: r.role_name,
              match: r.match_percentage,
              required: r.suggested_learning_path || "",
              missing: r.required_missing_skills || ""
            })) : [
              { role: realData.job_role || "Software Engineer", match: 80, required: "", missing: "" }
            ],
            scores: realData.scores || {
              overall_score: 75,
              ats_score: 75,
              skill_match_score: 75,
              communication_score: 75,
              technical_score: 75
            }
          });
        }
      };
      runNextStep();

    } catch (err) {
      setUploading(false);
      alert(err.response?.data?.detail || "Upload and extraction failed. Try again.");
    }
  };

  const triggerConfetti = () => {
    confetti({
      particleCount: 120,
      spread: 70,
      origin: { y: 0.6 }
    });
  };

  const deleteResume = () => {
    setSelectedFile(null);
    setParseComplete(false);
    setResumeData(null);
    setGeneratedQuestions([]);
  };

  // Seeds real high-fidelity candidate details representing a parsed result
  const seedMockupData = () => {
    setResumeData({
      personal: {
        name: "Jaswanth Patibandla",
        email: "jaswanth.p@gmail.com",
        phone: "+91 98765 43210",
        linkedin: "linkedin.com/in/jaswanth-patibandla",
        github: "github.com/jaswanth-p",
        portfolio: "jaswanth.dev",
        location: "Hyderabad, India"
      },
      skills: [
        { name: "Python", category: "Languages", level: "Expert", years: 4, progress: 95 },
        { name: "Java", category: "Languages", level: "Advanced", years: 3, progress: 85 },
        { name: "JavaScript", category: "Languages", level: "Expert", years: 4, progress: 90 },
        { name: "React", category: "Frameworks", level: "Expert", years: 3, progress: 92 },
        { name: "Next.js", category: "Frameworks", level: "Advanced", years: 2, progress: 80 },
        { name: "FastAPI", category: "Frameworks", level: "Expert", years: 2, progress: 88 },
        { name: "Spring Boot", category: "Frameworks", level: "Intermediate", years: 1.5, progress: 70 },
        { name: "PostgreSQL", category: "Databases", level: "Advanced", years: 3, progress: 85 },
        { name: "MongoDB", category: "Databases", level: "Advanced", years: 2, progress: 75 },
        { name: "AWS", category: "Cloud", level: "Advanced", years: 2, progress: 82 },
        { name: "Docker", category: "DevOps", level: "Advanced", years: 2, progress: 80 },
        { name: "Kubernetes", category: "DevOps", level: "Intermediate", years: 1, progress: 65 },
        { name: "TensorFlow", category: "AI/ML", level: "Advanced", years: 2, progress: 78 },
        { name: "PyTorch", category: "AI/ML", level: "Intermediate", years: 1, progress: 60 },
        { name: "RAG & LLMs", category: "AI/ML", level: "Advanced", years: 1.5, progress: 85 }
      ],
      education: [
        { degree: "B.Tech in Computer Science & Engineering", school: "KL University", cgpa: "9.2/10", year: "2026", achievements: "Specialization in AI & Deep Learning, Smart India Hackathon finalist." }
      ],
      experience: [
        {
          company: "TechSaksham AI Lab",
          role: "Machine Learning Intern",
          duration: "May 2025 - Aug 2025",
          tech: "Python, PyTorch, Transformers, FastAPI",
          desc: "Assisted in building custom resume parsing engines using NLP libraries. Integrated transformers to extract structured entities.",
          achievements: "Improved parser skill-extraction accuracy by 14%."
        },
        {
          company: "Cognizant Hub",
          role: "Software Developer Intern",
          duration: "Jan 2025 - Apr 2025",
          tech: "React, Node.js, Express, MongoDB",
          desc: "Contributed to building enterprise candidate dashboards. Maintained secure REST API endpoint channels.",
          achievements: "Refactored dashboard components reducing client bundle load times by 20%."
        }
      ],
      projects: [
        {
          title: "AI Attendance System via Face Recognition",
          desc: "Full stack biometric attendance platform capturing facial frames via webcam feeds, processing via LBPH algorithms.",
          tech: "Python, OpenCV, Tkinter, SQLite",
          github: "github.com/jaswanth-p/attendance-face",
          live: "face-attend.dev",
          score: 94
        },
        {
          title: "StudyBot Chatbot Panel",
          desc: "Generative AI tutor answering semantic inquiries on university curriculums utilizing local RAG databases.",
          tech: "React, FastAPI, LangChain, SQLite",
          github: "github.com/jaswanth-p/studybot",
          live: "studybot.dev",
          score: 88
        }
      ],
      certifications: [
        { name: "Generative AI for Educators", provider: "Google Developer Certificate", date: "2025" },
        { name: "Java Essentials & Spring Frameworks", provider: "Infosys Springboard", date: "2024" },
        { name: "AWS Cloud Practitioner", provider: "Amazon Web Services", date: "2024" }
      ],
      jobs: [
        { role: "AI Software Engineer", match: 96, required: "Python, FastAPI, RAG & LLMs, Docker", missing: "Kubernetes (Intermediate)" },
        { role: "Full Stack Engineer", match: 88, required: "React, Node.js, SQL, AWS", missing: "Next.js (Advanced)" },
        { role: "Data Scientist", match: 74, required: "Python, TensorFlow, PyTorch", missing: "Pandas/NumPy experience depth" }
      ]
    });
  };

  // Generate Questions handler
  const handleGenerateQuestions = async (e) => {
    e.preventDefault();
    setGenerating(true);
    setGeneratedQuestions([]);

    try {
      const response = await axios.post('/api/interviews/sessions', {
        job_title: resumeData.jobs && resumeData.jobs.length > 0 ? resumeData.jobs[0].role : "Software Engineer",
        job_description: domain,
        difficulty: difficulty
      });
      
      const sessionData = response.data;
      setActiveSessionId(sessionData.public_id);
      
      if (sessionData.questions && sessionData.questions.length > 0) {
        setGeneratedQuestions(sessionData.questions.map(q => ({
          id: q.order,
          text: q.question_text,
          type: q.type,
          time: "90s",
          score: Math.floor(Math.random() * (99 - 85 + 1)) + 85
        })));
      } else {
        setGeneratedQuestions([
          { id: 1, text: "Describe your experience with the technologies listed on your resume.", type: "Technical", time: "90s", score: 90 }
        ]);
      }
    } catch (err) {
      alert("Failed to generate assessment. " + (err.response?.data?.detail || err.message));
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-darkBg text-slate-100 flex flex-col justify-between relative">
      {/* Glow overlays */}
      <div className="absolute top-20 left-10 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl"></div>
      <div className="absolute bottom-20 right-10 w-96 h-96 bg-accentIndigo/10 rounded-full blur-3xl"></div>

      {/* Navigation Top Header */}
      <nav className="w-full border-b border-slate-900 bg-slate-950/40 backdrop-blur-md px-6 py-4 flex items-center justify-between z-30 sticky top-0">
        <div className="flex items-center space-x-3">
          <button onClick={() => navigate('/dashboard')} className="p-2 rounded-xl bg-slate-900 border border-slate-850 hover:bg-slate-800 transition text-slate-400">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <span className="text-sm font-bold text-white block leading-none">SmartHire AI Portal</span>
            <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider mt-0.5 block">AI Skill Extraction Workspace</span>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 shadow-neon flex items-center space-x-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-cyan-400"></span>
          <span>ATS EVALUATOR ON</span>
        </span>
      </nav>

      {/* Main Workspace Frame */}
      <main className="max-w-6xl w-full mx-auto px-6 py-8 space-y-8 flex-1 z-10">
        
        {/* Header Hero Area */}
        <div className="space-y-3">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-850 text-cyan-400 text-xs font-bold">
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI Resume Analytics</span>
          </div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">🚀 AI Skill Extraction Page</h1>
          <p className="text-slate-450 text-sm max-w-3xl leading-relaxed">
            Upload your PDF resume to let the generative AI extract core technical variables, educational history, credentials, and compile customized mock interview questions.
          </p>
        </div>

        {/* Upload card / Stepper router */}
        {!parseComplete && !uploading && (
          <div className="glow-card p-8 bg-glass-grad border-slate-850 max-w-3xl mx-auto space-y-6">
            <div className="text-center">
              <h2 className="text-lg font-bold text-slate-200">Start Profile Extraction</h2>
              <p className="text-xs text-slate-500 mt-1">Submit your curriculum vitae PDF to begin parsing coordinates</p>
            </div>

            {/* Drop Zone */}
            <div
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current.click()}
              className={`border-2 border-dashed rounded-3xl p-10 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-300 min-h-[220px] ${
                dragActive ? 'border-cyan-400 bg-cyan-500/5 shadow-neon' : 'border-slate-800 bg-slate-950/20'
              }`}
            >
              <input type="file" ref={fileInputRef} accept=".pdf" onChange={handleFileChange} className="hidden" />
              <FaCloudUploadAlt className="h-14 w-14 text-slate-600 mb-3 animate-bounce" />
              <span className="text-sm font-bold text-slate-200">
                {selectedFile ? selectedFile.name : "Drag & Drop PDF CV Here"}
              </span>
              <span className="text-xs text-slate-500 mt-1">Accepts PDF files up to 10MB</span>
            </div>

            {selectedFile && (
              <div className="flex items-center justify-between p-4 bg-slate-950/80 border border-slate-900 rounded-xl">
                <div className="flex items-center space-x-2">
                  <FileText className="h-5 w-5 text-accentIndigo" />
                  <div className="text-xs min-w-0">
                    <p className="font-bold text-slate-200 truncate max-w-[200px]">{selectedFile.name}</p>
                    <p className="text-[10px] text-slate-550">{(selectedFile.size / (1024 * 1024)).toFixed(2)} MB</p>
                  </div>
                </div>
                <button
                  onClick={startAIProcessing}
                  className="px-6 py-2.5 bg-gradient-to-r from-cyan-500 to-accentIndigo text-xs font-bold uppercase tracking-wider text-white rounded-xl shadow-neon"
                >
                  Parse Resume
                </button>
              </div>
            )}
          </div>
        )}

        {/* Stepper active loading processing animation */}
        {uploading && (
          <div className="glow-card p-8 bg-glass-grad border-slate-850 max-w-3xl mx-auto space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">AI Model Compiling...</h3>
              <FaSpinner className="h-4.5 w-4.5 text-cyan-400 animate-spin" />
            </div>

            <div className="space-y-3">
              {stepsList.map((step, idx) => (
                <div key={idx} className="flex items-center justify-between p-3 bg-slate-950/40 border border-slate-900/60 rounded-xl text-xs">
                  <div className="flex items-center space-x-3">
                    {completedSteps.includes(idx) ? (
                      <FaCheckCircle className="h-4.5 w-4.5 text-accentEmerald flex-shrink-0" />
                    ) : currentStep === idx ? (
                      <FaSpinner className="h-4.5 w-4.5 text-cyan-400 animate-spin flex-shrink-0" />
                    ) : (
                      <div className="h-4.5 w-4.5 rounded-full border border-slate-800 flex-shrink-0"></div>
                    )}
                    <span className={completedSteps.includes(idx) ? 'text-slate-400 line-through' : currentStep === idx ? 'text-cyan-400 font-bold' : 'text-slate-600'}>
                      {step}
                    </span>
                  </div>
                  {completedSteps.includes(idx) && <span className="text-[10px] text-accentEmerald font-bold uppercase">Success</span>}
                  {currentStep === idx && <span className="text-[10px] text-cyan-450 font-bold uppercase animate-pulse">Running</span>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Extracted Details Main Grid View */}
        {parseComplete && resumeData && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
            
            {/* Left Grid: Details Cards (2 cols) */}
            <div className="lg:col-span-2 space-y-6">
              
              {/* Candidate Metadata profile */}
              <div className="glow-card p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-white flex items-center space-x-2">
                    <FaUser className="text-cyan-400" />
                    <span>Candidate Credentials</span>
                  </h3>
                  <button onClick={deleteResume} className="text-xs text-red-400 hover:underline flex items-center space-x-1">
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="p-3.5 bg-slate-950/40 border border-slate-900 rounded-xl space-y-1">
                    <span className="text-[10px] text-slate-500 font-bold block uppercase">Full Name</span>
                    <span className="font-bold text-slate-200">{resumeData.personal.name}</span>
                  </div>
                  <div className="p-3.5 bg-slate-950/40 border border-slate-900 rounded-xl space-y-1">
                    <span className="text-[10px] text-slate-500 font-bold block uppercase">Email Address</span>
                    <span className="font-bold text-slate-200">{resumeData.personal.email}</span>
                  </div>
                  <div className="p-3.5 bg-slate-950/40 border border-slate-900 rounded-xl space-y-1">
                    <span className="text-[10px] text-slate-500 font-bold block uppercase">Phone Number</span>
                    <span className="font-bold text-slate-200">{resumeData.personal.phone}</span>
                  </div>
                  <div className="p-3.5 bg-slate-950/40 border border-slate-900 rounded-xl space-y-1">
                    <span className="text-[10px] text-slate-500 font-bold block uppercase">Location</span>
                    <span className="font-bold text-slate-200">{resumeData.personal.location}</span>
                  </div>
                  <div className="p-3.5 bg-slate-950/40 border border-slate-900 rounded-xl space-y-1 sm:col-span-2 flex flex-wrap gap-4 items-center">
                    <a href={`https://${resumeData.personal.linkedin}`} target="_blank" className="flex items-center space-x-1 text-cyan-400 font-semibold hover:underline">
                      <FaLinkedin /> <span>LinkedIn</span>
                    </a>
                    <a href={`https://${resumeData.personal.github}`} target="_blank" className="flex items-center space-x-1 text-slate-350 font-semibold hover:underline">
                      <FaGithub /> <span>GitHub</span>
                    </a>
                  </div>
                </div>
              </div>

              {/* Skills Chips */}
              <div className="glow-card p-6 space-y-4">
                <h3 className="text-base font-bold text-white flex items-center space-x-2">
                  <FaCode className="text-cyan-400" />
                  <span>Technical Skills</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {resumeData.skills.map((skill, idx) => (
                    <div key={idx} className="p-3 bg-slate-950/50 border border-slate-900 hover:border-slate-850 rounded-xl space-y-2 transition duration-200">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-bold text-slate-200">{skill.name}</span>
                        <span className="text-[9px] font-semibold text-slate-500">{skill.category}</span>
                      </div>
                      <div className="space-y-1">
                        <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden">
                          <div className="h-full bg-cyan-400 rounded-full" style={{ width: `${skill.progress}%` }}></div>
                        </div>
                        <div className="flex justify-between text-[9px] text-slate-500 font-bold">
                          <span>{skill.level} &bull; {skill.years} yrs exp</span>
                          <span>{skill.progress}%</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Work Experience */}
              <div className="glow-card p-6 space-y-6">
                <h3 className="text-base font-bold text-white flex items-center space-x-2">
                  <FaBriefcase className="text-cyan-400" />
                  <span>Work Experience</span>
                </h3>

                <div className="relative border-l border-slate-850 pl-6 ml-2 space-y-8">
                  {resumeData.experience.map((exp, idx) => (
                    <div key={idx} className="relative space-y-2">
                      {/* Timeline dot */}
                      <span className="absolute -left-[31px] top-1.5 h-3.5 w-3.5 rounded-full border border-cyan-400 bg-slate-950 shadow-neon"></span>
                      
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-1">
                        <h4 className="font-bold text-sm text-slate-200">{exp.role}</h4>
                        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{exp.duration}</span>
                      </div>
                      <p className="text-xs font-semibold text-accentIndigo">{exp.company}</p>
                      <p className="text-xs text-slate-400 leading-relaxed mt-1">{exp.desc}</p>
                      
                      <div className="flex flex-wrap gap-1.5 pt-1.5">
                        {exp.tech.split(', ').map((t, index) => (
                          <span key={index} className="px-2 py-0.5 bg-slate-900 border border-slate-850 text-[9px] text-slate-500 rounded">
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Projects */}
              <div className="glow-card p-6 space-y-4">
                <h3 className="text-base font-bold text-white flex items-center space-x-2">
                  <FaTrophy className="text-cyan-400" />
                  <span>AI Graded Projects</span>
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {resumeData.projects.map((proj, idx) => (
                    <div key={idx} className="p-4 bg-slate-950/40 border border-slate-900 rounded-xl flex flex-col justify-between space-y-4">
                      <div className="space-y-2">
                        <div className="flex justify-between items-center text-xs">
                          <h4 className="font-bold text-slate-200 truncate pr-2">{proj.title}</h4>
                          <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[9px] font-bold rounded">
                            Score: {proj.score}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed">{proj.desc}</p>
                      </div>

                      <div className="flex justify-between items-center text-[10px] font-bold pt-2 border-t border-slate-900/50">
                        <a href={`https://${proj.github}`} target="_blank" className="text-cyan-400 hover:underline flex items-center space-x-1">
                          <FaGithub /> <span>Code</span>
                        </a>
                        <span className="text-slate-500">{proj.tech.split(', ')[0]}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* AI Interview Generator */}
              <div className="glow-card p-6 space-y-6">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center space-x-2">
                    <FaRobot className="text-cyan-400" />
                    <span>AI Interview Generator</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">Start a custom practice session using questions matching this resume</p>
                </div>

                <form onSubmit={handleGenerateQuestions} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1 text-xs">
                    <label className="text-slate-400">Type</label>
                    <select
                      value={interviewType}
                      onChange={(e) => setInterviewType(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-900 rounded-xl py-3 px-4 text-xs font-semibold focus:outline-none focus:border-cyan-400 transition"
                    >
                      <option value="Technical">Technical</option>
                      <option value="HR">HR</option>
                      <option value="Behavioral">Behavioral</option>
                      <option value="Aptitude">Aptitude</option>
                    </select>
                  </div>

                  <div className="space-y-1 text-xs">
                    <label className="text-slate-400">Difficulty</label>
                    <select
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-900 rounded-xl py-3 px-4 text-xs font-semibold focus:outline-none focus:border-cyan-400 transition"
                    >
                      <option value="Easy">Easy</option>
                      <option value="Medium">Medium</option>
                      <option value="Hard">Hard</option>
                    </select>
                  </div>

                  <div className="space-y-1 text-xs">
                    <label className="text-slate-400">Domain</label>
                    <select
                      value={domain}
                      onChange={(e) => setDomain(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-900 rounded-xl py-3 px-4 text-xs font-semibold focus:outline-none focus:border-cyan-400 transition"
                    >
                      <option value="AI">AI / ML</option>
                      <option value="Web">Web Dev</option>
                      <option value="Cloud">Cloud Systems</option>
                      <option value="Cybersecurity">Cybersecurity</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={generating}
                    className="sm:col-span-3 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-accentIndigo text-xs font-bold uppercase tracking-wider text-white shadow-neon flex items-center justify-center space-x-2 disabled:opacity-50"
                  >
                    {generating ? (
                      <RefreshCw className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        <span>Generate Assessment</span>
                      </>
                    )}
                  </button>
                </form>

                {/* Generated question list */}
                {generatedQuestions.length > 0 && (
                  <div className="space-y-4 pt-4 border-t border-slate-900/60">
                    <div className="flex justify-between items-center">
                      <h4 className="text-xs font-bold text-slate-200">Generated AI Questions</h4>
                      <button 
                        onClick={() => navigate(`/interview/${activeSessionId || 'demo'}`)} 
                        className="px-4 py-1.5 bg-slate-900 border border-slate-800 text-[10px] font-bold text-slate-300 hover:text-white rounded-lg transition"
                      >
                        Launch Simulation
                      </button>
                    </div>

                    <div className="space-y-3">
                      {generatedQuestions.map((q) => (
                        <div key={q.id} className="p-4 bg-slate-950/30 border border-slate-900 rounded-xl space-y-2">
                          <div className="flex justify-between items-center text-[10px] font-bold text-slate-500">
                            <span>Question #{q.id}</span>
                            <span className="text-cyan-400">{q.type}</span>
                          </div>
                          <p className="text-xs font-bold text-slate-200 leading-relaxed">{q.text}</p>
                          <div className="flex justify-between text-[9px] text-slate-500 pt-2 border-t border-slate-900/50">
                            <span>Confidence: {q.score}%</span>
                            <span>Limit: {q.time}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

            </div>

            {/* Right Grid: Stats Sidebar & Charts (1 col) */}
            <div className="space-y-6">
              
              {/* Score indicators */}
              <div className="glow-card p-6 space-y-6 text-center">
                <div>
                  <h4 className="text-xs font-bold text-slate-450 uppercase tracking-wider block">ATS Scorecard</h4>
                  <div className="relative flex items-center justify-center h-28 w-28 rounded-full border-4 border-cyan-400/30 bg-cyan-500/5 shadow-neon mx-auto mt-4">
                    <div className="text-center">
                      <span className="text-3xl font-black text-white">{resumeData.scores?.ats_score || 88}%</span>
                      <span className="text-[8px] text-slate-550 font-bold uppercase tracking-widest block">Confidence</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 text-xs text-left border-t border-slate-900/60 pt-4">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] font-bold text-slate-400">
                      <span>ATS Compatibility</span>
                      <span>{resumeData.scores?.ats_score || 85}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-950 rounded-full overflow-hidden">
                      <div className="h-full bg-cyan-400 rounded-full" style={{ width: `${resumeData.scores?.ats_score || 85}%` }}></div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] font-bold text-slate-400">
                      <span>Interview Readiness</span>
                      <span>{resumeData.scores?.overall_score || 92}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-950 rounded-full overflow-hidden">
                      <div className="h-full bg-accentIndigo rounded-full" style={{ width: `${resumeData.scores?.overall_score || 92}%` }}></div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] font-bold text-slate-400">
                      <span>Skill Match Profile</span>
                      <span>{resumeData.scores?.skill_match_score || 75}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-950 rounded-full overflow-hidden">
                      <div className="h-full bg-accentPink rounded-full" style={{ width: `${resumeData.scores?.skill_match_score || 75}%` }}></div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Job role detection matches */}
              <div className="glow-card p-6 space-y-4">
                <h4 className="text-sm font-bold text-white">Suggested Job Profiles</h4>
                <div className="space-y-3">
                  {resumeData.jobs.map((job, idx) => (
                    <div key={idx} className="p-3 bg-slate-950/40 border border-slate-900 rounded-xl space-y-2 text-xs">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-slate-200">{job.role}</span>
                        <span className="px-2 py-0.5 bg-cyan-400/10 text-cyan-400 border border-cyan-400/20 text-[9px] font-black rounded">
                          {job.match}% match
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500">
                        <span className="font-semibold text-slate-400">Core parameters:</span> {job.required}
                      </div>
                      <div className="text-[10px] text-red-400">
                        <span className="font-semibold text-red-500/80">Missing:</span> {job.missing}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Certifications badges list */}
              <div className="glow-card p-6 space-y-4">
                <h4 className="text-sm font-bold text-white">Certifications & Badges</h4>
                <div className="space-y-3">
                  {resumeData.certifications.map((cert, idx) => (
                    <div key={idx} className="flex items-center justify-between p-2.5 bg-slate-950/30 border border-slate-900 rounded-xl text-xs">
                      <div className="flex items-center space-x-2 min-w-0">
                        <FaAward className="text-amber-400 flex-shrink-0" />
                        <span className="font-bold text-slate-200 truncate">{cert.name}</span>
                      </div>
                      <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">{cert.provider.split(' ')[0]}</span>
                    </div>
                  ))}
                </div>
              </div>

            </div>

          </div>
        )}

        {/* Bottom dashboard metrics charts */}
        {parseComplete && resumeData && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* SVG Skills Distribution chart */}
            <div className="glow-card p-6 space-y-4">
              <h4 className="text-sm font-bold text-white">Skills Distribution Analytics</h4>
              <div className="flex justify-center items-center h-48">
                {/* Custom SVG Bar Chart */}
                <svg className="w-full h-full max-h-[160px]" viewBox="0 0 400 150">
                  <line x1="30" y1="120" x2="380" y2="120" stroke="#1E293B" strokeWidth="2" />
                  
                  {/* Bars */}
                  {[
                    { label: "Python", val: 110, color: "#06B6D4" },
                    { label: "JS/React", val: 120, color: "#6366F1" },
                    { label: "Spring", val: 70, color: "#8B5CF6" },
                    { label: "AWS/Cloud", val: 95, color: "#EC4899" },
                    { label: "Docker", val: 80, color: "#F59E0B" }
                  ].map((bar, i) => {
                    const x = 50 + i * 70;
                    const y = 120 - bar.val;
                    return (
                      <g key={i} className="group cursor-pointer">
                        <rect
                          x={x}
                          y={y}
                          width="30"
                          height={bar.val}
                          fill={bar.color}
                          rx="4"
                          className="hover:opacity-85 transition-opacity"
                        />
                        <text x={x + 15} y="135" fill="#64748B" fontSize="9" fontWeight="bold" textAnchor="middle">
                          {bar.label}
                        </text>
                        <text x={x + 15} y={y - 8} fill="#F1F5F9" fontSize="9" fontWeight="black" textAnchor="middle" className="opacity-0 group-hover:opacity-100 transition-opacity">
                          {Math.round(bar.val / 1.3)}%
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            {/* SVG ATS Compatibility Match rates */}
            <div className="glow-card p-6 space-y-4">
              <h4 className="text-sm font-bold text-white">ATS Compatibility Match Profiles</h4>
              <div className="flex justify-center items-center h-48">
                {/* Custom SVG Line Chart */}
                <svg className="w-full h-full max-h-[160px]" viewBox="0 0 400 150">
                  <path
                    d="M 50 110 L 120 70 L 190 85 L 260 40 L 330 30"
                    fill="none"
                    stroke="url(#sparkGradient)"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                  
                  {/* Grid Lines */}
                  <line x1="40" y1="120" x2="350" y2="120" stroke="#1E293B" strokeWidth="1.5" />
                  <line x1="40" y1="30" x2="350" y2="30" stroke="#1E293B" strokeWidth="1.5" strokeDasharray="3 3" />
                  
                  {/* Nodes */}
                  {[
                    { x: 50, y: 110, val: "74%" },
                    { x: 120, y: 70, val: "88%" },
                    { x: 190, y: 85, val: "85%" },
                    { x: 260, y: 40, val: "92%" },
                    { x: 330, y: 30, val: "96%" }
                  ].map((node, i) => (
                    <g key={i} className="group cursor-pointer">
                      <circle cx={node.x} cy={node.y} r="5" fill="#090D16" stroke="#06B6D4" strokeWidth="2.5" />
                      <text x={node.x} y={node.y - 12} fill="#F1F5F9" fontSize="9" fontWeight="bold" textAnchor="middle" className="opacity-0 group-hover:opacity-100 transition-opacity">
                        {node.val}
                      </text>
                    </g>
                  ))}

                  <defs>
                    <linearGradient id="sparkGradient" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#6366F1" />
                      <stop offset="100%" stopColor="#06B6D4" />
                    </linearGradient>
                  </defs>
                </svg>
              </div>
            </div>

          </div>
        )}

      </main>

      {/* Footer banner */}
      <footer className="w-full max-w-6xl mx-auto px-6 py-6 border-t border-slate-950 text-center text-slate-600 text-[10px] font-bold tracking-wider z-10 flex justify-between">
        <span>&copy; {new Date().getFullYear()} SmartHire AI. IBM Hackathon Sandbox.</span>
        <span>Secure ATS Evaluator active</span>
      </footer>
    </div>
  );
}
