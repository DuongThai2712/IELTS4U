'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { showActionError } from '@/components/GlobalToasts';
import { Modal } from '@/components/Modal';
import { StateInner } from '@/components/state/StateScreen';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fileSize, reasonLabel, REJECT_REASONS, SKILL_LABEL, TYPE_LABEL, vnDay, vnTime, type ContentDetail } from '@/lib/content';
import { usePathSegment } from '@/lib/route';
import s from './View.module.css';

/* eslint-disable @next/next/no-img-element */
const EVENT: Record<string, string> = {
  SUBMITTED: 'Gửi duyệt', RESUBMITTED: 'Gửi duyệt lại', REJECTED: 'Từ chối', APPROVED: 'Đã duyệt', WITHDRAWN: 'Rút về nháp', REMOVED: 'Đã gỡ', RESTORED: 'Khôi phục', REVISION_APPROVED: 'Bản sửa được duyệt',
};

/** datetime-local coi như giờ Việt Nam (UTC+7, không DST) → ISO UTC cho API. */
function vnPublishIso(v: string): string {
  return new Date(v.slice(0, 16) + ':00+07:00').toISOString();
}

/** Giá trị min cho datetime-local theo giờ Việt Nam, định dạng "YYYY-MM-DDTHH:mm". */
function vnMinLocal(): string {
  return new Date(Date.now() + 60000).toLocaleString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).slice(0, 16).replace(' ', 'T');
}

/** SCR-15 · Chi tiết nội dung chờ duyệt (145:453) + SCR32 từ chối (397:1202) / phê duyệt (397:1298) + MD-07 xác nhận (145:623). */
export default function View() {
  const id = usePathSegment(3);
  const router = useRouter();
  const { me } = useAuth();
  const [doc, setDoc] = useState<ContentDetail | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'not-found' | 'error'>('loading');
  const [dialog, setDialog] = useState<'reject' | 'approve' | 'confirm' | null>(null);
  const [reason, setReason] = useState('WRONG_ANSWER');
  const [comment, setComment] = useState('');
  const [when, setWhen] = useState<'now' | 'later'>('now');
  const [at, setAt] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id || id === '_') return;
    api<ContentDetail>(`/mod/contents/${encodeURIComponent(id)}`)
      .then((d) => { setDoc(d); setState('ok'); })
      .catch((e) => setState(e instanceof ApiError && e.status === 404 ? 'not-found' : 'error'));
  }, [id]);

  const open = async (fileId: string) => {
    try {
      const r = await api<{ url: string }>(`/files/${fileId}/url`);
      window.open(r.url, '_blank', 'noopener');
    } catch {
      showActionError();
    }
  };

  const fail = (e: unknown) => {
    if (e instanceof ApiError && e.code === 'STRUCTURE_INCOMPLETE') setErr('Đề chưa đủ điều kiện duyệt: hãy hoàn thiện ở “Soạn đề có cấu trúc”.');
    else if (e instanceof ApiError && (e.status === 409 || e.status === 403)) setErr(e.message);
    else if (e instanceof ApiError && e.status === 400) setErr(Object.values(e.fields)[0] ?? e.message);
    else showActionError();
  };

  const reject = async () => {
    if (comment.trim().length < 10) return setErr('Vui lòng nhập nhận xét (tối thiểu 10 ký tự) để người đóng góp biết cần sửa gì.');
    setBusy(true);
    setErr('');
    try {
      await api(`/mod/contents/${doc!.id}/reject`, { method: 'POST', body: { reason_code: reason, comment: comment.trim() } });
      router.push('/quan-tri/noi-dung/hang-cho/');
    } catch (e) {
      fail(e);
      setBusy(false);
    }
  };

  const approve = async () => {
    setBusy(true);
    setErr('');
    try {
      // Chuyển "YYYY-MM-DDTHH:mm" (giờ Việt Nam UTC+7) sang ISO 8601 đầy đủ trước khi gửi.
      // Tránh Date() tự parse theo timezone browser có thể khác UTC+7.
      const publishAt = when === 'later' && at ? vnPublishIso(at) : null;
      await api(`/mod/contents/${doc!.id}/approve`, { method: 'POST', body: { note_to_contributor: note.trim() || null, publish_at: publishAt } });
      router.push('/quan-tri/noi-dung/hang-cho/');
    } catch (e) {
      fail(e);
      setDialog('approve');
      setBusy(false);
    }
  };

  /** SCR32 phê duyệt → "Hiển thị ngay" cần xác nhận lần cuối bằng MD-07; "Lên lịch" duyệt luôn. */
  const approveStep = () => {
    if (when === 'later') {
      if (!at) return setErr('Vui lòng chọn thời điểm hiển thị.');
      // datetime-local trả về "YYYY-MM-DDTHH:mm" (không có timezone).
      // Coi đây là giờ Việt Nam (UTC+7) để tránh nhầm múi giờ khi so sánh.
      const localMs = new Date(at.slice(0, 16) + ':00+07:00').getTime();
      if (isNaN(localMs) || localMs <= Date.now()) return setErr('Vui lòng chọn thời điểm hiển thị trong tương lai.');
      return void approve();
    }
    setErr('');
    setDialog('confirm');
  };

  if (state !== 'ok' || !doc) return <StateInner kind={state === 'ok' ? 'loading' : state} />;

  const pending = doc.status === 'PENDING';
  const history = doc.timeline.filter((t) => EVENT[t.action]).reverse();
  const structured = doc.type === 'EXAM' || doc.type === 'QUESTION';
  const head = (
    <div className={s.dHead}>
      <img src="/figma/m2/r-box.svg" alt="" width={524.8} height={62.4} className={s.dBox} />
      <span className={s.dPill}>{TYPE_LABEL[doc.type]}</span>
      <b>{doc.title}</b>
      <span className={s.dMeta}>Người đóng góp: {doc.author?.name ?? '—'} · gửi {vnDay(doc.submitted_at)} {vnTime(doc.submitted_at)}</span>
    </div>
  );

  return (
    <div className={s.body}>
      <div className={s.crumb}>
        <Link href="/quan-tri/noi-dung/hang-cho/">Nội dung</Link><span>/</span><Link href="/quan-tri/noi-dung/hang-cho/">Hàng chờ duyệt</Link><span>/</span><span>Chi tiết hàng chờ duyệt</span>
      </div>
      <div className={s.divider} />

      <div className={s.main}>
        <section className={s.card}>
          <header className={s.cardHead}>
            <span className={`${s.badge} ${s['b' + doc.type]}`}>{TYPE_LABEL[doc.type]}</span>
            <div>
              <h1>{doc.revision_of ? `${doc.title} (bản sửa)` : doc.title}</h1>
              <p>Xem trước nội dung · hiển thị đúng như người học sẽ thấy</p>
            </div>
          </header>
          <div className={s.preview}>
            {doc.locked_by && doc.locked_by.id !== me?.id && <p className={s.lock}>{doc.locked_by.name} đang xem xét tài liệu này. Hãy phối hợp để tránh duyệt trùng.</p>}
            {doc.skills.length > 0 && <p className={s.skills}>Kỹ năng: {doc.skills.map((k) => SKILL_LABEL[k]).join(', ')}</p>}
            {doc.description && <section><h2>Mô tả ngắn</h2><p className={s.text}>{doc.description}</p></section>}
            {doc.body && <section><h2>Nội dung</h2><p className={s.text}>{doc.body}</p></section>}
            {doc.attachments.length > 0 && (
              <section>
                <h2>Tệp đính kèm</h2>
                <ul className={s.files}>
                  {doc.attachments.map((f) => (
                    <li key={f.id}>
                      <img src="/figma/m2/f-file.svg" alt="" width={17.8} height={21.8} />
                      <b>{f.name ?? 'tệp'}</b><span>{fileSize(f.size)}</span>
                      <button type="button" onClick={() => void open(f.id)}>Mở tệp</button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {doc.reviewer_notes && <section><h2>Đáp án và ghi chú cho người duyệt</h2><p className={s.text}>{doc.reviewer_notes}</p></section>}
            {structured && (
              <section>
                <h2>Kiểm tra trước khi duyệt</h2>
                <ul className={s.checks}>
                  {doc.checks.map((c) => <li key={c.key} className={c.ok ? s.ok : s.bad}>{c.ok ? '✓' : '✗'} {c.label}</li>)}
                </ul>
                {pending && <Link href={`/quan-tri/noi-dung/soan-de/${doc.id}/`} className={s.compose}>Soạn đề có cấu trúc</Link>}
              </section>
            )}
          </div>
        </section>

        <aside className={s.side}>
          <h2>Người đóng góp</h2>
          <div className={s.who}><span className={s.avatar} aria-hidden="true" /><span>{doc.author?.name ?? '—'}</span></div>
          <h2 className={s.h2b}>Ngày gửi</h2>
          <p className={s.when}>{vnDay(doc.submitted_at)} {vnTime(doc.submitted_at)}</p>
          <h2 className={s.h2b}>Lịch sử duyệt</h2>
          <div className={s.history}>
            {history.length ? (
              <ul>
                {history.map((t, i) => (
                  <li key={i}>
                    <b>{EVENT[t.action]}</b> · {vnDay(t.at)}{t.actor ? ` · ${t.actor}` : ''}
                    {t.action === 'REJECTED' && t.details?.reason_code ? <span>{reasonLabel(String(t.details.reason_code))}: “{String(t.details.comment ?? '')}”</span> : null}
                  </li>
                ))}
              </ul>
            ) : 'Chưa có duyệt lần nào'}
          </div>
        </aside>
      </div>

      <footer className={s.bar}>
        <Link href="/quan-tri/noi-dung/hang-cho/" className={s.back}>Quay lại hàng chờ</Link>
        {pending && (
          <>
            <button type="button" className={s.reject} onClick={() => { setErr(''); setDialog('reject'); }}>Từ chối</button>
            <button type="button" className={s.approve} onClick={() => { setErr(''); setDialog('approve'); }}>Duyệt</button>
          </>
        )}
      </footer>

      {/* SCR32 · Từ chối tài liệu */}
      <Modal open={dialog === 'reject'} onClose={() => setDialog(null)} label="Từ chối tài liệu" busy={busy}>
        <div className={s.dlg} style={{ height: 639 }}>
          <div className={s.dTitle}>
            <span className={s.dIcon}><img src="/figma/m2/r-circle.svg" alt="" width={44} height={44} /><img src="/figma/m2/r-x.svg" alt="" width={13.8} height={13.8} className={s.dX} /></span>
            <h2>Từ chối tài liệu</h2>
          </div>
          {head}
          <p className={s.dLabel} style={{ top: 184 }}>Lý do chính</p>
          <div className={s.reasons} role="radiogroup" aria-label="Lý do chính">
            {REJECT_REASONS.map(([k, l]) => (
              <label key={k} className={s.radio}>
                <input type="radio" name="reason" checked={reason === k} onChange={() => setReason(k)} />
                <span className={s.ring}><img src="/figma/m2/r-radio-off.svg" alt="" width={23.64} height={24.31} />{reason === k && <img src="/figma/m2/r-radio-dot.svg" alt="" width={10} height={10.32} className={s.dot} />}</span>
                <span className={reason === k ? s.radioOn : undefined}>{l}</span>
              </label>
            ))}
          </div>
          <p className={s.dLabel} style={{ top: 382 }}>Nhận xét gửi người đóng góp <i>*</i></p>
          <textarea className={s.dArea} style={{ top: 411, left: 44 }} value={comment} onChange={(e) => setComment(e.target.value.slice(0, 500))} placeholder="Viết nhận xét......" aria-label="Nhận xét gửi người đóng góp" />
          <p className={s.dHint}>Vui lòng nhập nhận xét để người đóng góp biết cần sửa gì.<span>{comment.length}/500</span></p>
          {err && <p className={s.dErr} style={{ top: 548 }}>{err}</p>}
          <button type="button" className={s.dCancel} style={{ left: 311, top: 565 }} onClick={() => setDialog(null)} disabled={busy}>Hủy</button>
          <button type="button" className={`${s.dReject} ${comment.trim().length >= 10 ? s.dRejectOn : ''}`} onClick={() => void reject()} disabled={busy} aria-busy={busy}>Từ chối</button>
        </div>
      </Modal>

      {/* SCR32 · Phê duyệt tài liệu */}
      <Modal open={dialog === 'approve'} onClose={() => setDialog(null)} label="Duyệt tài liệu này?" busy={busy}>
        <div className={s.dlg} style={{ height: 514 }}>
          <div className={s.dTitle}>
            <span className={s.dIcon}><img src="/figma/m2/a-circle.svg" alt="" width={44} height={44} /></span>
            <h2>Duyệt tài liệu này?</h2>
          </div>
          {head}
          <div className={s.when2} role="radiogroup" aria-label="Thời điểm hiển thị">
            <label className={s.radioA}>
              <input type="radio" name="when" checked={when === 'now'} onChange={() => setWhen('now')} />
              <span className={s.ringA}><img src="/figma/m2/a-radio.svg" alt="" width={25.6} height={25.6} />{when === 'now' && <img src="/figma/m2/a-dot.svg" alt="" width={10.91} height={10.91} className={s.dotA} />}</span>
              <span><b>Hiển thị ngay</b><small>Xuất hiện trong Thư viện nội dung sau khi duyệt.</small></span>
            </label>
            <label className={s.radioA}>
              <input type="radio" name="when" checked={when === 'later'} onChange={() => setWhen('later')} />
              <span className={s.ringA}><img src="/figma/m2/a-radio.svg" alt="" width={25.6} height={25.6} />{when === 'later' && <img src="/figma/m2/a-dot.svg" alt="" width={10.91} height={10.91} className={s.dotA} />}</span>
              <span className={s.later}>Lên lịch hiển thị{when === 'later' && <input type="datetime-local" value={at} min={vnMinLocal()} onChange={(e) => { setAt(e.target.value); setErr(''); }} aria-label="Thời điểm hiển thị" />}</span>
            </label>
          </div>
          <p className={s.dLabel} style={{ top: 272, left: 37 }}>Ghi chú cho người đóng góp</p>
          <textarea className={s.dArea} style={{ top: 299, left: 42 }} value={note} onChange={(e) => setNote(e.target.value.slice(0, 500))} placeholder="Không bắt buộc" aria-label="Ghi chú cho người đóng góp" />
          {err && <p className={s.dErr} style={{ top: 412 }}>{err}</p>}
          <button type="button" className={s.dCancel} style={{ left: 233, top: 431 }} onClick={() => setDialog(null)} disabled={busy}>Hủy</button>
          <button type="button" className={s.dApprove} onClick={approveStep} disabled={busy} aria-busy={busy}>Duyệt tài liệu</button>
        </div>
      </Modal>

      {/* MD-07 · Xác nhận duyệt */}
      <Modal open={dialog === 'confirm'} onClose={() => setDialog('approve')} label="Duyệt và xuất bản nội dung này?" busy={busy}>
        <div className={s.md07}>
          <h2>Duyệt và xuất bản nội dung này?</h2>
          <p>Nội dung sẽ hiển thị cho người học.</p>
          <button type="button" className={s.mdCancel} onClick={() => setDialog('approve')} disabled={busy}>Hủy</button>
          <button type="button" className={s.mdOk} onClick={() => void approve()} disabled={busy} aria-busy={busy}>Xác nhận</button>
        </div>
      </Modal>
    </div>
  );
}
