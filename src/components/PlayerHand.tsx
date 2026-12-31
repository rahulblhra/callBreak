import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Card, IllegalMoveInfo, Suit, TapMode } from '../game/types';
import { PlayingCard } from './PlayingCard';

interface PlayerHandProps {
  hand: Card[];
  legalIds: Set<string>;
  isMyTurn: boolean;
  isBidding: boolean;
  trumpSuit?: Suit;
  tapMode: TapMode;
  selectedCardId: string | null;
  shakingCardId: string | null;
  illegalToast: IllegalMoveInfo | null;
  onCardPress: (card: Card) => void;
  onCardDrop: (card: Card) => void;
  onConfirmSelected: () => void;
}

interface DragState {
  card: Card;
  id: string;
  pointerId: number;
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  active: boolean;
}

/** Pixels the pointer must travel before a press becomes a drag. */
const DRAG_START_PX = 12;
/** Space above the fan so lifted / hovered cards are not clipped. */
const LIFT_ROOM_PX = 20;

export const PlayerHand: React.FC<PlayerHandProps> = ({
  hand,
  legalIds,
  isMyTurn,
  isBidding,
  trumpSuit = 'S',
  tapMode,
  selectedCardId,
  shakingCardId,
  illegalToast,
  onCardPress,
  onCardDrop,
  onConfirmSelected,
}) => {
  const fanRef = useRef<HTMLDivElement>(null);
  const [fanWidth, setFanWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 390,
  );
  const [cardSize, setCardSize] = useState<{ w: number; h: number }>({ w: 70, h: 98 });
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const suppressClickRef = useRef(false);

  // Measure available width and the real (CSS-driven) card size
  useLayoutEffect(() => {
    const el = fanRef.current;
    if (!el) return;
    const measure = () => {
      setFanWidth(el.clientWidth);
      const sample = el.querySelector<HTMLElement>('.playing-card');
      if (sample && sample.offsetWidth > 0) {
        setCardSize((cur) =>
          cur.w === sample.offsetWidth && cur.h === sample.offsetHeight
            ? cur
            : { w: sample.offsetWidth, h: sample.offsetHeight },
        );
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [hand.length]);

  const isNarrow = fanWidth < 680;
  const n = hand.length;
  const mid = (n - 1) / 2;
  const { w: cardW, h: cardH } = cardSize;

  // ---- Natural single-line fan geometry (cards pivot around a common point below) ----
  const anglePerDeg = isNarrow ? Math.min(3, 36 / Math.max(n, 1)) : Math.min(2.1, 22 / Math.max(n, 4));
  const maxAngleRad = (mid * anglePerDeg * Math.PI) / 180;
  // Horizontal overhang caused by the outermost cards tilting outwards
  const overhang = 2 * Math.max(0, cardH * Math.sin(maxAngleRad) - (cardW / 2) * (1 - Math.cos(maxAngleRad)));
  const maxStep = cardW * (isNarrow ? 0.58 : 0.66);
  const fitStep = n > 1 ? (fanWidth - cardW - overhang - 4) / (n - 1) : maxStep;
  const step = Math.max(14, Math.min(maxStep, fitStep));
  const anglePerRad = (anglePerDeg * Math.PI) / 180;
  const radius = anglePerRad > 0 ? step / Math.sin(anglePerRad) : 0;
  const maxDrop = radius * (1 - Math.cos(maxAngleRad));
  const fanHeight = cardH + maxDrop + LIFT_ROOM_PX + 4;
  const playThreshold = Math.min(60, cardH * 0.5);

  const canDrag = isMyTurn && !isBidding;

  // Keep latest callbacks/values in refs for window-level pointer listeners
  const latestRef = useRef({ canDrag, playThreshold, onCardDrop });
  useEffect(() => {
    latestRef.current = { canDrag, playThreshold, onCardDrop };
    if (!canDrag) dragRef.current = null;
  }, [canDrag, playThreshold, onCardDrop]);

  // Window-level pointer move/up/cancel avoids touch implicit-capture conflicts
  // (where calling setPointerCapture on a parent div fires bubbling lostpointercapture
  // from the child <button> and cancels the drag on mobile touchscreens).
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur || cur.pointerId !== e.pointerId) return;
      if (!latestRef.current.canDrag) {
        dragRef.current = null;
        setDrag(null);
        return;
      }
      const dx = e.clientX - cur.startX;
      const dy = e.clientY - cur.startY;
      if (!cur.active && Math.hypot(dx, dy) < DRAG_START_PX) return;
      const next: DragState = { ...cur, dx, dy, active: true };
      dragRef.current = next;
      setDrag(next);
    };

    const onUp = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur || cur.pointerId !== e.pointerId) return;
      dragRef.current = null;
      setDrag(null);
      if (!cur.active) return; // plain tap -> handled by onClick
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 300);
      const { canDrag: allowed, playThreshold: threshold, onCardDrop: drop } = latestRef.current;
      if (allowed && -cur.dy >= threshold) drop(cur.card);
    };

    const onCancel = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur || cur.pointerId !== e.pointerId) return;
      dragRef.current = null;
      setDrag(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
  }, []);

  // Prevent mobile Safari / Chrome rubber-banding or scrolling while dragging a card
  useEffect(() => {
    const el = fanRef.current;
    if (!el) return;
    const onTouchMove = (e: TouchEvent) => {
      if (dragRef.current) e.preventDefault();
    };
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => el.removeEventListener('touchmove', onTouchMove);
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent, card: Card) => {
      suppressClickRef.current = false;
      if (!canDrag) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      dragRef.current = {
        card,
        id: card.id,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        dx: 0,
        dy: 0,
        active: false,
      };
    },
    [canDrag],
  );

  const activeDrag = canDrag && drag?.active ? drag : null;
  const selectedCard = selectedCardId ? hand.find((c) => c.id === selectedCardId) ?? null : null;
  const dragPastThreshold = !!activeDrag && -activeDrag.dy >= playThreshold;
  const dragCardLegal = !!activeDrag && (isBidding || legalIds.has(activeDrag.id));
  const dragWillPlay = dragPastThreshold && dragCardLegal;

  return (
    <div className="player-hand-shell">
      {illegalToast && (
        <div className="illegal-toast" role="alert">
          {illegalToast.reason}
        </div>
      )}

      {isMyTurn && tapMode === 'confirm' && selectedCard && !illegalToast && !activeDrag && (
        <button
          type="button"
          id="confirm-play-btn"
          className="confirm-play-pill"
          onClick={onConfirmSelected}
        >
          Tap card again or here to play
        </button>
      )}

      {activeDrag && (
        <div
          className={`drag-hint ${dragWillPlay ? 'is-ready' : ''} ${!dragCardLegal ? 'is-blocked' : ''}`}
          aria-hidden="true"
        >
          {!dragCardLegal ? 'Can’t play this card' : dragWillPlay ? 'Release to play' : 'Drag up to play'}
        </div>
      )}

      <div
        ref={fanRef}
        className={`player-hand-fan ${isMyTurn ? 'is-my-turn' : ''} ${
          isBidding ? 'is-bidding-preview' : ''
        }`}
        style={{ height: `${fanHeight}px` }}
      >
        {hand.map((card, idx) => {
          const isLegal = isBidding || !isMyTurn || legalIds.has(card.id);
          const isSelected = selectedCardId === card.id;
          const isShaking = shakingCardId === card.id;
          const isDragging = !!activeDrag && activeDrag.id === card.id;

          const theta = (idx - mid) * anglePerRad;
          const x = fanWidth / 2 + radius * Math.sin(theta) - cardW / 2;
          const y = LIFT_ROOM_PX + radius * (1 - Math.cos(theta));
          const angleDeg = (theta * 180) / Math.PI;

          const transform = isDragging
            ? `translate(${x + activeDrag.dx}px, ${y + activeDrag.dy}px) rotate(0deg) scale(1.08)`
            : `translate(${x}px, ${y}px) rotate(${angleDeg}deg) translateY(calc(-1 * var(--lift, 0px)))`;

          return (
            <div
              key={card.id}
              className={`hand-card-slot ${isSelected ? 'slot-selected' : ''} ${
                isMyTurn && !isLegal ? 'slot-illegal' : ''
              } ${isDragging ? 'slot-dragging' : ''} ${
                isDragging && dragWillPlay ? 'slot-will-play' : ''
              }`}
              style={{ transform, zIndex: isDragging ? 100 : isSelected ? 50 : idx + 1 }}
              onPointerDown={(e) => handlePointerDown(e, card)}
            >
              <PlayingCard
                card={card}
                size="hand"
                isTrump={card.suit === trumpSuit}
                isLegal={isLegal}
                isSelected={isSelected}
                isShaking={isShaking}
                onClick={() => {
                  if (suppressClickRef.current) {
                    suppressClickRef.current = false;
                    return;
                  }
                  onCardPress(card);
                }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};
