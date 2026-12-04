import { BrowserRouter } from "react-router-dom";
import AppRouter from "@app/router.tsx";
import { useAuthPersistence } from '@shared/hooks/useAuthPersistence';
import { Toaster } from 'react-hot-toast';
import { AppErrorBoundary } from '@/components/errors/AppErrorBoundary';

export default function App() {
  useAuthPersistence();
  return (
    <BrowserRouter>
      <Toaster position="top-center" toastOptions={{ duration: 4500, className: 'font-sans text-sm shadow-md' }} />
      <AppErrorBoundary><AppRouter /></AppErrorBoundary>
    </BrowserRouter>
  );
}
