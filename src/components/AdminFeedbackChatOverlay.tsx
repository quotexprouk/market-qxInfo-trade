import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  BadgeCheck,
  Bell,
  BellOff,
  Camera,
  Check,
  CheckCircle2,
  Crown,
  ExternalLink,
  MapPin,
  MessageSquareText,
  Mic,
  MoreHorizontal,
  Pause,
  Phone,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Sticker,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import {
  ADMIN_FEEDBACK_RULES_PENDING_CODE,
  AdminFeedbackChatRecord,
  AdminFeedbackMessageRecord,
  cleanupExpiredSupportRecordsIfDue,
  getMyAdminFeedbackProfileOnce,
  isFirestorePermissionDenied,
  markAdminFeedbackReadByAdmin,
  markAdminFeedbackReadByOwner,
  saveAdminFeedbackProfile,
  sendAdminFeedbackMessage,
  setAdminFeedbackTyping,
  subscribeAdminFeedbackMessages,
  subscribeAllAdminFeedbackChats,
  subscribeMyAdminFeedbackChat,
} from '../firebase';
import { useChatSleepMode } from '../utils/useChatSleepMode';

const TYPING_FRESH_MS = 5000;
const TYPING_PING_INTERVAL_MS = 2500;

const TELEGRAM_LINK = 'https://t.me/Trader_rifat_132';
const COMMUNITY_LINK = 'https://tinyurl.com/joining-web';
const DEAL_LINK = 'https://wa.me/8801321049544?s=p';
const WEB_LINK = 'https://tinyurl.com/portfolio-webfx';
const MAX_IMAGE_RAW_BYTES = 1 * 1024 * 1024; // 1 MB max
const MAX_VOICE_SEC = 10; // 10 sec max voice note

// Pure seamless repeating dark doodle wallpaper — zero seam or white strip on any screen size
const SEAMLESS_DOODLE_SVG = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="260" viewBox="0 0 260 260" fill="none" stroke="#22262D" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">` +
    `<rect x="18" y="22" width="38" height="26" rx="4"/>` +
    `<path d="M26 22v-5a4 4 0 0 1 4-4h14a4 4 0 0 1 4 4v5"/>` +
    `<path d="M18 33h38"/>` +
    `<circle cx="104" cy="34" r="14"/>` +
    `<path d="M104 26v16M99 30h8a2.5 2.5 0 0 1 0 5h-6a2.5 2.5 0 0 0 0 5h8"/>` +
    `<path d="M150 48l12-14 10 8 18-20"/>` +
    `<path d="M182 22h8v8"/>` +
    `<rect x="214" y="18" width="28" height="36" rx="5"/>` +
    `<circle cx="228" cy="46" r="2"/>` +
    `<path d="M220 26h16M220 32h10"/>` +
    `<circle cx="44" cy="108" r="13"/>` +
    `<path d="M44 100v8l5 4"/>` +
    `<rect x="86" y="92" width="40" height="28" rx="4"/>` +
    `<path d="M86 96l20 13 20-13"/>` +
    `<path d="M158 106c0-9 8-16 18-16s18 7 18 16c0 5-3 9-7 12l2 7-8-3c-2 .3-3 .4-5 .4-10 0-18-7-18-16z"/>` +
    `<circle cx="170" cy="106" r="1.5" fill="#22262D"/>` +
    `<circle cx="176" cy="106" r="1.5" fill="#22262D"/>` +
    `<circle cx="182" cy="106" r="1.5" fill="#22262D"/>` +
    `<path d="M214 96h30v26h-30z"/>` +
    `<path d="M214 104h30M229 96v26"/>` +
    `<path d="M229 96c-4-7-11-6-10-1s10 1 10 1zm0 0c4-7 11-6 10-1s-10 1-10 1z"/>` +
    `<path d="M24 176l18-8-8 18-3-7-7-3z"/>` +
    `<path d="M74 170h34l-4 22H78z"/>` +
    `<path d="M82 170v-6a9 9 0 0 1 18 0v6"/>` +
    `<circle cx="144" cy="176" r="11"/>` +
    `<path d="M152 184l10 10"/>` +
    `<path d="M186 160l5 10 11 1.5-8 7.5 2 11-10-5.5-10 5.5 2-11-8-7.5 11-1.5z"/>` +
    `<rect x="218" y="160" width="28" height="22" rx="3"/>` +
    `<path d="M218 168h28M224 175h6"/>` +
    `<path d="M26 232h22v16H26zM30 226h14v6H30z"/>` +
    `<circle cx="88" cy="236" r="10"/>` +
    `<path d="M84 236l3 3 6-7"/>` +
    `<path d="M126 244l8-14 8 8 10-16 8 22"/>` +
    `<path d="M186 226c0-4 14-4 14 0v14c0 4-14 4-14 0z"/>` +
    `<path d="M186 233c0 3 14 3 14 0"/>` +
    `<path d="M224 234c0-6 12-10 16-4s-4 16-8 18c-4-2-12-8-8-14z"/>` +
    `<circle cx="70" cy="66" r="2.2"/>` +
    `<circle cx="136" cy="62" r="1.8"/>` +
    `<circle cx="204" cy="70" r="2.2"/>` +
    `<circle cx="24" cy="142" r="2"/>` +
    `<circle cx="122" cy="142" r="2.4"/>` +
    `<circle cx="202" cy="138" r="1.8"/>` +
    `<circle cx="62" cy="212" r="2.2"/>` +
    `<circle cx="158" cy="210" r="2"/>` +
    `<circle cx="244" cy="212" r="1.8"/>` +
    `<path d="M68 136h6M71 133v6"/>` +
    `<path d="M140 24h5M142.5 21.5v5"/>` +
    `<path d="M242 132h5M244.5 129.5v5"/>` +
  `</svg>`
);
const DOODLE_BG_STYLE: React.CSSProperties = {
  backgroundColor: '#0E0F10',
  backgroundImage: `url("data:image/svg+xml,${SEAMLESS_DOODLE_SVG}")`,
  backgroundRepeat: 'repeat',
  backgroundSize: '260px 260px',
};

async function compressImageToLowQualityDataUrl(
  fileOrBlob: Blob,
  maxWidth = 720,
  quality = 0.55
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('READ_FAILED'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('IMAGE_INVALID'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('CANVAS_UNAVAILABLE'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        let q = quality;
        let out = canvas.toDataURL('image/jpeg', q);
        while (out.length > 340000 && q > 0.25) {
          q -= 0.1;
          out = canvas.toDataURL('image/jpeg', q);
        }
        resolve(out);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(fileOrBlob);
  });
}

function formatDurationLabel(sec: number): string {
  const safe = Math.max(0, Math.min(MAX_VOICE_SEC, Math.round(sec)));
  return `0:${String(safe).padStart(2, '0')}`;
}

const VoiceMessagePlayer: React.FC<{
  src: string;
  durationSec?: number;
  mine?: boolean;
}> = ({ src, durationSec = 0, mine = false }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
    } else {
      void el.play().catch(() => setPlaying(false));
    }
  };

  return (
    <div className="flex items-center gap-2.5 min-w-[180px] sm:min-w-[210px] py-0.5">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setProgress(0);
        }}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (el.duration && Number.isFinite(el.duration)) {
            setProgress(Math.min(100, (el.currentTime / el.duration) * 100));
          }
        }}
      />
      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? 'Pause voice' : 'Play voice'}
        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-95 ${
          mine ? 'bg-white text-[#005C4B]' : 'bg-[#0095FF] text-white'
        }`}
      >
        {playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
      </button>
      <div className="flex-1 flex flex-col gap-1">
        <div className="h-1.5 rounded-full bg-white/20 overflow-hidden">
          <div
            className={`h-full rounded-full transition-[width] duration-100 ${
              mine ? 'bg-white' : 'bg-[#77CBFF]'
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[10px] font-bold opacity-85 tabular-nums">
          <span>Voice note</span>
          <span>{formatDurationLabel(durationSec || 1)}</span>
        </div>
      </div>
    </div>
  );
};

const OWNER_MORE_LINKS = [
  { label: 'Chat telegram', url: TELEGRAM_LINK },
  { label: 'join community', url: COMMUNITY_LINK },
  { label: 'deal with us', url: DEAL_LINK },
  { label: 'visite web', url: WEB_LINK },
];

const QUICK_FEEDBACK_PROMPTS = [
  'Deposit issue help',
  'Withdrawal issue help',
  'Found a bug in panel',
  'Requesting new feature',
];

const QUICK_EMOJIS = ['👋', '👍', '❤️', '🔥', '🙏', '✅', '🚀', '💬', '💰', '😊', '⭐', '🎯'];

const COUNTRY_CODES = [
  { code: '+880', label: 'BD', name: 'Bangladesh' },
  { code: '+91', label: 'IN', name: 'India' },
  { code: '+92', label: 'PK', name: 'Pakistan' },
  { code: '+1', label: 'US', name: 'USA / Canada' },
  { code: '+44', label: 'UK', name: 'United Kingdom' },
  { code: '+971', label: 'AE', name: 'UAE' },
  { code: '+966', label: 'SA', name: 'Saudi Arabia' },
  { code: '+974', label: 'QA', name: 'Qatar' },
  { code: '+965', label: 'KW', name: 'Kuwait' },
  { code: '+968', label: 'OM', name: 'Oman' },
  { code: '+60', label: 'MY', name: 'Malaysia' },
  { code: '+65', label: 'SG', name: 'Singapore' },
  { code: '+62', label: 'ID', name: 'Indonesia' },
  { code: '+977', label: 'NP', name: 'Nepal' },
  { code: '+94', label: 'LK', name: 'Sri Lanka' },
  { code: '+63', label: 'PH', name: 'Philippines' },
  { code: '+90', label: 'TR', name: 'Turkey' },
  { code: '+49', label: 'DE', name: 'Germany' },
  { code: '+33', label: 'FR', name: 'France' },
  { code: '+39', label: 'IT', name: 'Italy' },
  { code: '+61', label: 'AU', name: 'Australia' },
  { code: '+20', label: 'EG', name: 'Egypt' },
  { code: '+234', label: 'NG', name: 'Nigeria' },
  { code: '+27', label: 'ZA', name: 'South Africa' },
];

interface SavedChatOwnerProfile {
  firstName: string;
  lastName: string;
  dialCode: string;
  mobile: string;
  fullPhone: string;
  agreedAtMs: number;
}

const DEVICE_PROFILE_STORAGE_KEY = 'qx_chat_owner_profile_device_v1';

function getProfileStorageKey(uid: string): string {
  return `qx_chat_owner_profile_v1_${uid || 'anon'}`;
}

function parseSavedProfileRaw(raw: string | null): SavedChatOwnerProfile | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SavedChatOwnerProfile>;
    if (!parsed.firstName || !parsed.lastName || !parsed.fullPhone || !parsed.agreedAtMs) {
      return null;
    }
    return {
      firstName: String(parsed.firstName).trim(),
      lastName: String(parsed.lastName).trim(),
      dialCode: String(parsed.dialCode || '+880'),
      mobile: String(parsed.mobile || ''),
      fullPhone: String(parsed.fullPhone).trim(),
      agreedAtMs: Number(parsed.agreedAtMs) || Date.now(),
    };
  } catch {
    return null;
  }
}

function loadSavedChatProfile(uid: string): SavedChatOwnerProfile | null {
  try {
    if (uid) {
      const accountProfile = parseSavedProfileRaw(localStorage.getItem(getProfileStorageKey(uid)));
      if (accountProfile) return accountProfile;
    }
    return null;
  } catch {
    return null;
  }
}

function loadDeviceChatProfile(): SavedChatOwnerProfile | null {
  try {
    return parseSavedProfileRaw(localStorage.getItem(DEVICE_PROFILE_STORAGE_KEY));
  } catch {
    return null;
  }
}

function profileFromFeedbackChat(chat: AdminFeedbackChatRecord | null): SavedChatOwnerProfile | null {
  if (!chat) return null;
  const fullName = String(chat.senderName || '').trim();
  const fullPhone = String(chat.senderPhone || '').trim();
  if (!fullName || !fullPhone) return null;
  const parts = fullName.split(/\s+/).filter(Boolean);
  const firstName = parts[0] || fullName;
  const lastName = parts.slice(1).join(' ') || firstName;
  const matchedCode =
    COUNTRY_CODES.map((c) => c.code)
      .sort((a, b) => b.length - a.length)
      .find((code) => fullPhone.startsWith(code)) || '+880';
  const mobile = fullPhone.startsWith(matchedCode)
    ? fullPhone.slice(matchedCode.length)
    : fullPhone.replace(/^\+/, '');
  return {
    firstName,
    lastName,
    dialCode: matchedCode,
    mobile,
    fullPhone,
    agreedAtMs: chat.lastMessageAtMs || Date.now(),
  };
}

function saveChatProfileLocal(uid: string, profile: SavedChatOwnerProfile): void {
  try {
    const serialized = JSON.stringify(profile);
    if (uid) {
      localStorage.setItem(getProfileStorageKey(uid), serialized);
    }
    localStorage.setItem(DEVICE_PROFILE_STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota issues
  }
}

function loadMutePref(uid: string): boolean {
  try {
    return localStorage.getItem(`qx_chat_owner_muted_${uid || 'anon'}`) === '1';
  } catch {
    return false;
  }
}

function saveMutePref(uid: string, muted: boolean): void {
  try {
    localStorage.setItem(`qx_chat_owner_muted_${uid || 'anon'}`, muted ? '1' : '0');
  } catch {
    // Ignore
  }
}

function playSoftChatPing() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.19);
    window.setTimeout(() => void ctx.close().catch(() => {}), 300);
  } catch {
    // Ignore audio errors on restricted devices
  }
}

function formatChatTime(ms: number): string {
  if (!ms || !Number.isFinite(ms)) return '';
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatRelativeDay(ms: number): string {
  if (!ms || !Number.isFinite(ms)) return '';
  const diff = Date.now() - ms;
  if (diff < 60_000) return 'Just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return formatChatTime(ms);
  const d = new Date(ms);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function getInitials(name: string): string {
  const parts = String(name || 'A')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return String(parts[0] || 'A').slice(0, 2).toUpperCase();
}

function phoneToWaLink(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, '');
  return digits ? `https://wa.me/${digits}` : '';
}

const ChatAvatar: React.FC<{
  src?: string;
  name: string;
  isOwner?: boolean;
  size?: 'sm' | 'md' | 'lg';
  showOnline?: boolean;
}> = ({ src, name, isOwner = false, size = 'md', showOnline = false }) => {
  const dim =
    size === 'lg'
      ? 'w-[96px] h-[96px] text-[28px]'
      : size === 'sm'
      ? 'w-8 h-8 text-[10.5px]'
      : 'w-10 h-10 text-[12px]';
  const [broken, setBroken] = useState(false);

  return (
    <div className="relative shrink-0">
      {!isOwner && src && !broken ? (
        <img
          src={src}
          alt={name}
          onError={() => setBroken(true)}
          className={`${dim} rounded-full object-cover border border-[#0095FF]/60`}
        />
      ) : (
        <div
          className={`${dim} rounded-full flex items-center justify-center font-extrabold text-white border ${
            isOwner
              ? 'bg-gradient-to-br from-[#F5B027] via-[#E58E17] to-[#B6620C] border-[#FFD98A]/80 shadow-[0_6px_24px_rgba(245,166,35,0.32)]'
              : 'bg-gradient-to-br from-[#0095FF] to-[#5B3FC9] border-[#77CBFF]/50'
          }`}
        >
          {isOwner ? (
            <Crown className={size === 'lg' ? 'w-11 h-11 text-white drop-shadow' : 'w-4 h-4'} />
          ) : (
            getInitials(name)
          )}
        </div>
      )}
      {showOnline && (
        <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#2CE07F] border-2 border-[#161A24]" />
      )}
    </div>
  );
};

const TypingBubble: React.FC<{ label: string; avatarSrc?: string; isOwner?: boolean }> = ({
  label,
  avatarSrc,
  isOwner = false,
}) => (
  <div className="flex items-end gap-2.5 max-w-[82%] relative z-10">
    <ChatAvatar src={avatarSrc} name={label} isOwner={isOwner} size="sm" />
    <div className="px-3.5 py-2.5 rounded-[16px] rounded-bl-[4px] bg-[#1E2228]/95 border border-[#343A46] flex items-center gap-2.5 shadow-md">
      <div className="flex items-center gap-1">
        {[0, 1, 2].map((idx) => (
          <motion.span
            key={idx}
            className="w-1.5 h-1.5 rounded-full bg-[#77CBFF]"
            animate={{ y: [0, -4, 0], opacity: [0.4, 1, 0.4] }}
            transition={{
              duration: 0.9,
              repeat: Infinity,
              delay: idx * 0.16,
              ease: 'easeInOut',
            }}
          />
        ))}
      </div>
      <span className="text-[11px] font-bold text-[#C8D4EA]">{label}</span>
    </div>
  </div>
);

interface AdminFeedbackChatOverlayProps {
  open: boolean;
  mode: 'chatOwner' | 'ownerInbox';
  currentUid: string;
  currentEmail: string;
  currentName: string;
  currentAvatar?: string;
  currentAccountUid: string;
  currentRoleLabel: 'SUPER ADMIN' | 'SUB-ADMIN';
  onClose: () => void;
}

export const AdminFeedbackChatOverlay: React.FC<AdminFeedbackChatOverlayProps> = ({
  open,
  mode,
  currentUid,
  currentEmail,
  currentName,
  currentAvatar = '',
  currentAccountUid,
  currentRoleLabel,
  onClose,
}) => {
  const isOwnerInbox = mode === 'ownerInbox';

  // Onboarding gate state for Chat Owner
  const [savedProfile, setSavedProfile] = useState<SavedChatOwnerProfile | null>(() =>
    loadSavedChatProfile(currentUid)
  );
  const [step, setStep] = useState<'onboarding' | 'loading' | 'welcome' | 'chat'>(() =>
    isOwnerInbox ? 'chat' : loadSavedChatProfile(currentUid) ? 'chat' : 'onboarding'
  );
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dialCode, setDialCode] = useState('+880');
  const [mobileInput, setMobileInput] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Profile sheet (matching Image 1)
  const [profileSheetOpen, setProfileSheetOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [isMuted, setIsMuted] = useState<boolean>(() => loadMutePref(currentUid));

  // In-chat search & composer menus
  const [chatSearchOpen, setChatSearchOpen] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [emojiMenuOpen, setEmojiMenuOpen] = useState(false);
  const [toastHint, setToastHint] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [mediaBusy, setMediaBusy] = useState(false);

  // Camera capture modal state
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraFallbackInputRef = useRef<HTMLInputElement | null>(null);

  // Hold-to-record voice state (max 10s)
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceElapsedSec, setVoiceElapsedSec] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceStreamRef = useRef<MediaStream | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceTimerRef = useRef<number | null>(null);
  const voiceStartMsRef = useRef<number>(0);
  const voiceAutoStoppedRef = useRef<boolean>(false);

  // Live Firestore chat state
  const [myChat, setMyChat] = useState<AdminFeedbackChatRecord | null>(null);
  const [allChats, setAllChats] = useState<AdminFeedbackChatRecord[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<string>('');
  const [messages, setMessages] = useState<AdminFeedbackMessageRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [rulesPending, setRulesPending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const chatSleep = useChatSleepMode(open);

  const bottomRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const lastTypingPingRef = useRef<number>(0);
  const stopTypingTimerRef = useRef<number | null>(null);
  const seenMsgIdsRef = useRef<Set<string>>(new Set());
  const initialMsgLoadedRef = useRef<boolean>(false);

  // Re-sync onboarding gate when opening or switching account/mode
  // Saves once per account AND once per device (survives logout/login and new devices via Firestore)
  useEffect(() => {
    if (!open) {
      setProfileSheetOpen(false);
      setMoreMenuOpen(false);
      setEmojiMenuOpen(false);
      setCameraModalOpen(false);
      setCapturedPreview(null);
      setLightboxImage(null);
      stopCameraStream();
      cancelVoiceRecording();
      return;
    }
    setIsMuted(loadMutePref(currentUid));
    if (isOwnerInbox) {
      setStep('chat');
      return;
    }

    const accountExisting = loadSavedChatProfile(currentUid);
    if (accountExisting) {
      setSavedProfile(accountExisting);
      setStep('chat');
      return;
    }

    const deviceExisting = loadDeviceChatProfile();
    if (deviceExisting) {
      saveChatProfileLocal(currentUid, deviceExisting);
      setSavedProfile(deviceExisting);
      setStep('chat');
      return;
    }

    // If neither account nor device cache exists yet, check Firestore once for this account
    let cancelled = false;
    setStep('loading');
    void (async () => {
      const remoteChat = currentUid ? await getMyAdminFeedbackProfileOnce(currentUid) : null;
      if (cancelled) return;
      const remoteProfile = profileFromFeedbackChat(remoteChat);
      if (remoteProfile) {
        saveChatProfileLocal(currentUid, remoteProfile);
        setSavedProfile(remoteProfile);
        setStep('chat');
        return;
      }
      const parts = (currentName || '').trim().split(/\s+/);
      setFirstName((prev) => prev || parts[0] || '');
      setLastName((prev) => prev || parts.slice(1).join(' ') || '');
      setFormError(null);
      setStep('onboarding');
    })();

    return () => {
      cancelled = true;
    };
  }, [open, isOwnerInbox, currentUid, currentName]);

  // If the live Firestore thread arrives with saved senderName + senderPhone, cache permanently and skip onboarding
  useEffect(() => {
    if (!open || isOwnerInbox || !currentUid || savedProfile) return;
    const remoteProfile = profileFromFeedbackChat(myChat);
    if (remoteProfile) {
      saveChatProfileLocal(currentUid, remoteProfile);
      setSavedProfile(remoteProfile);
      setStep('chat');
    }
  }, [open, isOwnerInbox, currentUid, savedProfile, myChat]);

  // Refresh typing expiry smoothly without hitting Firestore (pauses in Sleep Mode)
  useEffect(() => {
    if (!chatSleep.isLiveConnected) return;
    const t = window.setInterval(() => setNowTick(Date.now()), 1200);
    return () => window.clearInterval(t);
  }, [chatSleep.isLiveConnected]);

  // Subscribe thread list (Owner Inbox) or own thread (Chat Owner) — sleeps when closed/hidden/idle
  useEffect(() => {
    if (!open || !currentUid || !chatSleep.isLiveConnected) return;
    setRulesPending(false);
    setErrorMsg(null);

    if (isOwnerInbox) {
      const unsub = subscribeAllAdminFeedbackChats(
        (list) => {
          setAllChats(list);
          setRulesPending(false);
        },
        () => setRulesPending(true)
      );
      void cleanupExpiredSupportRecordsIfDue('feedback');
      return () => unsub();
    }

    const unsub = subscribeMyAdminFeedbackChat(
      currentUid,
      (chat) => {
        setMyChat(chat);
        setRulesPending(false);
      },
      () => setRulesPending(true)
    );
    return () => unsub();
  }, [open, isOwnerInbox, currentUid, chatSleep.isLiveConnected]);

  // Active thread ID
  const activeChatId = isOwnerInbox ? selectedChatId : currentUid;
  const activeChat = useMemo(
    () =>
      isOwnerInbox
        ? allChats.find((c) => c.chatId === selectedChatId) ?? null
        : myChat,
    [isOwnerInbox, allChats, selectedChatId, myChat]
  );

  // Auto-select first thread on desktop in Owner Inbox
  useEffect(() => {
    if (!open || !isOwnerInbox || selectedChatId || allChats.length === 0) return;
    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      setSelectedChatId(allChats[0].chatId);
    }
  }, [open, isOwnerInbox, selectedChatId, allChats]);

  // Subscribe messages for active chat (sleeps when closed/hidden/idle)
  useEffect(() => {
    if (!open || !activeChatId) {
      initialMsgLoadedRef.current = false;
      seenMsgIdsRef.current = new Set();
      setMessages([]);
      return;
    }
    if (!chatSleep.isLiveConnected) return;
    initialMsgLoadedRef.current = false;
    seenMsgIdsRef.current = new Set();
    const unsub = subscribeAdminFeedbackMessages(
      activeChatId,
      (list) => {
        if (initialMsgLoadedRef.current) {
          const freshIncoming = list.some(
            (m) => !seenMsgIdsRef.current.has(m.messageId) && m.senderUid !== currentUid
          );
          if (freshIncoming && !isMuted) playSoftChatPing();
        }
        seenMsgIdsRef.current = new Set(list.map((m) => m.messageId));
        initialMsgLoadedRef.current = true;
        setMessages(list);
      },
      () => setRulesPending(true)
    );
    return () => unsub();
  }, [open, activeChatId, currentUid, isMuted, chatSleep.isLiveConnected]);

  // Auto-mark thread as read when chat is open
  useEffect(() => {
    if (!open || step !== 'chat' || !activeChat) return;
    if (isOwnerInbox && activeChat.unreadByOwner > 0) {
      void markAdminFeedbackReadByOwner(activeChat.chatId);
    } else if (!isOwnerInbox && activeChat.unreadByAdmin > 0) {
      void markAdminFeedbackReadByAdmin(activeChat.chatId);
    }
  }, [
    open,
    step,
    isOwnerInbox,
    activeChat?.chatId,
    activeChat?.unreadByOwner,
    activeChat?.unreadByAdmin,
  ]);

  // Auto-scroll to latest message
  useEffect(() => {
    if (!open || step !== 'chat' || chatSearchOpen) return;
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [
    open,
    step,
    chatSearchOpen,
    messages.length,
    activeChat?.ownerTypingAtMs,
    activeChat?.adminTypingAtMs,
  ]);

  const filteredChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allChats;
    return allChats.filter(
      (c) =>
        c.senderName.toLowerCase().includes(q) ||
        c.senderEmail.toLowerCase().includes(q) ||
        c.senderPhone.toLowerCase().includes(q) ||
        c.accountUid.toLowerCase().includes(q) ||
        c.lastMessageText.toLowerCase().includes(q)
    );
  }, [allChats, searchQuery]);

  const displayedMessages = useMemo(() => {
    const q = chatSearchQuery.trim().toLowerCase();
    if (!chatSearchOpen || !q) return messages;
    return messages.filter((m) => m.text.toLowerCase().includes(q));
  }, [messages, chatSearchOpen, chatSearchQuery]);

  const isOtherSideTyping = useMemo(() => {
    if (!activeChat) return false;
    const typingAt = isOwnerInbox ? activeChat.adminTypingAtMs : activeChat.ownerTypingAtMs;
    return typingAt > 0 && nowTick - typingAt <= TYPING_FRESH_MS;
  }, [activeChat, isOwnerInbox, nowTick]);

  const notifyTyping = (nextText: string) => {
    if (!activeChatId) return;
    const hasText = nextText.trim().length > 0;
    if (hasText && !chatSleep.isLiveConnected) return;
    const now = Date.now();

    if (stopTypingTimerRef.current) {
      window.clearTimeout(stopTypingTimerRef.current);
      stopTypingTimerRef.current = null;
    }

    if (!hasText) {
      lastTypingPingRef.current = 0;
      void setAdminFeedbackTyping({
        chatId: activeChatId,
        senderRole: isOwnerInbox ? 'owner' : 'admin',
        typing: false,
      });
      return;
    }

    if (now - lastTypingPingRef.current >= TYPING_PING_INTERVAL_MS) {
      lastTypingPingRef.current = now;
      void setAdminFeedbackTyping({
        chatId: activeChatId,
        senderRole: isOwnerInbox ? 'owner' : 'admin',
        typing: true,
      });
    }

    stopTypingTimerRef.current = window.setTimeout(() => {
      lastTypingPingRef.current = 0;
      void setAdminFeedbackTyping({
        chatId: activeChatId,
        senderRole: isOwnerInbox ? 'owner' : 'admin',
        typing: false,
      });
    }, 3500);
  };

  useEffect(() => {
    return () => {
      if (stopTypingTimerRef.current) window.clearTimeout(stopTypingTimerRef.current);
    };
  }, []);

  const effectiveSenderName = useMemo(() => {
    if (isOwnerInbox) return 'Owner';
    if (savedProfile) return `${savedProfile.firstName} ${savedProfile.lastName}`.trim();
    return currentName || currentEmail.split('@')[0] || 'Admin';
  }, [isOwnerInbox, savedProfile, currentName, currentEmail]);

  const handleOnboardingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fn = firstName.trim();
    const ln = lastName.trim();
    const digits = mobileInput.replace(/[^0-9]/g, '');

    if (fn.length < 2) {
      setFormError('Please enter your first name.');
      return;
    }
    if (ln.length < 1) {
      setFormError('Please enter your last name.');
      return;
    }
    if (digits.length < 6 || digits.length > 15) {
      setFormError('Please enter a valid mobile number.');
      return;
    }
    if (!agreed) {
      setFormError('Please tick the agreement checkbox to continue.');
      return;
    }

    setFormError(null);
    const cleanPhone = `${dialCode}${digits.replace(/^0+/, '')}`;
    const nextProfile: SavedChatOwnerProfile = {
      firstName: fn,
      lastName: ln,
      dialCode,
      mobile: digits,
      fullPhone: cleanPhone,
      agreedAtMs: Date.now(),
    };

    saveChatProfileLocal(currentUid, nextProfile);
    setSavedProfile(nextProfile);
    setStep('loading');

    // Sync profile & WhatsApp number to Owner Inbox silently
    void saveAdminFeedbackProfile({
      accountUid: currentAccountUid,
      senderName: `${fn} ${ln}`.trim(),
      senderAvatar: currentAvatar,
      senderRoleLabel: currentRoleLabel,
      senderPhone: cleanPhone,
    });

    window.setTimeout(() => {
      setStep('welcome');
      window.setTimeout(() => {
        setStep('chat');
      }, 1700);
    }, 1150);
  };

  const showTempHint = (text: string) => {
    setToastHint(text);
    window.setTimeout(() => setToastHint((cur) => (cur === text ? null : cur)), 2000);
  };

  const handleToggleMute = () => {
    setIsMuted((prev) => {
      const next = !prev;
      saveMutePref(currentUid, next);
      showTempHint(next ? 'Notifications muted' : 'Notifications unmuted');
      return next;
    });
  };

  const handleOpenChatSearchFromProfile = () => {
    setProfileSheetOpen(false);
    setMoreMenuOpen(false);
    setChatSearchOpen(true);
    window.setTimeout(() => searchInputRef.current?.focus(), 180);
  };

  const stopCameraStream = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const startCameraStream = async (facing: 'environment' | 'user') => {
    stopCameraStream();
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraModalOpen(false);
      cameraFallbackInputRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing, width: { ideal: 960 }, height: { ideal: 720 } },
        audio: false,
      });
      cameraStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    } catch {
      setCameraError('Camera permission denied. Opening file camera picker instead.');
      window.setTimeout(() => {
        setCameraModalOpen(false);
        cameraFallbackInputRef.current?.click();
      }, 450);
    }
  };

  useEffect(() => {
    if (!cameraModalOpen || capturedPreview) {
      if (!cameraModalOpen) stopCameraStream();
      return;
    }
    void startCameraStream(cameraFacing);
    return () => {
      stopCameraStream();
    };
  }, [cameraModalOpen, cameraFacing, capturedPreview]);

  const handleCaptureCameraFrame = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const maxW = 720;
    const scale = video.videoWidth > maxW ? maxW / video.videoWidth : 1;
    const w = Math.max(1, Math.round(video.videoWidth * scale));
    const h = Math.max(1, Math.round(video.videoHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, w, h);
    let q = 0.55;
    let dataUrl = canvas.toDataURL('image/jpeg', q);
    while (dataUrl.length > 340000 && q > 0.25) {
      q -= 0.1;
      dataUrl = canvas.toDataURL('image/jpeg', q);
    }
    stopCameraStream();
    setCapturedPreview(dataUrl);
  };

  const sendMediaMessage = async (payload: {
    mediaType: 'image' | 'voice';
    mediaData: string;
    label: string;
    durationSec?: number;
  }) => {
    if (!activeChatId || sending) return;
    if (payload.mediaData.length > 375000) {
      setErrorMsg('File is too large after compression. Please try a smaller photo or shorter voice.');
      return;
    }
    chatSleep.wake();
    setSending(true);
    setMediaBusy(true);
    setErrorMsg(null);
    try {
      await sendAdminFeedbackMessage({
        chatId: activeChatId,
        senderRole: isOwnerInbox ? 'owner' : 'admin',
        accountUid: isOwnerInbox
          ? activeChat?.accountUid || currentAccountUid
          : currentAccountUid,
        senderName: effectiveSenderName,
        senderAvatar: currentAvatar,
        senderRoleLabel: currentRoleLabel,
        senderPhone: savedProfile?.fullPhone || '',
        text: payload.label,
        mediaType: payload.mediaType,
        mediaData: payload.mediaData,
        mediaDurationSec: payload.durationSec,
      });
    } catch (err) {
      const needsRules =
        rulesPending ||
        (err instanceof Error && err.message === ADMIN_FEEDBACK_RULES_PENDING_CODE) ||
        isFirestorePermissionDenied(err);
      if (needsRules) {
        setRulesPending(true);
        setErrorMsg(
          'Please publish the latest firestore.rules in Firebase Console to send photos/voice.'
        );
      } else {
        console.error('Send media message error:', err);
        setErrorMsg('Could not send attachment. Please check your connection and try again.');
      }
    } finally {
      setSending(false);
      setMediaBusy(false);
    }
  };

  const handleGalleryFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file.');
      return;
    }
    if (file.size > MAX_IMAGE_RAW_BYTES) {
      setErrorMsg('Max image size is 1 MB. Please choose a smaller photo.');
      return;
    }
    setMediaBusy(true);
    setErrorMsg(null);
    try {
      const compressed = await compressImageToLowQualityDataUrl(file, 720, 0.55);
      await sendMediaMessage({
        mediaType: 'image',
        mediaData: compressed,
        label: '📷 Photo',
      });
    } catch {
      setErrorMsg('Could not process image. Please try another photo.');
      setMediaBusy(false);
    }
  };

  const cleanupVoiceResources = () => {
    if (voiceTimerRef.current) {
      window.clearInterval(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
    if (voiceStreamRef.current) {
      voiceStreamRef.current.getTracks().forEach((t) => t.stop());
      voiceStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
  };

  const cancelVoiceRecording = () => {
    voiceAutoStoppedRef.current = true;
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.onstop = null;
        rec.stop();
      } catch {
        // Ignore
      }
    }
    cleanupVoiceResources();
    setIsRecordingVoice(false);
    setVoiceElapsedSec(0);
  };

  const finalizeVoiceRecording = () => {
    const rec = mediaRecorderRef.current;
    if (!rec || rec.state === 'inactive') return;
    try {
      rec.stop();
    } catch {
      cleanupVoiceResources();
      setIsRecordingVoice(false);
      setVoiceElapsedSec(0);
    }
  };

  const handleVoicePointerDown = async () => {
    if (isRecordingVoice || sending || mediaBusy || !activeChatId) return;
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Voice recording is not supported in this browser.');
      return;
    }
    setErrorMsg(null);
    voiceChunksRef.current = [];
    voiceAutoStoppedRef.current = false;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceStreamRef.current = stream;

      const mimeOptions = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const chosenMime =
        mimeOptions.find((m) => MediaRecorder.isTypeSupported?.(m)) || '';

      const recorder = new MediaRecorder(
        stream,
        chosenMime
          ? { mimeType: chosenMime, audioBitsPerSecond: 24000 }
          : { audioBitsPerSecond: 24000 }
      );
      mediaRecorderRef.current = recorder;
      voiceStartMsRef.current = Date.now();
      setIsRecordingVoice(true);
      setVoiceElapsedSec(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          voiceChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const durationSec = Math.min(
          MAX_VOICE_SEC,
          (Date.now() - voiceStartMsRef.current) / 1000
        );
        const chunks = voiceChunksRef.current.slice();
        const mimeType = recorder.mimeType || chosenMime || 'audio/webm';
        cleanupVoiceResources();
        setIsRecordingVoice(false);
        setVoiceElapsedSec(0);

        if (durationSec < 0.6 || chunks.length === 0) {
          showTempHint('Hold the mic button to record a voice note (max 10s).');
          return;
        }
        const blob = new Blob(chunks, { type: mimeType });
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          if (!dataUrl.startsWith('data:audio/')) {
            setErrorMsg('Could not encode voice note.');
            return;
          }
          void sendMediaMessage({
            mediaType: 'voice',
            mediaData: dataUrl,
            label: `🎤 Voice message (${formatDurationLabel(durationSec)})`,
            durationSec,
          });
        };
        reader.readAsDataURL(blob);
      };

      recorder.start();

      voiceTimerRef.current = window.setInterval(() => {
        const elapsed = (Date.now() - voiceStartMsRef.current) / 1000;
        if (elapsed >= MAX_VOICE_SEC) {
          setVoiceElapsedSec(MAX_VOICE_SEC);
          if (!voiceAutoStoppedRef.current) {
            voiceAutoStoppedRef.current = true;
            finalizeVoiceRecording();
          }
        } else {
          setVoiceElapsedSec(elapsed);
        }
      }, 100);
    } catch {
      cleanupVoiceResources();
      setIsRecordingVoice(false);
      setErrorMsg('Microphone permission denied. Please allow mic access to send voice.');
    }
  };

  useEffect(() => {
    return () => {
      stopCameraStream();
      cancelVoiceRecording();
    };
  }, []);

  const handleSend = async (textOverride?: string) => {
    const clean = (textOverride ?? draft).trim();
    if (!clean || !activeChatId || sending) return;
    chatSleep.wake();
    setSending(true);
    setErrorMsg(null);
    setEmojiMenuOpen(false);
    if (!textOverride) setDraft('');
    notifyTyping('');
    try {
      await sendAdminFeedbackMessage({
        chatId: activeChatId,
        senderRole: isOwnerInbox ? 'owner' : 'admin',
        accountUid: isOwnerInbox
          ? activeChat?.accountUid || currentAccountUid
          : currentAccountUid,
        senderName: effectiveSenderName,
        senderAvatar: currentAvatar,
        senderRoleLabel: currentRoleLabel,
        senderPhone: savedProfile?.fullPhone || '',
        text: clean,
      });
    } catch (err) {
      const needsRules =
        rulesPending ||
        (err instanceof Error && err.message === ADMIN_FEEDBACK_RULES_PENDING_CODE) ||
        isFirestorePermissionDenied(err);
      if (needsRules) {
        setRulesPending(true);
        setErrorMsg(
          'Please publish the latest firestore.rules in Firebase Console to enable live chat.'
        );
      } else {
        console.error('Send feedback message error:', err);
        setErrorMsg('Could not send message. Please check your connection and try again.');
      }
      if (!textOverride) setDraft(clean);
    } finally {
      setSending(false);
    }
  };

  const totalOwnerUnread = useMemo(
    () => allChats.reduce((sum, c) => sum + c.unreadByOwner, 0),
    [allChats]
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="keep-light-text fixed inset-0 z-[130] bg-[#0B0C0E] flex flex-col overflow-hidden select-none"
        >
          {/* STEP 1: PERSONAL DETAILS ONBOARDING */}
          {!isOwnerInbox && step === 'onboarding' && (
            <div className="flex-1 flex flex-col overflow-y-auto dark-scroll bg-[#121622]">
              <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Back"
                    className="w-[38px] h-[38px] rounded-[8px] bg-[#252B3E] hover:bg-[#323A52] border border-[#363F5B] text-[#DCE1EE] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="min-w-0">
                    <h2 className="text-[16px] font-extrabold text-white truncate">
                      ! - Chat Owner
                    </h2>
                    <p className="text-[11px] text-[#8E96B0] truncate">
                      Complete your personal details to start live chat
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="w-[38px] h-[38px] rounded-[8px] bg-[#282E42] hover:bg-[#EC5543] border border-[#353E58] text-[#CBD3E6] hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4 stroke-[2.6]" />
                </button>
              </header>

              <div className="flex-1 flex items-center justify-center p-4 sm:p-6">
                <motion.form
                  initial={{ opacity: 0, y: 18, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.25 }}
                  onSubmit={(e) => void handleOnboardingSubmit(e)}
                  className="w-full max-w-[460px] bg-[#1A1F2E] border border-[#2E364D] rounded-[16px] p-5 sm:p-6 shadow-[0_20px_60px_rgba(0,0,0,0.45)] flex flex-col gap-4"
                >
                  <div className="flex flex-col items-center text-center pb-2">
                    <ChatAvatar name="TRADER RIFAT" isOwner size="md" showOnline />
                    <div className="flex items-center gap-1.5 mt-3">
                      <span className="text-[17px] font-extrabold text-white tracking-wide">
                        Connect With Owner
                      </span>
                      <BadgeCheck className="w-4.5 h-4.5 text-[#38A1FF]" />
                    </div>
                    <p className="text-[12px] text-[#8E96B0] mt-1">
                      Enter your details below so our team can reach you directly on WhatsApp or call when needed.
                    </p>
                  </div>

                  {formError && (
                    <div className="px-3.5 py-2.5 rounded-[8px] bg-[#EC5543]/15 border border-[#EC5543]/50 text-[#FF9B92] text-[12px] font-semibold">
                      {formError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1.5">
                      <span className="text-[11.5px] font-bold text-[#B8C2DA]">
                        First Name <span className="text-[#EC5543]">*</span>
                      </span>
                      <input
                        type="text"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="e.g. Rifat"
                        maxLength={40}
                        required
                        className="h-[44px] px-3.5 rounded-[9px] bg-[#121622] border border-[#323A52] focus:border-[#0095FF] text-[13.5px] font-semibold text-white placeholder-[#5F6984] focus:outline-none"
                      />
                    </label>

                    <label className="flex flex-col gap-1.5">
                      <span className="text-[11.5px] font-bold text-[#B8C2DA]">
                        Last Name <span className="text-[#EC5543]">*</span>
                      </span>
                      <input
                        type="text"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        placeholder="e.g. Ahmed"
                        maxLength={40}
                        required
                        className="h-[44px] px-3.5 rounded-[9px] bg-[#121622] border border-[#323A52] focus:border-[#0095FF] text-[13.5px] font-semibold text-white placeholder-[#5F6984] focus:outline-none"
                      />
                    </label>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-[11.5px] font-bold text-[#B8C2DA]">
                      Mobile Number (WhatsApp / Call) <span className="text-[#EC5543]">*</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <select
                        value={dialCode}
                        onChange={(e) => setDialCode(e.target.value)}
                        aria-label="Country code"
                        className="h-[44px] px-2.5 rounded-[9px] bg-[#121622] border border-[#323A52] focus:border-[#0095FF] text-[12.5px] font-bold text-white focus:outline-none cursor-pointer shrink-0 max-w-[138px]"
                      >
                        {COUNTRY_CODES.map((c) => (
                          <option
                            key={`${c.label}-${c.code}`}
                            value={c.code}
                            className="bg-[#1A1F2E] text-white"
                          >
                            {c.label} {c.code} ({c.name})
                          </option>
                        ))}
                      </select>
                      <input
                        type="tel"
                        inputMode="numeric"
                        value={mobileInput}
                        onChange={(e) =>
                          setMobileInput(e.target.value.replace(/[^0-9\s-]/g, ''))
                        }
                        placeholder="1712345678"
                        maxLength={18}
                        required
                        className="flex-1 min-w-0 h-[44px] px-3.5 rounded-[9px] bg-[#121622] border border-[#323A52] focus:border-[#0095FF] text-[13.5px] font-semibold text-white placeholder-[#5F6984] focus:outline-none tabular-nums"
                      />
                    </div>
                  </div>

                  {/* Agreement Checkbox */}
                  <button
                    type="button"
                    onClick={() => setAgreed((v) => !v)}
                    className="flex items-start gap-2.5 text-left p-3 rounded-[10px] bg-[#121622] border border-[#2C344A] hover:border-[#3D4966] cursor-pointer transition-colors"
                  >
                    <span
                      className={`mt-0.5 w-[18px] h-[18px] rounded-[5px] flex items-center justify-center shrink-0 transition-colors ${
                        agreed
                          ? 'bg-[#0095FF] text-white'
                          : 'border border-[#4B5676] bg-transparent'
                      }`}
                    >
                      {agreed && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                    <span className="text-[11.5px] text-[#A8B3CE] leading-snug">
                      I confirm my personal details are accurate and agree to the community communication policy so the Owner can contact me via live chat, WhatsApp, or phone.
                    </span>
                  </button>

                  <button
                    type="submit"
                    className="h-[46px] rounded-[10px] bg-gradient-to-r from-[#0075FF] to-[#00A2FF] hover:brightness-110 text-white text-[14px] font-extrabold tracking-wide cursor-pointer shadow-[0_8px_24px_rgba(0,149,255,0.3)] transition-all"
                  >
                    Save &amp; Continue
                  </button>
                </motion.form>
              </div>
            </div>
          )}

          {/* STEP 2: SMOOTH LOADING ANIMATION */}
          {!isOwnerInbox && step === 'loading' && (
            <div className="flex-1 flex flex-col items-center justify-center bg-[#0F131D] p-6 text-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center gap-4"
              >
                <div className="relative w-20 h-20 flex items-center justify-center">
                  <motion.div
                    className="absolute inset-0 rounded-full border-4 border-[#0095FF]/20 border-t-[#0095FF]"
                    animate={{ rotate: 360 }}
                    transition={{ duration: 0.9, repeat: Infinity, ease: 'linear' }}
                  />
                  <ChatAvatar name="TRADER RIFAT" isOwner size="md" />
                </div>
                <div>
                  <div className="text-[17px] font-extrabold text-white">
                    Setting up your chat...
                  </div>
                  <div className="text-[12px] text-[#8E96B0] mt-1">
                    Connecting securely with Platform Owner
                  </div>
                </div>
              </motion.div>
            </div>
          )}

          {/* STEP 3: WELCOME TO COMMUNITY ANIMATION */}
          {!isOwnerInbox && step === 'welcome' && (
            <div className="flex-1 flex flex-col items-center justify-center bg-[#0F131D] p-6 text-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.78, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                className="max-w-[380px] w-full rounded-[20px] bg-gradient-to-b from-[#1E2538] to-[#131724] border border-[#0FAF59]/45 p-8 shadow-[0_24px_70px_rgba(15,175,89,0.22)] flex flex-col items-center gap-3.5"
              >
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.12, type: 'spring', stiffness: 320, damping: 16 }}
                  className="w-16 h-16 rounded-full bg-[#0FAF59]/18 border border-[#0FAF59]/60 flex items-center justify-center"
                >
                  <CheckCircle2 className="w-9 h-9 text-[#2CE07F]" />
                </motion.div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F5A623]/15 border border-[#F5A623]/40 text-[#FFC470] text-[10.5px] font-extrabold uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Verified Member</span>
                </div>
                <h2 className="text-[22px] font-extrabold text-white leading-tight">
                  Welcome to Community
                </h2>
                <p className="text-[12.5px] text-[#9EB0D0] leading-relaxed">
                  Hi <strong className="text-white">{savedProfile?.firstName}</strong>, your profile is saved. Opening live chat with{' '}
                  <strong className="text-[#FFD57A]">TRADER RIFAT</strong>...
                </p>
              </motion.div>
            </div>
          )}

          {/* STEP 4: LIVE CHAT VIEW (BOTH CHAT OWNER & OWNER INBOX) */}
          {(isOwnerInbox || step === 'chat') && (
            <>
              {/* TOP HEADER */}
              <header className="shrink-0 bg-[#14171D] border-b border-[#232732] px-3 sm:px-5 py-2.5 z-20">
                <div className="max-w-[1260px] mx-auto flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (isOwnerInbox && selectedChatId && window.innerWidth < 768) {
                          setSelectedChatId('');
                          return;
                        }
                        onClose();
                      }}
                      aria-label="Back"
                      className="w-[36px] h-[36px] rounded-full bg-[#222630] hover:bg-[#2E3442] text-[#DCE1EE] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>

                    {!isOwnerInbox ? (
                      <button
                        type="button"
                        onClick={() => setProfileSheetOpen(true)}
                        className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
                      >
                        <ChatAvatar name="TRADER RIFAT" isOwner size="md" showOnline />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[14.5px] font-extrabold italic tracking-wide text-white group-hover:text-[#77CBFF] transition-colors truncate">
                              TRADER RIFAT
                            </span>
                            <BadgeCheck className="w-4 h-4 text-[#38A1FF] shrink-0" />
                          </div>
                          <div className="text-[11px] flex items-center gap-1.5 truncate">
                            {isOtherSideTyping ? (
                              <span className="text-[#77CBFF] font-semibold">typing...</span>
                            ) : (
                              <>
                                <span
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                    chatSleep.isLiveConnected ? 'bg-[#2CE07F]' : 'bg-[#7D859F]'
                                  }`}
                                />
                                <span
                                  className={
                                    chatSleep.isLiveConnected
                                      ? 'text-[#6FF5AA] font-semibold'
                                      : 'text-[#9AA5BD]'
                                  }
                                >
                                  {chatSleep.isLiveConnected
                                    ? 'Live • Last 3 days'
                                    : 'Sleep Mode'}
                                </span>
                                {chatSleep.isSleeping && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      chatSleep.wake();
                                    }}
                                    className="px-2 py-[1px] rounded-full bg-[#0088FF]/20 border border-[#0088FF]/45 text-[#77CBFF] text-[10px] font-bold cursor-pointer"
                                  >
                                    Wake
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      </button>
                    ) : (
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-[38px] h-[38px] rounded-[9px] bg-[#2B2214] border border-[#F5A623]/55 flex items-center justify-center shrink-0">
                          <MessageSquareText className="w-5 h-5 text-[#FFC470]" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h2 className="text-[15.5px] font-extrabold text-white truncate">
                              Admin Feedback
                            </h2>
                            {totalOwnerUnread > 0 && (
                              <span className="px-2 py-[1px] rounded-full bg-[#EC5543] text-white text-[10px] font-extrabold tabular-nums">
                                {totalOwnerUnread} new
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#8E96B0] flex items-center gap-1.5 truncate">
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                chatSleep.isLiveConnected ? 'bg-[#2CE07F]' : 'bg-[#7D859F]'
                              }`}
                            />
                            <span
                              className={
                                chatSleep.isLiveConnected
                                  ? 'text-[#6FF5AA] font-semibold'
                                  : ''
                              }
                            >
                              {chatSleep.isLiveConnected ? 'Live' : 'Sleep Mode'}
                            </span>
                            <span>&bull; Last 3 days</span>
                            {chatSleep.isSleeping && (
                              <button
                                type="button"
                                onClick={() => chatSleep.wake()}
                                className="px-2 py-[1px] rounded-full bg-[#0088FF]/20 border border-[#0088FF]/45 text-[#77CBFF] text-[10px] font-bold cursor-pointer"
                              >
                                Wake
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!isOwnerInbox && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setChatSearchOpen((v) => !v);
                            setChatSearchQuery('');
                            window.setTimeout(() => searchInputRef.current?.focus(), 140);
                          }}
                          aria-label="Search chat"
                          className="w-[34px] h-[34px] rounded-full bg-[#222630] hover:bg-[#2F3646] text-[#CBD3E6] flex items-center justify-center cursor-pointer"
                        >
                          <Search className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={handleToggleMute}
                          aria-label={isMuted ? 'Unmute notifications' : 'Mute notifications'}
                          className="w-[34px] h-[34px] rounded-full bg-[#222630] hover:bg-[#2F3646] text-[#CBD3E6] flex items-center justify-center cursor-pointer"
                        >
                          {isMuted ? (
                            <BellOff className="w-4 h-4 text-[#FF9B92]" />
                          ) : (
                            <Bell className="w-4 h-4 text-[#77CBFF]" />
                          )}
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="Close"
                      className="w-[34px] h-[34px] rounded-full bg-[#222630] hover:bg-[#EC5543] text-[#CBD3E6] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <X className="w-4 h-4 stroke-[2.6]" />
                    </button>
                  </div>
                </div>

                {/* Expandable In-Chat Search Bar */}
                <AnimatePresence initial={false}>
                  {chatSearchOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="max-w-[1260px] mx-auto pt-2.5 flex items-center gap-2">
                        <div className="relative flex-1">
                          <Search className="w-3.5 h-3.5 text-[#7D859F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            ref={searchInputRef}
                            type="text"
                            value={chatSearchQuery}
                            onChange={(e) => setChatSearchQuery(e.target.value)}
                            placeholder="Search chat history messages..."
                            className="w-full h-[36px] pl-9 pr-8 rounded-full bg-[#1F232D] border border-[#32394A] focus:border-[#4DA3FF] text-[12.5px] font-semibold text-white placeholder-[#7D859F] focus:outline-none"
                          />
                          {chatSearchQuery && (
                            <button
                              type="button"
                              onClick={() => setChatSearchQuery('')}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8E96B0] hover:text-white cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <span className="text-[11px] font-bold text-[#9FB0D0] shrink-0 tabular-nums">
                          {displayedMessages.length} found
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setChatSearchOpen(false);
                            setChatSearchQuery('');
                          }}
                          className="text-[11.5px] font-bold text-[#4DA3FF] hover:underline cursor-pointer shrink-0"
                        >
                          Done
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </header>

              {/* RULES / ERROR / HINT */}
              {(rulesPending || errorMsg || toastHint) && (
                <div className="shrink-0 px-3 sm:px-5 pt-2 bg-[#0B0C0E] z-20">
                  <div
                    className={`max-w-[1260px] mx-auto px-3.5 py-2 rounded-[8px] border text-[12px] font-semibold flex items-center justify-between gap-2 ${
                      toastHint && !rulesPending && !errorMsg
                        ? 'bg-[#1D2B40] border-[#4DA3FF]/45 text-[#9ED4FF]'
                        : 'bg-[#EC5543]/15 border-[#EC5543]/50 text-[#FF9B92]'
                    }`}
                  >
                    <span>
                      {toastHint && !rulesPending && !errorMsg
                        ? toastHint
                        : errorMsg ||
                          'Firestore rules need to be published in Firebase Console for Admin Feedback live chat.'}
                    </span>
                    {errorMsg && (
                      <button
                        type="button"
                        onClick={() => setErrorMsg(null)}
                        className="opacity-80 hover:opacity-100 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* MAIN BODY */}
              <div className="flex-1 min-h-0 flex overflow-hidden">
                {/* LEFT PANE: THREAD LIST (Owner Inbox only) */}
                {isOwnerInbox && (
                  <aside
                    className={`${
                      selectedChatId ? 'hidden md:flex' : 'flex'
                    } w-full md:w-[330px] shrink-0 flex-col bg-[#14171D] border-r border-[#232732] overflow-hidden`}
                  >
                    <div className="p-3 border-b border-[#232732]">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-[#7D859F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search name, phone, email..."
                          className="w-full h-[36px] pl-8 pr-3 rounded-full bg-[#1E222B] border border-[#303645] focus:border-[#F5A623] text-[12px] text-white placeholder-[#6D758F] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex-1 overflow-y-auto dark-scroll divide-y divide-[#1F242E]">
                      {filteredChats.length === 0 ? (
                        <div className="py-12 px-5 text-center">
                          <MessageSquareText className="w-8 h-8 text-[#4E5A78] mx-auto mb-2.5" />
                          <div className="text-[13px] font-bold text-white">
                            No feedback messages yet
                          </div>
                          <div className="text-[11.5px] text-[#7D859F] mt-1">
                            When any Admin submits details in Chat Owner, their thread appears here live.
                          </div>
                        </div>
                      ) : (
                        filteredChats.map((chat) => {
                          const active = chat.chatId === selectedChatId;
                          const adminTyping =
                            chat.adminTypingAtMs > 0 &&
                            nowTick - chat.adminTypingAtMs <= TYPING_FRESH_MS;
                          return (
                            <button
                              key={chat.chatId}
                              type="button"
                              onClick={() => setSelectedChatId(chat.chatId)}
                              className={`w-full px-3.5 py-3 flex items-start gap-3 text-left transition-colors cursor-pointer ${
                                active ? 'bg-[#222836]' : 'hover:bg-[#1B202C]'
                              }`}
                            >
                              <ChatAvatar
                                src={chat.senderAvatar}
                                name={chat.senderName}
                                showOnline
                              />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[13px] font-bold text-white truncate">
                                    {chat.senderName}
                                  </span>
                                  <span className="text-[10.5px] text-[#7D859F] shrink-0 tabular-nums">
                                    {formatRelativeDay(chat.lastMessageAtMs)}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-2 mt-0.5">
                                  <span
                                    className={`text-[11.5px] truncate ${
                                      adminTyping
                                        ? 'text-[#77CBFF] font-semibold'
                                        : chat.unreadByOwner > 0
                                        ? 'text-white font-semibold'
                                        : 'text-[#8E96B0]'
                                    }`}
                                  >
                                    {adminTyping
                                      ? 'typing...'
                                      : chat.lastMessageText || 'Joined community'}
                                  </span>
                                  {chat.unreadByOwner > 0 && (
                                    <span className="min-w-[19px] h-[19px] px-1.5 rounded-full bg-[#EC5543] text-white text-[10px] font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                                      {chat.unreadByOwner}
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                  <span className="px-1.5 py-[1px] rounded-[3px] bg-[#0F1218] border border-[#2E3545] text-[9.5px] font-bold text-[#9FB0D0] uppercase">
                                    {chat.senderRoleLabel}
                                  </span>
                                  {chat.senderPhone && (
                                    <span className="text-[10px] text-[#6FF5AA] font-semibold tabular-nums truncate">
                                      {chat.senderPhone}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </aside>
                )}

                {/* RIGHT PANE: ACTIVE CHAT WITH IMAGE-2 DOODLE WALLPAPER & BOLD COMPOSER */}
                <section
                  className={`${
                    isOwnerInbox && !selectedChatId ? 'hidden md:flex' : 'flex'
                  } flex-1 min-w-0 flex-col bg-[#0B0C0E] overflow-hidden relative`}
                >
                  {isOwnerInbox && !activeChat ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-[#0F1218]">
                      <div className="w-14 h-14 rounded-2xl bg-[#1F2430] border border-[#323A4E] flex items-center justify-center mb-3">
                        <MessageSquareText className="w-7 h-7 text-[#FFC470]" />
                      </div>
                      <div className="text-[15px] font-bold text-white">
                        Select an Admin conversation
                      </div>
                      <div className="text-[12px] text-[#8E96B0] mt-1 max-w-[300px]">
                        Pick any thread on the left to read messages or contact them on WhatsApp.
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Owner Inbox Active Contact Sub-Bar (with WhatsApp phone link!) */}
                      {isOwnerInbox && activeChat && (
                        <div className="shrink-0 px-4 py-2.5 bg-[#12161E] border-b border-[#222733] flex flex-wrap items-center justify-between gap-2 z-10">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ChatAvatar
                              src={activeChat.senderAvatar}
                              name={activeChat.senderName}
                              size="sm"
                              showOnline
                            />
                            <div className="min-w-0">
                              <div className="text-[13px] font-bold text-white truncate flex items-center gap-1.5">
                                <span>{activeChat.senderName}</span>
                                <span className="px-1.5 py-[1px] rounded-[3px] bg-[#8F4DFF]/20 border border-[#A36BFF]/45 text-[#D8B8FF] text-[9px] font-extrabold uppercase">
                                  {activeChat.senderRoleLabel}
                                </span>
                              </div>
                              <div className="text-[10.5px] text-[#8E96B0] truncate">
                                {activeChat.senderEmail} &bull; UID #{activeChat.accountUid}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {activeChat.senderPhone && (
                              <a
                                href={phoneToWaLink(activeChat.senderPhone)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="h-[30px] px-2.5 rounded-full bg-[#0FAF59]/18 hover:bg-[#0FAF59]/30 border border-[#0FAF59]/50 text-[#6FF5AA] text-[11px] font-bold inline-flex items-center gap-1.5"
                              >
                                <Phone className="w-3 h-3" />
                                <span className="tabular-nums">{activeChat.senderPhone}</span>
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setChatSearchOpen((v) => !v);
                                setChatSearchQuery('');
                              }}
                              aria-label="Search messages"
                              className="w-[30px] h-[30px] rounded-full bg-[#222733] hover:bg-[#313849] text-[#CBD3E6] flex items-center justify-center cursor-pointer"
                            >
                              <Search className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}

                      {/* CHAT AREA — SEAMLESS DARK DOODLE WALLPAPER (matches bottom composer cleanly) */}
                      <div
                        className="flex-1 min-h-0 relative overflow-hidden"
                        style={DOODLE_BG_STYLE}
                      >
                        <div
                          onClick={() => chatSleep.keepAlive()}
                          className="relative z-10 h-full overflow-y-auto dark-scroll px-3.5 sm:px-5 py-4 flex flex-col gap-3"
                        >
                          {displayedMessages.length === 0 ? (
                            <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-8">
                              <div className="px-5 py-5 rounded-[18px] bg-[#14171D]/88 backdrop-blur-sm border border-[#2C313C] max-w-[360px] flex flex-col items-center">
                                <ChatAvatar
                                  name={isOwnerInbox ? activeChat?.senderName || 'Admin' : 'TRADER RIFAT'}
                                  isOwner={!isOwnerInbox}
                                  size="md"
                                />
                                <div className="text-[14px] font-extrabold text-white mt-3">
                                  {chatSearchOpen && chatSearchQuery
                                    ? 'No matching messages found'
                                    : isOwnerInbox
                                    ? 'No messages in this thread yet'
                                    : 'Say hello to TRADER RIFAT'}
                                </div>
                                <div className="text-[12px] text-[#9EA8BF] mt-1">
                                  {chatSearchOpen && chatSearchQuery
                                    ? 'Try another keyword to search your history.'
                                    : isOwnerInbox
                                    ? 'Send a reply below to start the conversation.'
                                    : 'Your messages go live straight to VIP Access → Admin Feedback.'}
                                </div>

                                {!isOwnerInbox && !chatSearchOpen && (
                                  <div className="flex flex-wrap justify-center gap-1.5 mt-4">
                                    {QUICK_FEEDBACK_PROMPTS.map((prompt) => (
                                      <button
                                        key={prompt}
                                        type="button"
                                        onClick={() => void handleSend(prompt)}
                                        className="px-3 py-1.5 rounded-full bg-[#222630] hover:bg-[#2E3544] border border-[#363D4E] text-[11px] font-bold text-[#DCE3F2] cursor-pointer transition-colors"
                                      >
                                        {prompt}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          ) : (
                            displayedMessages.map((msg) => {
                              const mine = isOwnerInbox
                                ? msg.senderRole === 'owner'
                                : msg.senderRole === 'admin';
                              const isImg = msg.mediaType === 'image' && Boolean(msg.mediaData);
                              const isVoice = msg.mediaType === 'voice' && Boolean(msg.mediaData);
                              return (
                                <motion.div
                                  key={msg.messageId}
                                  initial={{ opacity: 0, y: 6 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  transition={{ duration: 0.16 }}
                                  className={`flex items-end gap-2 ${
                                    mine ? 'justify-end' : 'justify-start'
                                  }`}
                                >
                                  {!mine && (
                                    <ChatAvatar
                                      src={msg.senderAvatar}
                                      name={msg.senderName}
                                      isOwner={msg.senderRole === 'owner'}
                                      size="sm"
                                    />
                                  )}
                                  <div
                                    className={`max-w-[78%] sm:max-w-[66%] flex flex-col ${
                                      mine ? 'items-end' : 'items-start'
                                    }`}
                                  >
                                    {!mine && (
                                      <span className="text-[10.5px] font-bold text-[#B8C4DD] mb-1 px-1 drop-shadow">
                                        {msg.senderRole === 'owner'
                                          ? 'TRADER RIFAT'
                                          : msg.senderName}
                                      </span>
                                    )}
                                    <div
                                      className={`${
                                        isImg ? 'p-1.5' : 'px-3.5 py-2.5'
                                      } rounded-[16px] text-[13.5px] font-semibold leading-snug whitespace-pre-wrap break-words shadow-md border ${
                                        mine
                                          ? 'bg-[#005C4B] border-[#0D7A66]/70 text-white rounded-br-[4px]'
                                          : 'bg-[#1F2329]/95 border-[#323845] text-[#F1F5FD] rounded-bl-[4px]'
                                      }`}
                                    >
                                      {isImg ? (
                                        <button
                                          type="button"
                                          onClick={() => setLightboxImage(msg.mediaData || null)}
                                          className="block rounded-[11px] overflow-hidden cursor-pointer"
                                        >
                                          <img
                                            src={msg.mediaData}
                                            alt="Sent photo"
                                            className="max-w-[230px] max-h-[260px] object-cover block"
                                          />
                                        </button>
                                      ) : isVoice ? (
                                        <VoiceMessagePlayer
                                          src={msg.mediaData || ''}
                                          durationSec={msg.mediaDurationSec}
                                          mine={mine}
                                        />
                                      ) : (
                                        msg.text
                                      )}
                                    </div>
                                    <span className="text-[10px] font-semibold text-[#9EA8BE] mt-1 px-1 tabular-nums drop-shadow">
                                      {formatChatTime(msg.createdAtMs)}
                                    </span>
                                  </div>
                                  {mine && (
                                    <ChatAvatar
                                      src={msg.senderAvatar || currentAvatar}
                                      name={msg.senderName}
                                      isOwner={isOwnerInbox}
                                      size="sm"
                                    />
                                  )}
                                </motion.div>
                              );
                            })
                          )}

                          {isOtherSideTyping && (
                            <TypingBubble
                              label={
                                isOwnerInbox
                                  ? `${activeChat?.senderName || 'Admin'} is typing...`
                                  : 'TRADER RIFAT is typing...'
                              }
                              avatarSrc={isOwnerInbox ? activeChat?.senderAvatar : undefined}
                              isOwner={!isOwnerInbox}
                            />
                          )}
                          <div ref={bottomRef} />
                        </div>
                      </div>

                      {/* Hidden file inputs for Gallery (+ max 1MB) and Camera fallback */}
                      <input
                        ref={galleryInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleGalleryFileChange(e)}
                        className="hidden"
                      />
                      <input
                        ref={cameraFallbackInputRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={(e) => void handleGalleryFileChange(e)}
                        className="hidden"
                      />

                      {/* POPUP: Emoji / Sticker Picker */}
                      <AnimatePresence>
                        {emojiMenuOpen && (
                          <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 10 }}
                            className="shrink-0 bg-[#111316] border-t border-[#22262E] px-3.5 py-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar z-20"
                          >
                            {QUICK_EMOJIS.map((em) => (
                              <button
                                key={em}
                                type="button"
                                onClick={() => {
                                  chatSleep.wake();
                                  setDraft((prev) => `${prev}${em}`);
                                  notifyTyping(`${draft}${em}`);
                                }}
                                className="w-9 h-9 rounded-full bg-[#20242E] hover:bg-[#2F3545] text-[18px] flex items-center justify-center shrink-0 cursor-pointer"
                              >
                                {em}
                              </button>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* BOLD BOTTOM COMPOSER BAR — SEAMLESSLY BLENDED WITH DOODLE WALLPAPER */}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleSend();
                        }}
                        className="shrink-0 bg-[#0E0F10] px-2.5 sm:px-4 py-2.5 flex items-center gap-2 sm:gap-2.5 z-20"
                      >
                        {isRecordingVoice ? (
                          <div className="flex-1 h-[42px] px-4 rounded-full bg-[#1C1417] border border-[#EC5543]/60 flex items-center gap-3">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#EC5543] animate-pulse shrink-0" />
                            <div className="flex-1 flex flex-col gap-1 min-w-0">
                              <div className="flex items-center justify-between text-[11px] font-bold text-[#FF9B92] tabular-nums">
                                <span className="truncate">Recording... release to send</span>
                                <span>
                                  {formatDurationLabel(voiceElapsedSec)} / 0:{MAX_VOICE_SEC}
                                </span>
                              </div>
                              <div className="h-1 rounded-full bg-white/15 overflow-hidden">
                                <div
                                  className="h-full bg-[#EC5543] transition-[width] duration-100"
                                  style={{
                                    width: `${Math.min(100, (voiceElapsedSec / MAX_VOICE_SEC) * 100)}%`,
                                  }}
                                />
                              </div>
                            </div>
                          </div>
                        ) : (
                          <>
                            {/* + button -> Opens Gallery Picker (low quality, max 1 MB) */}
                            <button
                              type="button"
                              disabled={mediaBusy || sending}
                              onClick={() => {
                                setEmojiMenuOpen(false);
                                galleryInputRef.current?.click();
                              }}
                              aria-label="Send photo from gallery"
                              title="Send photo (max 1 MB)"
                              className="w-[36px] h-[36px] rounded-full flex items-center justify-center shrink-0 cursor-pointer text-[#EAECEF] hover:bg-[#1E2128] transition-colors disabled:opacity-50"
                            >
                              {mediaBusy ? (
                                <RefreshCw className="w-5 h-5 animate-spin text-[#77CBFF]" />
                              ) : (
                                <Plus className="w-6 h-6 stroke-[2.2]" />
                              )}
                            </button>

                            <div className="flex-1 min-w-0 h-[42px] rounded-full bg-[#1F2124] border border-[#2D3036] focus-within:border-[#4B515E] flex items-center pl-4 pr-2.5 gap-2 transition-colors">
                              <input
                                type="text"
                                value={draft}
                                onFocus={() => chatSleep.wake()}
                                onChange={(e) => {
                                  chatSleep.keepAlive();
                                  setDraft(e.target.value);
                                  notifyTyping(e.target.value);
                                }}
                                placeholder="Message"
                                maxLength={2000}
                                className="flex-1 min-w-0 bg-transparent text-[15px] font-bold text-white placeholder-[#7C828D] focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => setEmojiMenuOpen((v) => !v)}
                                aria-label="Emoji picker"
                                className="w-[30px] h-[30px] rounded-full flex items-center justify-center text-[#D4D8DF] hover:text-white cursor-pointer shrink-0"
                              >
                                <Sticker className="w-5 h-5 stroke-[2]" />
                              </button>
                            </div>

                            {/* Camera button -> Opens live camera capture modal */}
                            <button
                              type="button"
                              disabled={mediaBusy || sending}
                              onClick={() => {
                                setEmojiMenuOpen(false);
                                setCapturedPreview(null);
                                setCameraError(null);
                                setCameraModalOpen(true);
                              }}
                              aria-label="Open camera"
                              title="Take photo"
                              className="w-[36px] h-[36px] rounded-full flex items-center justify-center text-[#EAECEF] hover:bg-[#1E2128] shrink-0 cursor-pointer disabled:opacity-50"
                            >
                              <Camera className="w-5 h-5 stroke-[2.1]" />
                            </button>
                          </>
                        )}

                        {draft.trim() && !isRecordingVoice ? (
                          <button
                            type="submit"
                            disabled={sending}
                            aria-label="Send message"
                            className="w-[40px] h-[40px] rounded-full bg-white hover:bg-[#E7EBEF] text-[#0B0C0E] flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-95 disabled:opacity-60"
                          >
                            <Send className="w-4.5 h-4.5 stroke-[2.4]" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onPointerDown={() => void handleVoicePointerDown()}
                            onPointerUp={() => finalizeVoiceRecording()}
                            onPointerLeave={() => {
                              if (isRecordingVoice) finalizeVoiceRecording();
                            }}
                            onPointerCancel={() => {
                              if (isRecordingVoice) finalizeVoiceRecording();
                            }}
                            onContextMenu={(e) => e.preventDefault()}
                            aria-label="Hold to record voice message (max 10s)"
                            title="Hold to record voice (max 10s)"
                            className={`w-[40px] h-[40px] rounded-full flex items-center justify-center shrink-0 cursor-pointer touch-none select-none transition-transform ${
                              isRecordingVoice
                                ? 'bg-[#EC5543] text-white scale-110 shadow-[0_0_18px_rgba(236,85,67,0.55)]'
                                : 'bg-white hover:bg-[#E7EBEF] text-[#0B0C0E] active:scale-95'
                            }`}
                          >
                            <Mic className="w-5 h-5 stroke-[2.3]" />
                          </button>
                        )}
                      </form>
                    </>
                  )}
                </section>
              </div>
            </>
          )}

          {/* LIVE CAMERA CAPTURE MODAL */}
          <AnimatePresence>
            {cameraModalOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[155] bg-black flex flex-col"
              >
                <div className="px-4 py-3 flex items-center justify-between bg-black/80 border-b border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      stopCameraStream();
                      setCapturedPreview(null);
                      setCameraModalOpen(false);
                    }}
                    className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                    aria-label="Close camera"
                  >
                    <X className="w-5 h-5" />
                  </button>
                  <span className="text-[14px] font-bold text-white">Camera</span>
                  <button
                    type="button"
                    onClick={() => {
                      setCapturedPreview(null);
                      setCameraFacing((f) => (f === 'environment' ? 'user' : 'environment'));
                    }}
                    className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                    aria-label="Switch camera"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 flex items-center justify-center relative overflow-hidden bg-black">
                  {cameraError ? (
                    <div className="px-6 text-center text-[13px] font-semibold text-[#FF9B92]">
                      {cameraError}
                    </div>
                  ) : capturedPreview ? (
                    <img
                      src={capturedPreview}
                      alt="Captured preview"
                      className="max-w-full max-h-full object-contain"
                    />
                  ) : (
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      autoPlay
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>

                <div className="px-6 py-5 bg-black/90 border-t border-white/10 flex items-center justify-center gap-4">
                  {capturedPreview ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setCapturedPreview(null)}
                        className="h-[44px] px-5 rounded-full bg-white/15 hover:bg-white/25 text-white text-[13px] font-bold cursor-pointer"
                      >
                        Retake
                      </button>
                      <button
                        type="button"
                        disabled={mediaBusy || sending}
                        onClick={async () => {
                          const data = capturedPreview;
                          setCameraModalOpen(false);
                          setCapturedPreview(null);
                          await sendMediaMessage({
                            mediaType: 'image',
                            mediaData: data,
                            label: '📷 Photo',
                          });
                        }}
                        className="h-[44px] px-6 rounded-full bg-[#0095FF] hover:bg-[#1AA2FF] text-white text-[13px] font-extrabold inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                        <span>Send Photo</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={handleCaptureCameraFrame}
                      aria-label="Capture photo"
                      className="w-[68px] h-[68px] rounded-full border-4 border-white bg-white/20 hover:bg-white/35 flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                    >
                      <span className="w-[52px] h-[52px] rounded-full bg-white block" />
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* IMAGE LIGHTBOX */}
          <AnimatePresence>
            {lightboxImage && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setLightboxImage(null)}
                className="fixed inset-0 z-[160] bg-black/95 flex items-center justify-center p-4"
              >
                <button
                  type="button"
                  onClick={() => setLightboxImage(null)}
                  aria-label="Close image preview"
                  className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
                <img
                  src={lightboxImage}
                  alt="Full preview"
                  onClick={(e) => e.stopPropagation()}
                  className="max-w-full max-h-full rounded-[10px] object-contain"
                />
              </motion.div>
            )}
          </AnimatePresence>

          {/* OWNER PROFILE SHEET — MATCHING UPLOADED IMAGE 1 (GOLDEN CROWN AVATAR, NO BLOCK USER) */}
          <AnimatePresence>
            {!isOwnerInbox && profileSheetOpen && (
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 24 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 z-[140] bg-[#000000] flex flex-col overflow-y-auto dark-scroll"
              >
                {/* Top Slate Blue-Grey Hero */}
                <div className="bg-gradient-to-b from-[#455666] via-[#3A4A5A] to-[#2E3C49] px-4 pt-5 pb-6 relative shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setProfileSheetOpen(false);
                    }}
                    aria-label="Back to chat"
                    className="w-10 h-10 rounded-full bg-black/25 hover:bg-black/40 border border-white/10 text-white flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>

                  <div className="flex flex-col items-center text-center -mt-3">
                    {/* Golden crown avatar preserved per user request */}
                    <ChatAvatar name="TRADER RIFAT" isOwner size="lg" />

                    <div className="flex items-center gap-2 mt-3.5">
                      <h3 className="text-[24px] font-black italic tracking-wide text-white uppercase font-serif">
                        TRADER RIFAT
                      </h3>
                      <BadgeCheck className="w-5.5 h-5.5 text-[#38A1FF] fill-[#38A1FF]/20 shrink-0" />
                    </div>
                    <div className="text-[14px] text-[#CBD6E2] mt-0.5 font-medium">
                      last seen recently
                    </div>
                  </div>

                  {/* 5 Action Tiles Row */}
                  <div className="max-w-[520px] mx-auto grid grid-cols-5 gap-2 sm:gap-3 mt-6 relative">
                    <a
                      href={TELEGRAM_LINK}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-[12px] bg-[#4F6172]/85 hover:bg-[#5B6F82] py-2.5 flex flex-col items-center justify-center gap-1 text-white transition-colors"
                    >
                      <Phone className="w-5 h-5 fill-white/90" />
                      <span className="text-[11px] font-medium">call</span>
                    </a>

                    <a
                      href={TELEGRAM_LINK}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-[12px] bg-[#4F6172]/85 hover:bg-[#5B6F82] py-2.5 flex flex-col items-center justify-center gap-1 text-white transition-colors"
                    >
                      <Video className="w-5 h-5 fill-white/90" />
                      <span className="text-[11px] font-medium">video</span>
                    </a>

                    <button
                      type="button"
                      onClick={handleToggleMute}
                      className="rounded-[12px] bg-[#4F6172]/85 hover:bg-[#5B6F82] py-2.5 flex flex-col items-center justify-center gap-1 text-white cursor-pointer transition-colors"
                    >
                      {isMuted ? (
                        <BellOff className="w-5 h-5 text-[#FFB0A8]" />
                      ) : (
                        <Bell className="w-5 h-5 fill-white/90" />
                      )}
                      <span className="text-[11px] font-medium">
                        {isMuted ? 'unmute' : 'mute'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleOpenChatSearchFromProfile}
                      className="rounded-[12px] bg-[#4F6172]/85 hover:bg-[#5B6F82] py-2.5 flex flex-col items-center justify-center gap-1 text-white cursor-pointer transition-colors"
                    >
                      <Search className="w-5 h-5 stroke-[2.3]" />
                      <span className="text-[11px] font-medium">search</span>
                    </button>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setMoreMenuOpen((v) => !v)}
                        className="w-full rounded-[12px] bg-[#4F6172]/85 hover:bg-[#5B6F82] py-2.5 flex flex-col items-center justify-center gap-1 text-white cursor-pointer transition-colors"
                      >
                        <MoreHorizontal className="w-5 h-5 stroke-[2.5]" />
                        <span className="text-[11px] font-medium">more</span>
                      </button>

                      <AnimatePresence>
                        {moreMenuOpen && (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.94, y: -4 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.94, y: -4 }}
                            className="absolute right-0 top-[calc(100%+8px)] w-[210px] rounded-[12px] bg-[#1C1E23] border border-[#323640] shadow-[0_18px_48px_rgba(0,0,0,0.65)] py-1.5 z-50 overflow-hidden"
                          >
                            {OWNER_MORE_LINKS.map((item) => (
                              <a
                                key={item.label}
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => setMoreMenuOpen(false)}
                                className="px-3.5 py-2.5 text-[13px] font-semibold text-white hover:bg-[#2A2F3A] flex items-center justify-between gap-2 transition-colors"
                              >
                                <span className="truncate">{item.label}</span>
                                <ExternalLink className="w-3.5 h-3.5 text-[#4DA3FF] shrink-0" />
                              </a>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </div>

                {/* Bottom Black Card Container (EXACT Image 1 rows, NO Block User) */}
                <div className="flex-1 bg-[#000000] px-3 sm:px-6 py-4">
                  <div className="max-w-[560px] mx-auto rounded-[18px] bg-[#16171A] border border-[#24262C] divide-y divide-[#25272E] overflow-hidden">
                    {/* username */}
                    <a
                      href={TELEGRAM_LINK}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-5 py-4 flex items-center justify-between gap-3 hover:bg-[#1D1F24] transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-[12px] text-[#9A9FA8]">username</div>
                        <div className="text-[16px] font-semibold text-[#4DA3FF] mt-0.5 truncate">
                          @Trader_rifat_132
                        </div>
                      </div>
                      <QrCode className="w-6 h-6 text-[#4DA3FF] shrink-0" />
                    </a>

                    {/* bio */}
                    <div className="px-5 py-4">
                      <div className="text-[12px] text-[#9A9FA8]">bio</div>
                      <div className="text-[15.5px] font-medium text-white mt-0.5 leading-snug">
                        Stay connected with us 💡 join us now{' '}
                        <a
                          href={COMMUNITY_LINK}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#4DA3FF] underline break-all"
                        >
                          {COMMUNITY_LINK}
                        </a>
                      </div>
                    </div>

                    {/* location */}
                    <div className="px-5 py-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[12px] text-[#9A9FA8]">location</div>
                        <div className="text-[15.5px] font-medium text-white mt-0.5 truncate">
                          traderrifatfx@gmail.com
                        </div>
                      </div>
                      <div className="w-[58px] h-[58px] rounded-[14px] bg-gradient-to-br from-[#2B3B5E] via-[#21304C] to-[#1A2438] border border-[#3B4E75] flex items-center justify-center shrink-0">
                        <div className="w-8 h-8 rounded-full bg-[#EC5543]/20 flex items-center justify-center">
                          <MapPin className="w-5 h-5 text-[#FF6B5B] fill-[#FF6B5B]/30" />
                        </div>
                      </div>
                    </div>

                    {/* Add to Contacts -> Telegram link (NO Block User below!) */}
                    <a
                      href={TELEGRAM_LINK}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-5 py-4 flex items-center gap-2.5 text-[16px] font-semibold text-[#4DA3FF] hover:bg-[#1D1F24] transition-colors"
                    >
                      <UserPlus className="w-4.5 h-4.5" />
                      <span>Add to Contacts</span>
                    </a>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
