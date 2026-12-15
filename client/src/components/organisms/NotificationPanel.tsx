import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/atoms/Button';
import { notificationService, type Notification } from '@/features/notifications/services/notificationService';

export function NotificationPanel() {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<'unread' | 'all'>('unread');
  const [items, setItems] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const openRef = useRef(open);
  useEffect(() => { openRef.current = open; }, [open]);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [page, count] = await Promise.all([notificationService.list(), notificationService.unreadCount()]);
      setItems(page.items); setUnread(count);
    } catch { setError('Notifications could not be loaded.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    const task = setTimeout(() => { void load(); }, 0);
    return () => clearTimeout(task);
  }, [load]);
  useEffect(() => {
    let stopped = false;
    let socket: WebSocket | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;
    const connect = () => {
      if (stopped || document.visibilityState === 'hidden') return;
      if (socket && socket.readyState <= WebSocket.OPEN) return;
      const endpoint = new URL(import.meta.env.VITE_API_URL || 'http://localhost:5000', window.location.origin);
      endpoint.protocol = endpoint.protocol === 'https:' ? 'wss:' : 'ws:';
      endpoint.pathname = `${endpoint.pathname.replace(/\/?api\/?$/, '').replace(/\/$/, '')}/ws/notifications`;
      const connection = new WebSocket(endpoint.toString());
      socket = connection;
      connection.onopen = () => {
        attempts = 0;
        void notificationService.unreadCount().then(setUnread).catch(() => undefined);
        if (openRef.current) void load();
      };
      connection.onmessage = (event) => {
        try {
          const payload = JSON.parse(String(event.data)) as { type?: string; data?: Notification };
          if (payload.type !== 'notification' || !payload.data) return;
          setItems((current) => current.some((item) => item.notificationId === payload.data!.notificationId) ? current : [payload.data!, ...current].slice(0, 10));
          if (!payload.data.readAt) setUnread((count) => count + 1);
        } catch { /* Ignore malformed frames and keep the panel connected. */ }
      };
      connection.onclose = () => {
        if (socket === connection) socket = null;
        if (stopped) return;
        attempts += 1;
        retry = setTimeout(connect, Math.min(30_000, 1000 * 2 ** Math.min(attempts, 5)));
      };
      connection.onerror = () => connection.close();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') { if (retry) clearTimeout(retry); retry = undefined; connect(); }
      if (document.visibilityState === 'hidden') socket?.close();
    };
    connect();
    document.addEventListener('visibilitychange', onVisibility);
    return () => { stopped = true; if (retry) clearTimeout(retry); document.removeEventListener('visibilitychange', onVisibility); socket?.close(); };
  }, [load]);
  useEffect(() => {
    const onPointer = (event: MouseEvent) => { if (root.current && !root.current.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onPointer); document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onPointer); document.removeEventListener('keydown', onKey); };
  }, []);
  const markRead = async (item: Notification) => {
    if (item.readAt) return;
    try { await notificationService.markRead(item.notificationId); setItems((current) => current.map((n) => n.notificationId === item.notificationId ? { ...n, readAt: new Date().toISOString() } : n)); setUnread((n) => Math.max(0, n - 1)); }
    catch { setError('Could not mark notification as read.'); }
  };
  const visibleItems = filter === 'unread' ? items.filter((item) => !item.readAt) : items;
  return <div className="relative" ref={root}>
    <button type="button" aria-label={`Notifications, ${unread} unread`} aria-expanded={open} onClick={() => { const next = !open; setOpen(next); if (next) void load(); }} className="relative grid size-9 place-items-center rounded-full border border-border text-text-secondary hover:bg-page focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></svg>{unread > 0 ? <span className="absolute -top-1 -right-1 grid min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">{unread > 99 ? '99+' : unread}</span> : null}
    </button>
    {open ? <section aria-label="Notifications" className="absolute top-full right-0 z-50 mt-2 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-lg border border-border bg-surface-elevated shadow-xl">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3"><div><h2 className="m-0 text-sm font-semibold">Notifications</h2><p className="m-0 text-xs text-text-muted">{unread} unread</p></div><div className="flex shrink-0 gap-1" role="group" aria-label="Filter notifications"><Button size="xs" variant={filter === 'unread' ? 'secondary' : 'ghost'} aria-pressed={filter === 'unread'} onClick={() => setFilter('unread')}>Unread</Button><Button size="xs" variant={filter === 'all' ? 'secondary' : 'ghost'} aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>All</Button></div></header>
      {error ? <p role="alert" className="m-0 px-4 py-3 text-sm text-danger">{error}</p> : null}
      {loading && !items.length ? <p className="m-0 px-4 py-8 text-center text-sm text-text-muted">Loading notifications…</p> : !visibleItems.length ? <p className="m-0 px-4 py-8 text-center text-sm text-text-muted">You’re all caught up.</p> : <ul className="m-0 max-h-[min(70vh,32rem)] list-none overflow-y-auto p-0">{visibleItems.map((item) => <li key={item.notificationId} className={`border-b border-border last:border-0 ${item.readAt ? '' : 'bg-primary-soft/30'}`}>
        {item.targetPath ? <Link to={item.targetPath} onClick={() => { void markRead(item); setOpen(false); }} className="block px-4 py-3 text-inherit no-underline hover:bg-page focus-visible:outline-2 focus-visible:outline-focus"><NotificationCopy item={item} /></Link> : <button type="button" onClick={() => void markRead(item)} className="block w-full px-4 py-3 text-left hover:bg-page"><NotificationCopy item={item} /></button>}
      </li>)}</ul>}
    </section> : null}
  </div>;
}

function NotificationCopy({ item }: { item: Notification }) {
  return <><div className="flex items-start justify-between gap-3"><strong className="text-sm font-semibold text-text-primary">{item.title}</strong>{item.readAt ? <svg aria-label="Read" role="img" viewBox="0 0 20 20" fill="none" className="mt-0.5 size-4 shrink-0 text-success"><path d="m5 10 3.2 3.2L15.5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg> : <span aria-label="Unread" className="mt-1 size-2 shrink-0 rounded-full bg-primary" />}</div><p className="mb-1 mt-1 text-sm leading-relaxed text-text-secondary">{item.message}</p><time className="text-xs text-text-muted">{new Date(item.createdAt).toLocaleString()}</time></>;
}
