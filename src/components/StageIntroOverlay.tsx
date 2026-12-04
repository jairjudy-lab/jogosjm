import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { Play } from 'lucide-react';
import { StoreConfig } from '../types/game';
import { BrandLogo } from './BrandLogo';

interface StageIntroOverlayProps {
  config: StoreConfig;
  onEnterStage: () => void;
}

export const StageIntroOverlay: React.FC<StageIntroOverlayProps> = ({ config, onEnterStage }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        onEnterStage();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onEnterStage]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      className="fixed inset-0 z-50 bg-[#050507] flex flex-col items-center justify-center p-6 overflow-hidden"
    >
      {/* Sweeping Rock Stage Spotlights */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0.2, rotate: -14 }}
        animate={{ opacity: [0.35, 0.75, 0.45], rotate: [-14, 10, -8] }}
        transition={{ duration: 5.5, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }}
        className="pointer-events-none absolute -top-24 left-1/4 w-72 h-[140vh] origin-top"
        style={{
          background: 'linear-gradient(180deg, rgba(212,175,55,0.28) 0%, rgba(212,175,55,0.03) 65%, transparent 100%)',
          filter: 'blur(18px)',
        }}
      />
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0.2, rotate: 14 }}
        animate={{ opacity: [0.3, 0.7, 0.4], rotate: [14, -10, 12] }}
        transition={{ duration: 6.2, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }}
        className="pointer-events-none absolute -top-24 right-1/4 w-72 h-[140vh] origin-top"
        style={{
          background: 'linear-gradient(180deg, rgba(226,232,240,0.2) 0%, rgba(212,175,55,0.04) 65%, transparent 100%)',
          filter: 'blur(20px)',
        }}
      />

      {/* Metallic Stage Floor Reflection */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-44"
        style={{
          background: 'radial-gradient(ellipse 65% 70% at 50% 100%, rgba(212,175,55,0.2), transparent 75%)',
        }}
      />

      <div className="relative z-10 max-w-2xl w-full text-center space-y-7">
        <motion.div
          initial={{ scale: 0.88, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="flex justify-center"
        >
          <div className="p-4 rounded-2xl border border-[#D4AF37]/35 bg-[#0D0E12]/90 shadow-2xl">
            <BrandLogo logoUrl={config.logoUrl} storeName={config.storeName} size="lg" />
          </div>
        </motion.div>

        <motion.div
          initial={{ y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-3"
        >
          <p className="text-xs uppercase tracking-[0.28em] text-[#D4AF37] font-semibold">
            {config.storeName} Apresenta
          </p>
          <h1 className="font-display text-5xl sm:text-6xl font-bold tracking-tight text-white text-balance">
            JM DRUMS CHALLENGE
          </h1>
          <p className="text-base sm:text-xl text-zinc-300">
            {config.slogan}
          </p>
        </motion.div>

        <motion.div
          initial={{ y: 12, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.45, delay: 0.34 }}
          className="pt-2 flex flex-col items-center gap-3"
        >
          <button
            type="button"
            onClick={onEnterStage}
            className="px-8 py-4 rounded-xl bg-gradient-to-r from-[#B45309] via-[#D4AF37] to-[#FDE68A] text-[#08080A] font-bold text-sm sm:text-base flex items-center gap-2.5 shadow-lg hover:brightness-105 transition-all cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Entrar no Palco</span>
          </button>
          <span className="text-xs text-zinc-500">
            Pressione Enter ou Espaço para iniciar
          </span>
        </motion.div>
      </div>
    </motion.div>
  );
};
