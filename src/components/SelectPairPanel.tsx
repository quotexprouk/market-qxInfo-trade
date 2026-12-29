import React, { useState, useMemo } from 'react';
import { X, Star, Search, ArrowUp, ArrowDown, Check } from 'lucide-react';
import { AssetPair, PairCategory } from '../types/trading';

interface SelectPairPanelProps {
  allPairs: AssetPair[];
  openTabIds: string[];
  activePairId: string;
  favoriteIds: string[];
  onToggleFavorite: (pairId: string) => void;
  onSelectPair: (pair: AssetPair) => void;
  onClose: () => void;
  mobileModal?: boolean;
  tutorialHint?: string;
}

const CATEGORIES: Array<{ key: PairCategory; label: string }> = [
  { key: 'currencies', label: 'CURRENCIES' },
  { key: 'crypto', label: 'CRYPTO' },
  { key: 'commodities', label: 'COMMODITIES' },
  { key: 'stocks', label: 'STOCKS' },
];

export const SelectPairPanel: React.FC<SelectPairPanelProps> = ({
  allPairs,
  openTabIds,
  activePairId,
  favoriteIds,
  onToggleFavorite,
  onSelectPair,
  onClose,
  mobileModal = false,
  tutorialHint,
}) => {
  const [category, setCategory] = useState<PairCategory>('currencies');
  const [query, setQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sortDesc, setSortDesc] = useState(true);
  const [mobileSortMode, setMobileSortMode] = useState<'default' | 'name' | 'profit' | 'change'>('default');
  const [hintDismissed, setHintDismissed] = useState(false);

  const visiblePairs = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = allPairs.filter((p) => {
      if (favoritesOnly && !favoriteIds.includes(p.id)) return false;
      if (!q && !favoritesOnly && p.category !== category) return false;
      if (q && !p.symbol.toLowerCase().includes(q)) return false;
      return true;
    });
    if (mobileModal && mobileSortMode === 'name') {
      return [...list].sort((a, b) => a.symbol.localeCompare(b.symbol));
    }
    if (mobileModal && mobileSortMode === 'change') {
      return [...list].sort((a, b) => b.change24h - a.change24h);
    }
    return [...list].sort((a, b) => (sortDesc ? b.payout - a.payout : a.payout - b.payout));
  }, [allPairs, category, query, favoritesOnly, favoriteIds, sortDesc, mobileModal, mobileSortMode]);

  const cycleMobileSort = () => {
    setMobileSortMode((cur) => {
      if (cur === 'default') return 'name';
      if (cur === 'name') return 'profit';
      if (cur === 'profit') return 'change';
      return 'default';
    });
  };

  const mobileSortLabel =
    mobileSortMode === 'profit'
      ? 'Profit'
      : mobileSortMode === 'change'
      ? '24h change'
      : 'Name';

  if (mobileModal) {
    return (
      <div className="mob-slide-up select-pair-panel bg-[#191919] flex flex-col w-full h-full select-none font-['Roboto',Arial,Helvetica,sans-serif] overflow-hidden">
        {/* Mobile Header (exact compact padding matching 375px reference) */}
        <div
          className="px-[10px] pb-[12px] flex items-center justify-between shrink-0"
          style={{ paddingTop: 'max(14px, env(safe-area-inset-top, 14px))' }}
        >
          <h2 className="text-[19px] font-bold text-white leading-[22px] tracking-[-0.01em]">
            Select trade pair
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close select trade pair"
            className="text-[#8C8C8C] hover:text-white transition-colors cursor-pointer p-1 -mr-1"
          >
            <X className="w-[18px] h-[18px] stroke-[2.2]" />
          </button>
        </div>

        {/* Category Tabs + Favorites/Search wrapper (DZkKc: 355.27 x 102.73) */}
        <div className="px-[10px] shrink-0">
          {/* Category Tabs */}
          <div className="pb-[12px] flex items-center gap-[6px] overflow-x-auto no-scrollbar">
            {CATEGORIES.map((cat) => {
              const active = !favoritesOnly && category === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => {
                    setFavoritesOnly(false);
                    setCategory(cat.key);
                  }}
                  className={`h-[26px] px-[10px] rounded-[4px] text-[10.5px] font-extrabold tracking-[0.02em] whitespace-nowrap transition-colors cursor-pointer flex items-center justify-center shrink-0 ${
                    active
                      ? 'bg-[#026FD3] text-white'
                      : 'text-white/90 hover:bg-[#2A2A2A]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Favorites Filter + Search Input (_svZ7: pb 12px, mb 12px, border-b rgba(255,255,255,0.15)) */}
          <div className="pb-[12px] mb-[12px] border-b border-[rgba(255,255,255,0.15)] flex items-center gap-[10px]">
            <button
              type="button"
              onClick={() => setFavoritesOnly((v) => !v)}
              title="Filter favorites"
              className={`min-w-[52px] h-[38px] px-[10px] rounded-[4px] border flex items-center justify-center gap-[6px] text-[12px] font-bold tabular-nums transition-colors cursor-pointer shrink-0 ${
                favoritesOnly
                  ? 'border-[#026FD3] bg-[#026FD3]/15 text-white'
                  : 'border-[#3B3B3B] bg-transparent text-[#8C8C8C]'
              }`}
            >
              <Star
                className={`w-[13px] h-[13px] ${
                  favoritesOnly || favoriteIds.length > 0
                    ? 'fill-[#F5A623] text-[#F5A623]'
                    : 'fill-[#6D7385] text-[#6D7385]'
                }`}
              />
              <span>{favoriteIds.length}</span>
            </button>

            <div className="flex-1 h-[38px] rounded-[4px] bg-[#3B3B3B] flex items-center px-[11px] gap-[8px] border border-transparent focus-within:border-[#026FD3] min-w-0">
              <Search className="w-[15px] h-[15px] text-white/90 shrink-0 stroke-[2.1]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search"
                className="w-full min-w-0 bg-transparent text-[13.5px] text-white placeholder-[#8C8C8C] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="text-[#8C8C8C] hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {tutorialHint && !hintDismissed && (
          <div className="mx-[10px] mb-[10px] px-3 py-2 rounded-[5px] bg-[#2D3652] border border-[#425178] flex items-center justify-between gap-2 shrink-0">
            <span className="text-[12px] font-medium text-[#EBF0FA] leading-snug">
              {tutorialHint}
            </span>
            <button
              type="button"
              onClick={() => setHintDismissed(true)}
              aria-label="Dismiss hint"
              className="w-[18px] h-[18px] rounded-full bg-[#1C2130] hover:bg-[#131722] text-[#C8CFE2] hover:text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              <X className="w-[10px] h-[10px] stroke-[2.6]" />
            </button>
          </div>
        )}

        {/* Scrollable Pairs List (F9_DF > IZUya: p-0 inside mx-[10px], Sort row at top) */}
        <div
          className="flex-1 min-h-0 overflow-y-auto px-[10px] dark-scroll"
          style={{ paddingBottom: 'max(18px, env(safe-area-inset-bottom, 18px))' }}
        >
          {/* Sort by row inside top of scrollable list matching Screenshot 1 */}
          <div className="px-[4px] pt-[2px] pb-[8px] flex items-center gap-[5px]">
            <span className="text-[12px] text-[#8C8C8C]">Sort by:</span>
            <button
              type="button"
              onClick={cycleMobileSort}
              className="inline-flex items-center gap-[4px] text-[12px] font-medium text-white border-b border-dashed border-[#6E7487] pb-[1px] cursor-pointer"
            >
              <span>{mobileSortLabel}</span>
              <span className="text-[8.5px] leading-none opacity-85">▼</span>
            </button>
          </div>

          {visiblePairs.length === 0 ? (
            <div className="py-12 text-center text-[13px] text-[#8C8C8C]">
              {favoritesOnly
                ? 'No favorite pairs yet. Tap the star icon on any pair.'
                : 'No matching pairs found.'}
            </div>
          ) : (
            visiblePairs.map((pair) => {
              const isOpen = pair.id === activePairId;
              const isFav = favoriteIds.includes(pair.id);
              const isUp = pair.change24h >= 0;
              const changeLabel =
                pair.change24h === 0
                  ? '+0%'
                  : isUp
                  ? `+${pair.change24h}%`
                  : `${pair.change24h}%`;

              return (
                <div
                  key={pair.id}
                  onClick={() => onSelectPair(pair)}
                  className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-[12px] min-h-[56px] py-[10px] px-[4px] border-b border-[rgba(255,255,255,0.06)] last:border-b-0 cursor-pointer active:bg-[#262626] transition-colors"
                >
                  {/* Col 1: Star */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(pair.id);
                    }}
                    aria-label={`Favorite ${pair.symbol}`}
                    className="p-0.5 text-[#FFA800] cursor-pointer shrink-0 flex items-center justify-center"
                  >
                    <Star
                      className={`w-[16px] h-[16px] stroke-[2] ${
                        isFav
                          ? 'fill-[#FFA800] text-[#FFA800]'
                          : 'text-[#FFA800]'
                      }`}
                    />
                  </button>

                  {/* Col 2: Flag + Name (14px/18px) + Profit line (mt-6px, h-12px) */}
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-[8px] min-w-0">
                      <img
                        src={pair.icon}
                        alt={pair.symbol}
                        className={`w-[24px] h-[16px] object-contain shrink-0 ${
                          isOpen ? 'opacity-50' : ''
                        }`}
                      />
                      <span
                        className={`text-[14px] font-bold leading-[18px] truncate ${
                          isOpen ? 'text-[#7C808E]' : 'text-white'
                        }`}
                      >
                        {pair.symbol}
                      </span>
                    </div>
                    <div className="mt-[6px] h-[12px] flex items-center gap-[10px] text-[10.5px] leading-[12px] text-[#8E93A2] tabular-nums whitespace-nowrap">
                      <span>
                        Profit 1+ min{' '}
                        <span className="font-bold text-[#FF8A00]">
                          {pair.payout}%
                        </span>
                      </span>
                      <span>
                        5+ min{' '}
                        <span className="font-bold text-[#FF8A00]">
                          {pair.payout5m}%
                        </span>
                      </span>
                    </div>
                  </div>

                  {/* Col 3: Checkmark (if open) + 24h change */}
                  <div className="flex items-center gap-[8px] shrink-0">
                    {isOpen && (
                      <span className="w-[18px] h-[18px] rounded-full bg-[#363A48] flex items-center justify-center shrink-0">
                        <Check className="w-[10px] h-[10px] text-[#E7E8EA] stroke-[2.8]" />
                      </span>
                    )}

                    <div className="flex items-center gap-[5px] min-w-[66px] justify-end tabular-nums">
                      <span
                        className={`w-[16px] h-[16px] rounded-full flex items-center justify-center shrink-0 ${
                          isUp ? 'bg-[#0FAF59]' : 'bg-[#E54D3E]'
                        }`}
                      >
                        {isUp ? (
                          <ArrowUp className="w-[10px] h-[10px] text-white stroke-[3]" />
                        ) : (
                          <ArrowDown className="w-[10px] h-[10px] text-white stroke-[3]" />
                        )}
                      </span>
                      <span
                        className={`text-[13px] font-bold leading-none ${
                          isUp ? 'text-[#0FAF59]' : 'text-[#E54D3E]'
                        }`}
                      >
                        {changeLabel}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="select-pair-panel bg-[#191919] rounded-[6px] shadow-[0_18px_48px_rgba(0,0,0,0.65)] flex flex-col select-none font-['Roboto',Arial,Helvetica,sans-serif] w-[min(558px,calc(100vw-var(--qx-sidebar-w,72px)-var(--qx-right-panel-w,220px)-18px))] min-w-[280px] max-w-[calc(100vw-24px)] h-[calc(100dvh-140px)] max-h-[664px]">
      {/* Header */}
      <div className="px-[11px] pt-[14px] pb-[10px] flex items-center justify-between shrink-0">
        <h2 className="text-[16px] font-bold text-white leading-[20px] tracking-[-0.01em]">
          Select trade pair
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close select trade pair"
          className="text-[#8C8C8C] hover:text-white transition-colors cursor-pointer p-1 -mr-1"
        >
          <X className="w-[14px] h-[14px] stroke-[2.2]" />
        </button>
      </div>

      {/* Category Tabs (-10% height & spacing) */}
      <div className="mx-[11px] h-[22px] mb-[14px] flex items-center gap-[5px] overflow-x-auto no-scrollbar shrink-0">
        {CATEGORIES.map((cat) => {
          const active = !favoritesOnly && category === cat.key;
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => {
                setFavoritesOnly(false);
                setCategory(cat.key);
              }}
              className={`h-[22px] px-[9px] rounded-[4px] text-[9.5px] font-extrabold tracking-[0.02em] whitespace-nowrap transition-colors cursor-pointer flex items-center justify-center ${
                active
                  ? 'bg-[#026FD3] text-white'
                  : 'text-white hover:bg-[#2A2A2A]'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Favorites Filter + Search Input (-10%) */}
      <div className="mx-[11px] mb-[12px] flex items-center gap-[10px] shrink-0">
        <button
          type="button"
          onClick={() => setFavoritesOnly((v) => !v)}
          title="Filter favorites"
          className={`select-pair-fav-btn w-[48px] h-[34px] rounded-[4px] border flex items-center justify-center gap-[5px] text-[11px] font-bold tabular-nums transition-colors cursor-pointer shrink-0 ${
            favoritesOnly
              ? 'border-[#026FD3] bg-[#026FD3]/15 text-white'
              : 'border-[#3B3B3B] bg-[#191919] hover:border-[#555555] text-[#8C8C8C]'
          }`}
        >
          <Star
            className={`w-[12px] h-[12px] ${
              favoritesOnly || favoriteIds.length > 0
                ? 'fill-[#F5A623] text-[#F5A623]'
                : 'fill-[#7D7D7D] text-[#7D7D7D]'
            }`}
          />
          <span>{favoriteIds.length}</span>
        </button>

        <div className="select-pair-search flex-1 h-[34px] rounded-[4px] bg-[#3B3B3B] flex items-center px-[10px] gap-[8px] border border-transparent focus-within:border-[#026FD3]">
          <Search className="w-[13.5px] h-[13.5px] text-white/90 shrink-0 stroke-[2.2]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            className="w-full bg-transparent text-[12px] text-white placeholder-[#8C8C8C] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="text-[#8C8C8C] hover:text-white cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {tutorialHint && !hintDismissed && (
        <div className="mx-[11px] mb-[10px] px-[12px] py-[8px] rounded-[5px] bg-[#363E59] border border-[#465173] flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11.5px] font-medium text-[#EFF3FC] leading-snug">
            {tutorialHint}
          </span>
          <button
            type="button"
            onClick={() => setHintDismissed(true)}
            aria-label="Dismiss hint"
            className="w-[18px] h-[18px] rounded-full bg-[#1B1F2C] hover:bg-[#10131C] text-[#D0D6E6] hover:text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-[10px] h-[10px] stroke-[2.6]" />
          </button>
        </div>
      )}

      {/* Table Column Headers (-10%) */}
      <div className="mx-[11px] pb-[8px] mb-[5px] grid grid-cols-[minmax(88px,1fr)_50px_48px_36px] min-[380px]:grid-cols-[minmax(112px,1fr)_64px_62px_44px] sm:grid-cols-[minmax(222px,1fr)_104px_86px_58px] items-center text-[9.5px] min-[380px]:text-[10px] sm:text-[10.5px] font-medium text-[#8C8C8C] border-b border-[#3B3B3B] shrink-0">
        <span className="pl-[2px]">Name</span>
        <span>24h changing</span>
        <button
          type="button"
          onClick={() => setSortDesc((s) => !s)}
          className="flex items-center justify-center gap-[4px] hover:text-white transition-colors cursor-pointer"
        >
          <span>Profit 1+ min</span>
          <span
            className={`text-[8.5px] leading-none transition-transform ${
              sortDesc ? '' : 'rotate-180'
            }`}
          >
            ▼
          </span>
        </button>
        <span className="text-right pr-[14px]">5+ min</span>
      </div>

      {/* Scrollable Pairs List (-10% row heights & typography) */}
      <div className="flex-1 overflow-y-auto pair-list-scroll pl-[11px] pr-[5px] pb-[9px]">
        {visiblePairs.length === 0 ? (
          <div className="py-10 text-center text-[12px] text-[#8C8C8C]">
            {favoritesOnly
              ? 'No favorite pairs yet. Click the star icon on any pair.'
              : 'No matching pairs found.'}
          </div>
        ) : (
          visiblePairs.map((pair) => {
            const isOpen = openTabIds.includes(pair.id);
            const isActive = pair.id === activePairId;
            const isFav = favoriteIds.includes(pair.id);
            const isUp = pair.change24h >= 0;

            return (
              <div
                key={pair.id}
                onClick={() => onSelectPair(pair)}
                className={`select-pair-row h-[38px] mb-[3.5px] px-[4px] min-[380px]:px-[8px] sm:px-[10px] py-[3px] grid grid-cols-[minmax(88px,1fr)_50px_48px_36px] min-[380px]:grid-cols-[minmax(112px,1fr)_64px_62px_44px] sm:grid-cols-[minmax(222px,1fr)_104px_86px_58px] items-center rounded-[4px] transition-colors cursor-pointer overflow-hidden ${
                  isActive && !isOpen
                    ? 'bg-[#303030]'
                    : 'hover:bg-[#303030]'
                }`}
              >
                {/* Col 1: Star + Dual Icon + Name + Open Checkmark */}
                <div className="flex items-center gap-[9px] min-w-0 pr-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(pair.id);
                    }}
                    aria-label={`Favorite ${pair.symbol}`}
                    className="p-0.5 text-[#D6D6D6] hover:text-[#F5A623] transition-colors cursor-pointer shrink-0"
                  >
                    <Star
                      className={`w-[13.5px] h-[13.5px] ${
                        isFav
                          ? 'fill-[#F5A623] text-[#F5A623]'
                          : 'text-[#D6D6D6]'
                      }`}
                    />
                  </button>

                  <img
                    src={pair.icon}
                    alt={pair.symbol}
                    className={`w-[23px] h-[16px] object-contain shrink-0 ${
                      isOpen ? 'opacity-55' : ''
                    }`}
                  />

                  <span
                    className={`text-[11.5px] sm:text-[12px] font-bold truncate ${
                      isOpen ? 'text-[#7A7A7A]' : 'text-white'
                    }`}
                  >
                    {pair.symbol}
                  </span>

                  {isOpen && (
                    <span className="ml-auto mr-[10px] w-[16px] h-[16px] rounded-full bg-[#383D50] flex items-center justify-center shrink-0">
                      <Check className="w-[9px] h-[9px] text-[#E7E8EA] stroke-[3]" />
                    </span>
                  )}
                </div>

                {/* Col 2: 24h changing */}
                <div className="flex items-center gap-[5px] tabular-nums">
                  <span
                    className={`w-[14px] h-[14px] rounded-full flex items-center justify-center shrink-0 ${
                      isUp ? 'bg-[#0FAF59]' : 'bg-[#DB4635]'
                    }`}
                  >
                    {isUp ? (
                      <ArrowUp className="w-[9px] h-[9px] text-white stroke-[3]" />
                    ) : (
                      <ArrowDown className="w-[9px] h-[9px] text-white stroke-[3]" />
                    )}
                  </span>
                  <span
                    className={`text-[11.5px] font-bold ${
                      isUp ? 'text-[#0FAF59]' : 'text-[#DB4635]'
                    }`}
                  >
                    {pair.change24h === 0 ? '0%' : `${pair.change24h}%`}
                  </span>
                </div>

                {/* Col 3: Profit 1+ min */}
                <div className="text-center text-[12px] font-bold text-[#FF8A00] tabular-nums">
                  {pair.payout}%
                </div>

                {/* Col 4: 5+ min */}
                <div className="text-right text-[12px] font-bold text-[#FF8A00] tabular-nums pr-[2px]">
                  {pair.payout5m}%
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
