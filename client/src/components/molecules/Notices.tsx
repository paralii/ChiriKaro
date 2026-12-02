import { useEffect } from 'react';
import toast from 'react-hot-toast';

export function Notices({ error, message }: { error?: string; message?: string }) {
  useEffect(() => {
    if (error) toast.error(error, { id: `error:${error}` });
  }, [error]);
  useEffect(() => {
    if (message) toast.success(message, { id: `success:${message}` });
  }, [message]);
  return null;
}
