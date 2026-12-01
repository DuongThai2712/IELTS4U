'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { showActionError } from '@/components/GlobalToasts';
import { api } from '@/lib/api';
import s from './Flashcards.module.css';

type Rating = 'AGAIN' | 'HARD' | 'GOOD' | 'EASY';
type State = 'NEW' | 'LEARNING' | 'MASTERED';
export interface FlashCard {
  id: string; front: string; phonetic: string | null; back: string; example: string | null; synonyms: string[]; audio_url: string | null;
  due_at: string | null; repetitions: number; state: State; next: Record<Rating, string>;
}
const BUTTONS: [Rating, string, string][] = [['AGAIN', 'Học lại', '1'], ['HARD', 'Khó', '2'], ['GOOD', 'Tốt', '3'], ['EASY', 'Dễ', '4']];

/**
 * SCR43 · Flashcard (2008:913): lật thẻ (bấm hoặc phím Space), chấm 4 mức (phím 1–4) theo lịch ôn của server.
 * Thứ tự: thẻ đến hạn và thẻ mới trước; "Học lại" đưa thẻ về cuối hàng trong phiên.
 */
export function Flashcards({ cards: initial, onReviewed }: { cards: FlashCard[]; onReviewed: () => void }) {
  const [cards, setCards] = useState(initial);
  const queue0 = useMemo(() => {
    const now = Date.now();
    const due = initial.filter((c) => c.state === 'NEW' || !c.due_at || new Date(c.due_at).getTime() <= now);
    return (due.length ? due : initial).map((c) => c.id);
  }, [initial]);
  const [queue, setQueue] = useState<string[]>(queue0);
  const [flipped, setFlipped] = useState(false);
  const [busy, setBusy] = useState(false);
  const card = cards.find((c) => c.id === queue[0]) ?? null;
  const index = card ? cards.findIndex((c) => c.id === card.id) + 1 : cards.length;
  const counts = { NEW: cards.filter((c) => c.state === 'NEW').length, LEARNING: cards.filter((c) => c.state === 'LEARNING').length, MASTERED: cards.filter((c) => c.state === 'MASTERED').length };
  const studied = cards.length - queue.length;

  const speak = useCallback(() => {
    if (!card) return;
    if (card.audio_url) {
      void new Audio(card.audio_url).play().catch(() => undefined);
      return;
    }
    // Không có tệp phát âm: dùng giọng đọc tiếng Anh của trình duyệt.
    if ('speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance(card.front);
      u.lang = 'en-US';
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    }
  }, [card]);

  const rate = useCallback(async (r: Rating) => {
    if (!card || busy || !flipped) return;
    setBusy(true);
    try {
      const x = await api<{ state: State; due_at: string; next: Record<Rating, string> }>(`/flashcards/${card.id}/review`, { method: 'POST', body: { rating: r } });
      setCards((cur) => cur.map((c) => (c.id === card.id ? { ...c, state: x.state, due_at: x.due_at, next: x.next } : c)));
      setQueue((q) => (r === 'AGAIN' ? [...q.slice(1), q[0]] : q.slice(1)));
      setFlipped(false);
      onReviewed();
    } catch {
      showActionError();
    } finally {
      setBusy(false);
    }
  }, [card, busy, flipped, onReviewed]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (flipped) {
        const b = BUTTONS.find(([, , k]) => k === e.key);
        if (b) void rate(b[0]);
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [flipped, rate]);

  if (!cards.length) return <p className={s.empty}>Bộ thẻ chưa có thẻ nào.</p>;

  return (
    <div className={s.wrap}>
      <div className={s.top}>
        <span className={s.cNew}>Mới {counts.NEW}</span>
        <span className={s.cLearn}>Đang học {counts.LEARNING}</span>
        <span className={s.cDone}>Đã thuộc {counts.MASTERED}</span>
        <b>{card ? `Thẻ ${index} / ${cards.length}` : `Đã ôn ${cards.length} / ${cards.length}`}</b>
      </div>
      <div className={s.bar}><i style={{ width: `${(studied / Math.max(1, queue0.length)) * 100}%` }} /></div>

      {card ? (
        <>
          <button type="button" className={s.front} onClick={() => setFlipped((f) => !f)} aria-label="Lật thẻ">
            <small>MẶT TRƯỚC</small>
            <strong>{card.front}</strong>
            {card.phonetic && <em>{card.phonetic}</em>}
            <span className={s.listen} role="button" tabIndex={0} onClick={(e) => { e.stopPropagation(); speak(); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); speak(); } }}>🔈 Nghe phát âm</span>
            <i>Nhấn vào thẻ hoặc phím Space để lật</i>
          </button>
          <div className={`${s.back} ${flipped ? s.backOn : ''}`} aria-live="polite">
            <small>MẶT SAU · hiển thị sau khi lật</small>
            {flipped && (
              <>
                <b>{card.back}</b>
                {card.example && <p>Ví dụ: {card.example}</p>}
                {card.synonyms.length > 0 && <div className={s.syn}>{card.synonyms.map((x) => <span key={x}>{x}</span>)}</div>}
              </>
            )}
          </div>
          <p className={s.ask}>Bạn nhớ từ này thế nào?</p>
          <div className={s.rates}>
            {BUTTONS.map(([r, label, k]) => (
              <button key={r} type="button" className={s[`r${r}`]} onClick={() => void rate(r)} disabled={!flipped || busy} title={flipped ? undefined : 'Lật thẻ trước khi chấm'}>
                <b>{label}</b><span>{card.next[r]} · phím {k}</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className={s.finish}>
          <b>Bạn đã ôn xong lượt này 🎉</b>
          <p>Các thẻ sẽ quay lại đúng lúc cần ôn. Quay lại sau để ôn tiếp.</p>
          <button type="button" onClick={() => { setQueue(cards.map((c) => c.id)); setFlipped(false); }}>Ôn lại toàn bộ thẻ</button>
        </div>
      )}
    </div>
  );
}
