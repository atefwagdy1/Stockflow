import React from 'react';
import { Zap } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  animate?: boolean;
  stacked?: boolean;
}

export default function Logo({ className, size = 'md', showText = true, animate = true, stacked = false }: LogoProps) {
  const sizes = {
    sm: {
      container: 'w-8 h-8 rounded-lg',
      icon: 'w-4 h-4',
      text: 'text-xl',
      subtext: 'text-[0.4rem] tracking-[0.15em]',
      gap: 'gap-2'
    },
    md: {
      container: 'w-10 h-10 rounded-xl',
      icon: 'w-5 h-5',
      text: 'text-2xl',
      subtext: 'text-[0.5rem] tracking-[0.2em]',
      gap: 'gap-3'
    },
    lg: {
      container: 'w-20 h-20 rounded-3xl',
      icon: 'w-10 h-10',
      text: 'text-4xl',
      subtext: 'text-[0.6rem] tracking-[0.25em]',
      gap: 'gap-4'
    },
    xl: {
      container: 'w-32 h-32 rounded-[2.5rem]',
      icon: 'w-16 h-16',
      text: 'text-5xl md:text-6xl',
      subtext: 'text-xs md:text-sm tracking-[0.3em]',
      gap: 'gap-6'
    }
  };

  const currentSize = sizes[size];

  const LogoIcon = () => (
    <motion.div
      animate={animate ? { 
        y: [0, -4, 0],
      } : {}}
      transition={animate ? {
        duration: 4,
        repeat: Infinity,
        ease: "easeInOut"
      } : {}}
      className={cn(
        "relative flex items-center justify-center shadow-2xl shadow-indigo-500/20",
        "bg-gradient-to-br from-[#8B5CF6] via-[#3B82F6] to-[#2DD4BF]",
        currentSize.container
      )}
    >
      {/* Inner glow */}
      <div className="absolute inset-0 rounded-[inherit] bg-gradient-to-tr from-white/0 via-white/10 to-white/30 pointer-events-none" />
      
      <motion.div
        animate={animate ? {
          scale: [1, 1.05, 1],
          filter: ['brightness(1)', 'brightness(1.2)', 'brightness(1)']
        } : {}}
        transition={animate ? {
          duration: 2,
          repeat: Infinity,
          ease: "easeInOut"
        } : {}}
      >
        <Zap 
          className={cn(
            "text-transparent fill-[#F97316] stroke-[#FB923C] stroke-[1.5]",
            currentSize.icon
          )} 
          style={{
            filter: 'drop-shadow(0px 2px 4px rgba(249, 115, 22, 0.4))'
          }}
        />
      </motion.div>
    </motion.div>
  );

  if (!showText) {
    return <LogoIcon />;
  }

  return (
    <div className={cn(
      "flex", 
      stacked ? "flex-col items-center text-center" : "items-center", 
      currentSize.gap, 
      className
    )}>
      <LogoIcon />
      <div className={cn("flex flex-col", stacked ? "items-center" : "justify-center")}>
        <span className={cn("font-black tracking-tight text-white leading-none", currentSize.text)}>
          STOCKFLOW
        </span>
        <span className={cn("text-gray-400 font-medium uppercase mt-2", currentSize.subtext)}>
          Inventory Management
        </span>
      </div>
    </div>
  );
}
