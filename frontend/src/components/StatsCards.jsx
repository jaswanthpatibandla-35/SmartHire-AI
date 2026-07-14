import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { FaGraduationCap, FaHourglassHalf, FaAward, FaLaptopCode, FaCheckDouble } from 'react-icons/fa';

// Animated counter hook/subcomponent
const AnimatedCounter = ({ targetValue, duration = 1500, suffix = "" }) => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let start = 0;
    const end = parseInt(targetValue, 10);
    if (start === end) {
      setCount(end);
      return;
    }

    const stepTime = Math.abs(Math.floor(duration / end));
    const timer = setInterval(() => {
      start += 1;
      setCount(start);
      if (start >= end) {
        clearInterval(timer);
        setCount(end);
      }
    }, Math.max(stepTime, 10));

    return () => clearInterval(timer);
  }, [targetValue, duration]);

  return <span>{count}{suffix}</span>;
};

export default function StatsCards({ stats }) {
  const cardData = [
    {
      title: "Total Mock Panels",
      value: stats.totalInterviews || 0,
      suffix: "",
      icon: FaCheckDouble,
      color: "from-blue-500 to-cyan-400 animate-pulse",
      glow: "rgba(59, 130, 246, 0.4)"
    },
    {
      title: "Average Score",
      value: stats.avgScore || 0,
      suffix: "%",
      icon: FaAward,
      color: "from-purple-500 to-pink-500",
      glow: "rgba(236, 72, 153, 0.4)"
    },
    {
      title: "Skills Detected",
      value: stats.skillsCount || 0,
      suffix: " Techs",
      icon: FaLaptopCode,
      color: "from-cyan-400 to-emerald-450",
      glow: "rgba(16, 185, 129, 0.4)"
    },
    {
      title: "Confidence Rating",
      value: stats.confidence || 0,
      suffix: "%",
      icon: FaGraduationCap,
      color: "from-indigo-500 to-purple-500",
      glow: "rgba(139, 92, 246, 0.4)"
    },
    {
      title: "Completion Ratio",
      value: stats.completionRate || 0,
      suffix: "%",
      icon: FaHourglassHalf,
      color: "from-amber-500 to-orange-500",
      glow: "rgba(245, 158, 11, 0.4)"
    }
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
      {cardData.map((card, idx) => {
        const Icon = card.icon;
        return (
          <motion.div
            key={idx}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: idx * 0.05 }}
            whileHover={{ 
              y: -5,
              borderColor: 'rgba(99, 102, 241, 0.4)',
              boxShadow: `0 10px 30px -5px ${card.glow}`
            }}
            className="p-5 rounded-2xl bg-darkCard/40 border border-slate-900 backdrop-blur-md transition-all duration-300 relative group overflow-hidden"
          >
            {/* Background spotlight hover effect */}
            <div className="absolute inset-0 bg-gradient-to-br from-white/[0.03] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>

            <div className="flex justify-between items-start">
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">{card.title}</span>
              <div className={`h-8 w-8 rounded-lg bg-gradient-to-tr ${card.color} flex items-center justify-center text-white shadow-neon`}>
                <Icon className="h-4 w-4" />
              </div>
            </div>

            <div className="mt-4">
              <h3 className="text-3xl font-black text-white tracking-tight">
                {card.value > 0 ? (
                  <AnimatedCounter targetValue={card.value} suffix={card.suffix} />
                ) : (
                  <span>0{card.suffix}</span>
                )}
              </h3>
              <p className="text-[10px] text-slate-500 font-semibold mt-1">Real-time telemetry</p>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
