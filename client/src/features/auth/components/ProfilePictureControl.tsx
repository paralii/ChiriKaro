import { useRef, useState, type ChangeEvent } from 'react';
import { Button } from '@/components/atoms/Button';
import { AuthenticatedAvatar } from '@/components/atoms/AuthenticatedAvatar';

export function ProfilePictureControl({ name, avatar, busy, onUpload, onRemove }: {
  name: string; avatar?: string | null; busy: boolean; onUpload: (file: File) => void; onRemove: () => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');

  const chooseAvatar = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setError('Choose a JPEG, PNG, or WebP image.'); return; }
    if (file.size > 3 * 1024 * 1024) { setError('Choose an image smaller than 3 MB.'); return; }
    setError('');
    onUpload(file);
  };

  return <div className="grid gap-3 rounded-lg border border-border bg-surface p-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:p-4">
    {avatar ? <AuthenticatedAvatar avatar={avatar} alt="Your profile" className="size-14 rounded-full border border-border object-cover" fallback={<span aria-hidden="true" className="grid size-14 place-items-center rounded-full bg-primary-soft text-xl font-semibold text-primary">{name.trim().slice(0, 1).toUpperCase()}</span>} /> : <span aria-hidden="true" className="grid size-14 place-items-center rounded-full bg-primary-soft text-xl font-semibold text-primary">{name.trim().slice(0, 1).toUpperCase()}</span>}
    <div><p className="m-0 text-sm font-semibold text-text-primary">Profile picture</p><p className="mb-0 mt-1 text-xs leading-relaxed text-text-muted">JPEG, PNG, or WebP · up to 3 MB</p></div>
    <div className="flex flex-wrap gap-2 sm:justify-end">
      <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={chooseAvatar} />
      <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => fileInput.current?.click()}>{avatar ? 'Change picture' : 'Add picture'}</Button>
      {avatar ? <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={onRemove}>Remove</Button> : null}
    </div>
    {error ? <p role="alert" className="m-0 text-xs text-danger sm:col-span-3">{error}</p> : null}
  </div>;
}
