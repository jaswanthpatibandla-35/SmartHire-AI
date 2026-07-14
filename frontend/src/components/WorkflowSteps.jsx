import React from 'react';
import { motion } from 'framer-motion';
import { FaCloudUploadAlt, FaBrain, FaRegEye, FaCogs, FaUserTie, FaCheckCircle, FaFileInvoice } from 'react-icons/fa';
import { ChevronRight, ChevronDown } from 'lucide-react';

export default function WorkflowSteps() {
  const steps = [
    { title: "Resume Upload", desc: "PDF Profile Upload", icon: FaCloudUploadAlt, color: "from-blue-500 to-cyan-400" },
    { title: "Skill Extraction", desc: "AI Entity Indexing", icon: FaCogs, color: "from-cyan-400 to-emerald-450" },
    { title: "AI Analysis", desc: "Profile Validation", icon: FaBrain, color: "from-purple-500 to-indigo-500" },
    { title: "Question Generation", desc: "Custom Interview Setup", icon: FaRegEye, color: "from-pink-500 to-red-400" },
    { title: "Interview Session", desc: "Simulated Chamber", icon: FaUserTie, color: "from-amber-500 to-orange-400" },
    { title: "AI Evaluation", desc: "Rubrics Grading", icon: FaCheckCircle, color: "from-emerald-400 to-teal-500" },
    { title: "Final Report", desc: "Actionable Feedback", icon: FaFileInvoice, color: "from-indigo-500 to-purple-650" }
  ];

  return (
    <div className="glow-card p-6 bg-glass-grad border-slate-850 space-y-6">
      <div>
        <h3 className="text-base font-bold text-white">Chamber Orchestration Workflow</h3>
        <p className="text-xs text-slate-500 mt-0.5">Understand the background pipeline running during mock assessments</p>
      </div>

      {/* Desktop view */}
      <div className="hidden lg:flex items-center justify-between w-full relative">
        {steps.map((step, idx) => {
          const Icon = step.icon;
          return (
            <React.Fragment key={idx}>
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.3, delay: idx * 0.05 }}
                className="flex flex-col items-center text-center space-y-2.5 flex-1 relative z-10 group"
              >
                <div className={`h-11 w-11 rounded-xl bg-gradient-to-tr ${step.color} flex items-center justify-center text-white shadow-neon group-hover:scale-110 transition duration-300`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-200 group-hover:text-accentIndigo transition">{step.title}</h4>
                  <p className="text-[9px] text-slate-500 mt-0.5">{step.desc}</p>
                </div>
              </motion.div>

              {idx < steps.length - 1 && (
                <motion.div 
                  animate={{ x: [0, 5, 0] }}
                  transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                  className="mx-1 text-slate-700 flex-shrink-0"
                >
                  <ChevronRight className="h-4 w-4" />
                </motion.div>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Mobile view */}
      <div className="flex lg:hidden flex-col space-y-4">
        {steps.map((step, idx) => {
          const Icon = step.icon;
          return (
            <React.Fragment key={idx}>
              <div className="flex items-center space-x-4 p-3 bg-slate-950/20 border border-slate-900/60 rounded-xl">
                <div className={`h-9 w-9 rounded-lg bg-gradient-to-tr ${step.color} flex items-center justify-center text-white flex-shrink-0 shadow-neon`}>
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-200">{step.title}</h4>
                  <p className="text-[9px] text-slate-500">{step.desc}</p>
                </div>
              </div>
              {idx < steps.length - 1 && (
                <div className="text-slate-700 self-center py-1">
                  <ChevronDown className="h-4 w-4" />
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>

    </div>
  );
}
