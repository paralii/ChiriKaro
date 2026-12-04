import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return <main className="grid min-h-screen place-items-center bg-page p-6"><section className="w-full max-w-lg rounded-xl border border-border bg-surface-elevated p-7 text-center shadow-md"><p className="m-0 text-sm font-semibold tracking-wide text-primary">ERROR 404</p><h1 className="mb-2 mt-3 text-2xl font-bold text-text-primary">Page not found</h1><p className="m-0 text-sm leading-relaxed text-text-secondary">The link may be outdated or the address may be incorrect.</p><Link to="/" className="mt-5 inline-flex min-h-10 items-center rounded-ui bg-primary px-4 text-sm font-semibold text-white">Go to home</Link></section></main>;
}
