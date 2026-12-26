import React from 'react';
import { X } from 'lucide-react';

export interface TradeOpenedNotificationItem {
  id: string;
  executionPrice: string;
  assetPair: string;
  phase: 'entering' | 'exiting';
}

export interface TradeOpenedNotificationProps {
  notification: TradeOpenedNotificationItem;
  onDismiss: (id: string) => void;
  variant?: 'desktop' | 'mobile';
}

/**
 * Exact Quotex-style green "Trade opened" confirmation notification box.
 * Compact ~350×40px desktop target, smoothly responsive on mobile without overflow.
 * Dismissing the box never cancels or alters the underlying trade.
 */
export const TradeOpenedNotification: React.FC<TradeOpenedNotificationProps> = ({
  notification,
  onDismiss,
  variant = 'desktop',
}) => {
  const isMobile = variant === 'mobile';
  const animClass =
    notification.phase === 'exiting'
      ? 'trade-opened-toast-exit'
      : 'trade-opened-toast-enter';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-auto flex items-center justify-between bg-[#0FAF59]/90 rounded-[4.5px] font-['Roboto',Arial,Helvetica,sans-serif] shadow-[0_4px_14px_rgba(15,175,89,0.38),0_2px_5px_rgba(0,0,0,0.22)] select-none ${
        isMobile
          ? 'w-full min-w-0 max-w-full h-[32px] gap-[7px] pl-[9px] pr-[7px] py-0'
          : 'inline-flex w-auto min-w-[261px] max-w-[324px] h-[36px] gap-[11px] pl-[13px] pr-[10px] py-0'
      } ${animClass}`}
    >
      <span
        className={`text-white font-medium tabular-nums tracking-[0.005em] whitespace-nowrap leading-none overflow-hidden text-ellipsis ${
          isMobile
            ? 'text-[9.5px] min-[375px]:text-[10px] min-[400px]:text-[10.5px] min-[430px]:text-[11.2px] flex-1 min-w-0'
            : 'text-[11.7px]'
        }`}
      >
        Trade opened with price: {notification.executionPrice} {notification.assetPair}
      </span>

      <button
        type="button"
        onClick={() => onDismiss(notification.id)}
        aria-label="Close trade opened notification"
        className={`rounded-full bg-[#2B3345] hover:bg-[#1E2533] active:scale-95 flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
          isMobile
            ? 'w-[16px] h-[16px] min-[410px]:w-[18px] min-[410px]:h-[18px]'
            : 'w-[18px] h-[18px]'
        }`}
      >
        <X className="w-[9px] h-[9px] min-[410px]:w-[9.5px] min-[410px]:h-[9.5px] text-white stroke-[2.6]" />
      </button>
    </div>
  );
};

export interface TradeOpenedNotificationStackProps {
  notifications: TradeOpenedNotificationItem[];
  onDismiss: (id: string) => void;
  variant?: 'desktop' | 'mobile';
}

export const TradeOpenedNotificationStack: React.FC<TradeOpenedNotificationStackProps> = ({
  notifications,
  onDismiss,
  variant = 'desktop',
}) => {
  if (notifications.length === 0) return null;

  const isMobile = variant === 'mobile';
  const visible = notifications.slice(-3);

  return (
    <div
      className={
        isMobile
          ? 'flex flex-col items-stretch gap-[5px] w-full max-w-full overflow-hidden'
          : 'flex flex-col items-start gap-[5px] max-h-[calc(100vh-220px)] max-w-[324px] overflow-hidden'
      }
    >
      {visible.map((item) => (
        <TradeOpenedNotification
          key={isMobile ? `mob-${item.id}` : item.id}
          notification={item}
          onDismiss={onDismiss}
          variant={variant}
        />
      ))}
    </div>
  );
};
