import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Database,
  Eye,
  Lock,
  Megaphone,
  PauseCircle,
  Power,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  UserX,
  Wrench,
  X,
} from 'lucide-react';
import {
  CloudBrokerMaintenanceConfig,
  DEFAULT_BROKER_MAINTENANCE_CONFIG,
  sanitizeBrokerSupportUrl,
} from '../firebase';
import {
  publishBrokerMaintenanceConfig,
  refreshBrokerMaintenanceConfig,
} from '../utils/brokerMaintenanceStore';
import {
  FirestoreQuotaLockState,
  probeFirestoreQuotaHealth,
} from '../utils/firestoreQuotaMonitor';
import { useBackHandler } from '../utils/backNavigation';
import { UnderMaintenanceScreen } from './UnderMaintenanceScreen';

interface BrokerMaintenanceOverlayProps {
  open: boolean;
  config: CloudBrokerMaintenanceConfig;
  quotaState: FirestoreQuotaLockState;
  isCloudAdminConnected: boolean;
  onClose: () => void;
}

const REASON_PRESETS = [
  'Platform Update',
  'Scheduled Maintenance',
  'Server Optimization',
  'Security Patch',
  'Database Upgrade',
  'Emergency Freeze',
] as const;

const DURATION_PRESETS = [
  { label: 'Indefinite', minutes: 0 },
  { label: '15 min', minutes: 15 },
  { label: '30 min', minutes: 30 },
  { label: '1 hour', minutes: 60 },
  { label: '3 hours', minutes: 180 },
] as const;

function ToggleRow({
  title,
  description,
  checked,
  onChange,
  accent = 'green',
  icon,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  accent?: 'green' | 'amber' | 'red' | 'blue';
  icon?: React.ReactNode;
}) {
  const activeBg =
    accent === 'red'
      ? 'bg-[#EC5543]'
      : accent === 'amber'
      ? 'bg-[#F59E0B]'
      : accent === 'blue'
      ? 'bg-[#0095FF]'
      : 'bg-[#0FAF59]';

  return (
    <div className="bg-[#181C29] border border-[#2C3348] rounded-[10px] px-4 py-3.5 flex items-center justify-between gap-4">
      <div className="flex items-start gap-3 min-w-0">
        {icon && <div className="mt-0.5 shrink-0">{icon}</div>}
        <div className="min-w-0">
          <div className="text-[13px] font-extrabold text-white leading-snug">{title}</div>
          <p className="text-[11.5px] text-[#8E96B0] mt-0.5 leading-relaxed">{description}</p>
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-[48px] h-[26px] rounded-full shrink-0 transition-colors cursor-pointer ${
          checked ? activeBg : 'bg-[#323A52]'
        }`}
      >
        <span
          className={`absolute top-[3px] left-[3px] w-[20px] h-[20px] rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-[22px]' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

export const BrokerMaintenanceOverlay: React.FC<BrokerMaintenanceOverlayProps> = ({
  open,
  config,
  quotaState,
  isCloudAdminConnected,
  onClose,
}) => {
  const [draft, setDraft] = useState<CloudBrokerMaintenanceConfig>(config);
  const [saving, setSaving] = useState(false);
  const [checkingQuota, setCheckingQuota] = useState(false);
  const [refreshingConfig, setRefreshingConfig] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (open) {
      setDraft({ ...DEFAULT_BROKER_MAINTENANCE_CONFIG, ...config });
      setNotice(null);
      setPreviewOpen(false);
      setNowMs(Date.now());
    }
  }, [open, config]);

  useEffect(() => {
    if (!open && !previewOpen) return;
    if (draft.estimatedReturnAtMs <= 0) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open, previewOpen, draft.estimatedReturnAtMs]);

  useBackHandler(previewOpen, () => setPreviewOpen(false), 55);

  const previewRemainingMs = useMemo(
    () =>
      draft.estimatedReturnAtMs > 0
        ? Math.max(0, draft.estimatedReturnAtMs - nowMs)
        : 0,
    [draft.estimatedReturnAtMs, nowMs]
  );

  const handleApplyDurationPreset = (minutes: number) => {
    if (minutes <= 0) {
      setDraft((prev) => ({ ...prev, estimatedReturnAtMs: 0 }));
      return;
    }
    setNowMs(Date.now());
    setDraft((prev) => ({
      ...prev,
      estimatedReturnAtMs: Date.now() + minutes * 60_000,
    }));
  };

  const handlePublish = async () => {
    if (!isCloudAdminConnected) {
      setNotice({
        ok: false,
        text: 'Please sign in with a verified Admin Google account to publish changes live.',
      });
      return;
    }
    if (draft.showSupportLink && draft.supportUrl.trim() && !sanitizeBrokerSupportUrl(draft.supportUrl)) {
      setNotice({
        ok: false,
        text: 'Support URL must start with https:// (for example https://t.me/your_support).',
      });
      return;
    }

    setSaving(true);
    setNotice(null);
    try {
      const saved = await publishBrokerMaintenanceConfig({
        maintenanceEnabled: draft.maintenanceEnabled,
        headline: draft.headline,
        message: draft.message,
        subBadge: draft.subBadge,
        maintenanceReason: draft.maintenanceReason,
        estimatedReturnAtMs: draft.estimatedReturnAtMs,
        autoDisableOnReturn: draft.autoDisableOnReturn,
        showSupportLink: draft.showSupportLink,
        supportUrl: draft.supportUrl,
        supportLabel: draft.supportLabel,
        allowRetryButton: draft.allowRetryButton,
        tradingPaused: draft.tradingPaused,
        readOnlyMode: draft.readOnlyMode,
        blockNewRegistrations: draft.blockNewRegistrations,
        bannerNoticeEnabled: draft.bannerNoticeEnabled,
        bannerNoticeText: draft.bannerNoticeText,
      });
      setDraft(saved);
      setNotice({
        ok: true,
        text: saved.maintenanceEnabled
          ? 'Published live! The trading website is now UNDER MAINTENANCE for all visitors. Admin Dashboard remains open.'
          : 'Published live! The trading website is ONLINE and all broker settings are synced in real time.',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes('quota') || msg.toLowerCase().includes('resource')) {
        setNotice({
          ok: false,
          text: 'Firebase daily quota is currently exhausted. Admin Dashboard stays open, and live sync will resume when quota resets.',
        });
      } else if (msg.includes('permission-denied') || msg.includes('PERMISSION_DENIED')) {
        setNotice({
          ok: false,
          text: 'Permission denied. Please ensure latest Firestore rules are deployed and your account is a verified Admin.',
        });
      } else {
        setNotice({
          ok: false,
          text: 'Could not save Broker Maintenance settings right now. Please try again.',
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCheckQuota = async () => {
    setCheckingQuota(true);
    setNotice(null);
    try {
      const healthy = await probeFirestoreQuotaHealth();
      setNotice({
        ok: healthy,
        text: healthy
          ? 'Firebase Firestore quota is healthy! Live maintenance sync is active.'
          : 'Firebase daily quota is exhausted. Trading website automatically shows Under Maintenance while Admin Dashboard stays open.',
      });
    } finally {
      setCheckingQuota(false);
    }
  };

  const handleRefreshCloud = async () => {
    setRefreshingConfig(true);
    setNotice(null);
    try {
      const latest = await refreshBrokerMaintenanceConfig();
      setDraft(latest);
      setNotice({
        ok: true,
        text: 'Synced latest Broker Maintenance configuration from Firestore.',
      });
    } catch {
      setNotice({
        ok: false,
        text: 'Could not refresh right now. Showing cached settings.',
      });
    } finally {
      setRefreshingConfig(false);
    }
  };

  const lastUpdatedLabel =
    draft.updatedAtMs > 0
      ? new Date(draft.updatedAtMs).toLocaleString('en-GB', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : 'Not published yet';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="keep-light-text fixed inset-0 z-[125] bg-[#151824] flex flex-col overflow-hidden select-none"
        >
          {/* Header */}
          <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
            <div className="max-w-[1040px] mx-auto flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Back"
                  className="w-[38px] h-[38px] rounded-[7px] bg-[#252B3E] hover:bg-[#323A52] border border-[#363F5B] text-[#DCE1EE] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>

                <div
                  className={`w-[40px] h-[40px] rounded-[8px] border flex items-center justify-center shrink-0 ${
                    draft.maintenanceEnabled
                      ? 'bg-[#331B1C] border-[#EC5543]/60'
                      : 'bg-[#132920] border-[#0FAF59]/55'
                  }`}
                >
                  <Wrench
                    className={`w-5 h-5 ${
                      draft.maintenanceEnabled ? 'text-[#FF8C82]' : 'text-[#2CE07F]'
                    }`}
                  />
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[16px] sm:text-[18px] font-extrabold text-white truncate">
                      Broker Maintenance
                    </h2>
                    <span
                      className={`px-2 py-[2px] rounded-[4px] border text-[10px] font-extrabold uppercase ${
                        draft.maintenanceEnabled
                          ? 'bg-[#EC5543]/20 border-[#EC5543]/55 text-[#FF9B92]'
                          : 'bg-[#0FAF59]/18 border-[#0FAF59]/45 text-[#6FF5AA]'
                      }`}
                    >
                      {draft.maintenanceEnabled ? 'Maintenance ON' : 'Website Live'}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[#8E96B0] truncate mt-0.5">
                    Last updated: {lastUpdatedLabel}
                    {draft.updatedByEmail ? ` • ${draft.updatedByEmail}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="h-[38px] px-3.5 rounded-[7px] bg-[#252B3E] hover:bg-[#323A52] border border-[#363F5B] text-[#DCE1EE] text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Eye className="w-4 h-4 text-[#5FB8FF]" />
                  <span className="hidden sm:inline">Preview</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleRefreshCloud()}
                  disabled={refreshingConfig}
                  title="Sync from Firestore"
                  className="w-[38px] h-[38px] rounded-[7px] bg-[#252B3E] hover:bg-[#323A52] border border-[#363F5B] text-[#DCE1EE] flex items-center justify-center cursor-pointer disabled:opacity-60 transition-colors"
                >
                  <RefreshCw className={`w-4 h-4 ${refreshingConfig ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="w-[38px] h-[38px] rounded-[7px] bg-[#282E42] hover:bg-[#EC5543] border border-[#353E58] hover:border-[#EC5543] text-[#CBD3E6] hover:text-white flex items-center justify-center cursor-pointer transition-all"
                >
                  <X className="w-4 h-4 stroke-[2.6]" />
                </button>
              </div>
            </div>
          </header>

          {/* Body */}
          <div className="flex-1 min-h-0 overflow-y-auto dark-scroll p-4 sm:p-6">
            <div className="max-w-[1040px] mx-auto flex flex-col gap-5 pb-10">
              {notice && (
                <div
                  className={`px-4 py-3 rounded-[8px] border text-[12.5px] font-bold flex items-center justify-between gap-3 ${
                    notice.ok
                      ? 'bg-[#0FAF59]/14 border-[#0FAF59]/50 text-[#6FF5AA]'
                      : 'bg-[#EC5543]/14 border-[#EC5543]/50 text-[#FF9B92]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {notice.ok ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                    )}
                    <span className="break-words">{notice.text}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNotice(null)}
                    className="opacity-80 hover:opacity-100 cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* 1. Master Website ON / OFF + Firebase Quota Status */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <section className="lg:col-span-2 bg-[#212636] border border-[#2E354B] rounded-[12px] p-5 flex flex-col justify-between gap-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Power
                          className={`w-4 h-4 ${
                            draft.maintenanceEnabled ? 'text-[#FF8C82]' : 'text-[#2CE07F]'
                          }`}
                        />
                        <h3 className="text-[16px] font-extrabold text-white">
                          Trading Website Master Switch
                        </h3>
                      </div>
                      <p className="text-[12px] text-[#9BA5C0] leading-relaxed">
                        {draft.maintenanceEnabled
                          ? 'OFF (Under Maintenance): Nobody can enter, login, or trade on the website. Animated maintenance screen is shown live.'
                          : 'ON (Website Live): All traders can access charts, login, deposit, withdraw, and trade normally.'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          maintenanceEnabled: !prev.maintenanceEnabled,
                        }))
                      }
                      className={`h-[44px] px-5 rounded-[9px] text-[13px] font-extrabold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer transition-all ${
                        draft.maintenanceEnabled
                          ? 'bg-[#0FAF59] hover:bg-[#14C466] text-white shadow-[0_6px_18px_rgba(15,175,89,0.3)]'
                          : 'bg-[#EC5543] hover:bg-[#F36756] text-white shadow-[0_6px_18px_rgba(236,85,67,0.3)]'
                      }`}
                    >
                      <Power className="w-4 h-4" />
                      <span>
                        {draft.maintenanceEnabled
                          ? 'Turn Website ON (Go Live)'
                          : 'Turn Website OFF (Maintenance)'}
                      </span>
                    </button>
                  </div>

                  {/* Quick duration presets */}
                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#2C3348]">
                    <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#8E96B0] flex items-center gap-1.5 mr-1">
                      <Clock className="w-3.5 h-3.5 text-[#FFC470]" />
                      <span>ETA Timer:</span>
                    </span>
                    {DURATION_PRESETS.map((preset) => {
                      const isIndef = preset.minutes === 0 && draft.estimatedReturnAtMs === 0;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => handleApplyDurationPreset(preset.minutes)}
                          className={`h-[30px] px-3 rounded-[6px] border text-[11.5px] font-bold cursor-pointer transition-colors ${
                            isIndef
                              ? 'bg-[#0095FF]/20 border-[#0095FF]/55 text-[#7AC7FF]'
                              : 'bg-[#181C29] hover:bg-[#252C40] border-[#2C3348] text-[#CBD3E6]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                    {draft.estimatedReturnAtMs > 0 && (
                      <span className="ml-auto text-[11.5px] font-mono-num font-bold text-[#FFC470]">
                        {previewRemainingMs > 0
                          ? `Ends ${new Date(draft.estimatedReturnAtMs).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}`
                          : 'Timer elapsed'}
                      </span>
                    )}
                  </div>
                </section>

                {/* Firebase Quota Auto-Maintenance Status */}
                <section className="bg-[#212636] border border-[#2E354B] rounded-[12px] p-5 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold uppercase tracking-[0.05em] text-[#8E96B0] flex items-center gap-1.5">
                        <Database className="w-3.5 h-3.5 text-[#5FB8FF]" />
                        <span>Firebase Quota</span>
                      </span>
                      <span
                        className={`px-2 py-[2px] rounded-[4px] border text-[9.5px] font-extrabold uppercase ${
                          quotaState.active
                            ? 'bg-[#EC5543]/20 border-[#EC5543]/50 text-[#FF9B92]'
                            : 'bg-[#0FAF59]/18 border-[#0FAF59]/45 text-[#6FF5AA]'
                        }`}
                      >
                        {quotaState.active ? 'Limit Reached' : 'Healthy'}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#9BA5C0] leading-relaxed">
                      {quotaState.active
                        ? `Auto Under Maintenance is active on the main trading site (${quotaState.kind}).`
                        : 'If daily free quota runs out, the trading site switches to Under Maintenance automatically.'}
                    </p>
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#6FF5AA]">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>Admin Dashboard always stays open</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleCheckQuota()}
                    disabled={checkingQuota}
                    className="h-[36px] w-full rounded-[7px] bg-[#181C29] hover:bg-[#252C40] border border-[#323A52] text-[#DCE1EE] text-[12px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${checkingQuota ? 'animate-spin' : ''}`} />
                    <span>{checkingQuota ? 'Checking Quota...' : 'Check Quota Now'}</span>
                  </button>
                </section>
              </div>

              {/* 2. Under Maintenance Screen Customization */}
              <section className="bg-[#212636] border border-[#2E354B] rounded-[12px] p-5 sm:p-6 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#2C3348]">
                  <div>
                    <h3 className="text-[15.5px] font-extrabold text-white">
                      Maintenance Screen Customization
                    </h3>
                    <p className="text-[12px] text-[#8E96B0] mt-0.5">
                      Customize the animated plug-and-wave Under Maintenance screen displayed to visitors.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewOpen(true)}
                    className="h-[34px] px-3.5 rounded-[7px] bg-[#14253B] hover:bg-[#1B3350] border border-[#0095FF]/55 text-[#7AC7FF] text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Live Preview</span>
                  </button>
                </div>

                {/* Reason preset chips */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#8E96B0] mr-1">
                    Reason Preset:
                  </span>
                  {REASON_PRESETS.map((reason) => {
                    const active = draft.maintenanceReason === reason;
                    return (
                      <button
                        key={reason}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            maintenanceReason: reason,
                            subBadge: prev.subBadge === prev.maintenanceReason ? reason : prev.subBadge,
                          }))
                        }
                        className={`h-[28px] px-3 rounded-[6px] border text-[11px] font-bold cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#0095FF]/20 border-[#0095FF]/60 text-[#7AC7FF]'
                            : 'bg-[#181C29] hover:bg-[#252C40] border-[#2C3348] text-[#B8C0D6]'
                        }`}
                      >
                        {reason}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11.5px] font-bold text-[#9BA3BC] mb-1.5">
                      Headline Text
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={draft.headline}
                      onChange={(e) => setDraft((prev) => ({ ...prev, headline: e.target.value }))}
                      placeholder="Under maintenance"
                      className="w-full h-[42px] px-3.5 rounded-[7px] bg-[#161A26] border border-[#323A52] focus:border-[#0095FF] text-[13px] font-semibold text-white placeholder-[#5D6680] focus:outline-none select-text"
                    />
                  </div>

                  <div>
                    <label className="block text-[11.5px] font-bold text-[#9BA3BC] mb-1.5">
                      Status Badge (optional)
                    </label>
                    <input
                      type="text"
                      maxLength={48}
                      value={draft.subBadge}
                      onChange={(e) => setDraft((prev) => ({ ...prev, subBadge: e.target.value }))}
                      placeholder="e.g. Scheduled Upgrade (leave blank for clean look)"
                      className="w-full h-[42px] px-3.5 rounded-[7px] bg-[#161A26] border border-[#323A52] focus:border-[#0095FF] text-[13px] font-semibold text-white placeholder-[#5D6680] focus:outline-none select-text"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11.5px] font-bold text-[#9BA3BC] mb-1.5">
                    Subtitle Message
                  </label>
                  <textarea
                    rows={3}
                    maxLength={300}
                    value={draft.message}
                    onChange={(e) => setDraft((prev) => ({ ...prev, message: e.target.value }))}
                    placeholder="We will be back as soon as possible.&#10;Please check again in a little while."
                    className="w-full px-3.5 py-2.5 rounded-[7px] bg-[#161A26] border border-[#323A52] focus:border-[#0095FF] text-[13px] font-medium text-white placeholder-[#5D6680] focus:outline-none select-text resize-none leading-relaxed"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <ToggleRow
                    title="Auto-Open When Timer Ends"
                    description="Automatically lift maintenance UI when the ETA countdown hits 00:00."
                    checked={draft.autoDisableOnReturn}
                    onChange={(next) =>
                      setDraft((prev) => ({ ...prev, autoDisableOnReturn: next }))
                    }
                    accent="blue"
                  />
                  <ToggleRow
                    title="Show Check Status Button"
                    description="Let waiting visitors manually re-check if the broker is back online."
                    checked={draft.allowRetryButton}
                    onChange={(next) => setDraft((prev) => ({ ...prev, allowRetryButton: next }))}
                    accent="blue"
                  />
                </div>

                <div className="bg-[#181C29] border border-[#2C3348] rounded-[10px] p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[13px] font-extrabold text-white">
                        Support Link Button on Maintenance Screen
                      </div>
                      <p className="text-[11.5px] text-[#8E96B0]">
                        Provide a Telegram, WhatsApp, or Helpdesk HTTPS link while updating the broker.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={draft.showSupportLink}
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, showSupportLink: !prev.showSupportLink }))
                      }
                      className={`relative w-[48px] h-[26px] rounded-full shrink-0 transition-colors cursor-pointer ${
                        draft.showSupportLink ? 'bg-[#0095FF]' : 'bg-[#323A52]'
                      }`}
                    >
                      <span
                        className={`absolute top-[3px] left-[3px] w-[20px] h-[20px] rounded-full bg-white shadow transition-transform ${
                          draft.showSupportLink ? 'translate-x-[22px]' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {draft.showSupportLink && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                      <div className="md:col-span-2">
                        <input
                          type="url"
                          maxLength={240}
                          value={draft.supportUrl}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, supportUrl: e.target.value }))
                          }
                          placeholder="https://t.me/your_support_channel"
                          className="w-full h-[40px] px-3.5 rounded-[7px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[12.5px] font-medium text-white placeholder-[#5D6680] focus:outline-none select-text"
                        />
                      </div>
                      <input
                        type="text"
                        maxLength={40}
                        value={draft.supportLabel}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, supportLabel: e.target.value }))
                        }
                        placeholder="Contact Support"
                        className="w-full h-[40px] px-3.5 rounded-[7px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[12.5px] font-semibold text-white placeholder-[#5D6680] focus:outline-none select-text"
                      />
                    </div>
                  )}
                </div>
              </section>

              {/* 3. Advanced Broker Controls */}
              <section className="bg-[#212636] border border-[#2E354B] rounded-[12px] p-5 sm:p-6 flex flex-col gap-4">
                <div className="flex items-center gap-2.5 pb-3 border-b border-[#2C3348]">
                  <SlidersHorizontal className="w-4 h-4 text-[#FFC470]" />
                  <div>
                    <h3 className="text-[15.5px] font-extrabold text-white">
                      Advanced Broker Controls
                    </h3>
                    <p className="text-[12px] text-[#8E96B0]">
                      Fine-grained live controls to manage the broker without shutting down the entire platform.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <ToggleRow
                    title="Pause New Trades"
                    description="Keep charts, balances, and history online while temporarily pausing Buy/Sell execution."
                    checked={draft.tradingPaused}
                    onChange={(next) => setDraft((prev) => ({ ...prev, tradingPaused: next }))}
                    accent="amber"
                    icon={<PauseCircle className="w-4 h-4 text-[#FFC470]" />}
                  />
                  <ToggleRow
                    title="Read-Only Mode"
                    description="Disable new deposits, withdrawals, and trades while allowing users to view accounts."
                    checked={draft.readOnlyMode}
                    onChange={(next) => setDraft((prev) => ({ ...prev, readOnlyMode: next }))}
                    accent="red"
                    icon={<Lock className="w-4 h-4 text-[#FF9B92]" />}
                  />
                  <ToggleRow
                    title="Block New Registrations"
                    description="Pause new user sign-ups on the auth screen while existing traders stay active."
                    checked={draft.blockNewRegistrations}
                    onChange={(next) =>
                      setDraft((prev) => ({ ...prev, blockNewRegistrations: next }))
                    }
                    accent="amber"
                    icon={<UserX className="w-4 h-4 text-[#FFC470]" />}
                  />
                  <ToggleRow
                    title="Live Announcement Banner"
                    description="Broadcast a slim real-time notice across the top of the trading website."
                    checked={draft.bannerNoticeEnabled}
                    onChange={(next) =>
                      setDraft((prev) => ({ ...prev, bannerNoticeEnabled: next }))
                    }
                    accent="blue"
                    icon={<Megaphone className="w-4 h-4 text-[#7AC7FF]" />}
                  />
                </div>

                {draft.bannerNoticeEnabled && (
                  <div className="bg-[#181C29] border border-[#0095FF]/35 rounded-[10px] p-4">
                    <label className="block text-[11.5px] font-bold text-[#9BA3BC] mb-1.5">
                      Live Banner Message
                    </label>
                    <input
                      type="text"
                      maxLength={240}
                      value={draft.bannerNoticeText}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, bannerNoticeText: e.target.value }))
                      }
                      placeholder="e.g. Scheduled server optimization tonight at 02:00 UTC. Trading remains open."
                      className="w-full h-[42px] px-3.5 rounded-[7px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[13px] font-medium text-white placeholder-[#5D6680] focus:outline-none select-text"
                    />
                  </div>
                )}
              </section>
            </div>
          </div>

          {/* Sticky Footer Save Bar */}
          <footer className="shrink-0 bg-[#1B2030] border-t border-[#2D344A] px-4 sm:px-6 py-3.5">
            <div className="max-w-[1040px] mx-auto flex flex-wrap items-center justify-between gap-3">
              <div className="text-[12px] text-[#8E96B0] flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    draft.maintenanceEnabled ? 'bg-[#EC5543] animate-pulse' : 'bg-[#0FAF59]'
                  }`}
                />
                <span>
                  Pending state:{' '}
                  <strong className="text-white">
                    {draft.maintenanceEnabled ? 'Under Maintenance (OFF)' : 'Website Live (ON)'}
                  </strong>
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-[42px] px-4 rounded-[8px] bg-[#282E42] hover:bg-[#333B54] border border-[#3B445E] text-[#DCE1EE] text-[13px] font-bold cursor-pointer transition-colors"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => void handlePublish()}
                  disabled={saving}
                  className="h-[42px] px-6 rounded-[8px] bg-[#0FAF59] hover:bg-[#14C466] disabled:opacity-60 text-white text-[13px] font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-[0_6px_18px_rgba(15,175,89,0.3)] transition-all"
                >
                  {saving ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4 stroke-[2.8]" />
                  )}
                  <span>{saving ? 'Publishing...' : 'Save & Publish Live'}</span>
                </button>
              </div>
            </div>
          </footer>

          {/* Fullscreen Safe Preview */}
          {previewOpen && (
            <UnderMaintenanceScreen
              headline={draft.headline}
              message={draft.message}
              subBadge={draft.subBadge || draft.maintenanceReason}
              estimatedReturnAtMs={draft.estimatedReturnAtMs}
              remainingMs={previewRemainingMs}
              showSupportLink={draft.showSupportLink}
              supportUrl={draft.supportUrl}
              supportLabel={draft.supportLabel}
              allowRetryButton={draft.allowRetryButton}
              onRetry={() => {}}
              isPreview
              onClosePreview={() => setPreviewOpen(false)}
            />
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
