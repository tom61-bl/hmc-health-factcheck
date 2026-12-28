import { motion } from 'framer-motion';
import type { MascotMood } from '../types/factcheck';

interface MascotCoachProps {
  mood: MascotMood;
  message: string;
  compact?: boolean;
}

const MOOD_META: Record<
  MascotMood,
  { badge: string; accent: string; softBg: string; border: string; emoji: string }
> = {
  welcome: {
    badge: '护小青 · 亲情嘴替',
    accent: '#0B5AA2',
    softBg: '#EEF6FC',
    border: '#BFDBFE',
    emoji: '🌿',
  },
  checking: {
    badge: '翻资料核对中',
    accent: '#0B5AA2',
    softBg: '#EEF6FC',
    border: '#BFDBFE',
    emoji: '🔍',
  },
  thinking: {
    badge: '边查边写',
    accent: '#B45309',
    softBg: '#FFFBEB',
    border: '#FDE68A',
    emoji: '💡',
  },
  rumor: {
    badge: '快拦住爸妈！',
    accent: '#D92D20',
    softBg: '#FEF2F2',
    border: '#FECACA',
    emoji: '🚨',
  },
  science: {
    badge: '这次转对啦！',
    accent: '#0B5AA2',
    softBg: '#EEF6FC',
    border: '#BFDBFE',
    emoji: '👍',
  },
  affectionate: {
    badge: '软萌劝导版',
    accent: '#0B5AA2',
    softBg: '#EEF6FC',
    border: '#BFDBFE',
    emoji: '❤️',
  },
  nursing: {
    badge: '摆事实讲道理',
    accent: '#063B70',
    softBg: '#EEF6FC',
    border: '#BFDBFE',
    emoji: '🩺',
  },
  metaphor: {
    badge: '打个比方更好懂',
    accent: '#0B5AA2',
    softBg: '#EEF6FC',
    border: '#BFDBFE',
    emoji: '✨',
  },
  celebrate: {
    badge: '搞定，发群去吧！',
    accent: '#15803D',
    softBg: '#F0FDF4',
    border: '#BBF7D0',
    emoji: '🏆',
  },
};

export function MascotAvatar({
  mood,
  size = 56,
  framed = true,
}: {
  mood: MascotMood;
  size?: number;
  framed?: boolean;
}) {
  return (
    <motion.div
      key={mood}
      initial={{ scale: 0.86, opacity: 0.6 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 360, damping: 22 }}
      className={`relative flex shrink-0 items-center justify-center overflow-hidden ${
        framed ? 'rounded-2xl bg-white p-0.5 shadow-2xs ring-1 ring-[#E2E8F0]' : ''
      }`}
      style={{ width: size, height: size }}
    >
      <img
        src={`./assets/mascot/${mood}.png`}
        alt={`护小青吉祥物-${mood}`}
        className="h-full w-full object-contain drop-shadow-xs select-none"
        draggable={false}
      />
    </motion.div>
  );
}

export function MascotCoach({ mood, message, compact = false }: MascotCoachProps) {
  const meta = MOOD_META[mood];

  return (
    <div
      className={`flex items-center gap-3 rounded-2xl border theme-surface-transition ${
        compact ? 'px-3 py-2' : 'px-3.5 py-2.5 sm:px-4 sm:py-3'
      }`}
      style={{
        backgroundColor: meta.softBg,
        borderColor: meta.border,
      }}
    >
      <MascotAvatar mood={mood} size={compact ? 48 : 64} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span
            className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-extrabold shadow-2xs"
            style={{ color: meta.accent }}
          >
            <span>{meta.emoji}</span>
            <span>{meta.badge}</span>
          </span>
        </div>
        <p className="mt-1 text-xs leading-relaxed font-semibold text-[#1E293B] sm:text-[13px]">
          {message}
        </p>
      </div>
    </div>
  );
}
