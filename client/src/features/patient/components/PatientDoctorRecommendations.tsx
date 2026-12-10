import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/atoms/Button';
import { Input } from '@/components/atoms/Input';
import { Notice } from '@/components/atoms/Notice';
import { doctorRecommendationService } from '@/features/patient/services/doctorRecommendationService';
import { getErrorMessage } from '@/shared/lib/http';
import axios from 'axios';

const tomorrowDate = () => { const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1); return tomorrow.toLocaleDateString('en-CA'); };
export function PatientDoctorRecommendations() {
  const [open, setOpen] = useState(false); const [symptoms, setSymptoms] = useState(''); const [date, setDate] = useState(tomorrowDate); const [step, setStep] = useState<'symptoms' | 'date'>('symptoms'); const [result, setResult] = useState<Awaited<ReturnType<typeof doctorRecommendationService.recommend>> | null>(null); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [info, setInfo] = useState('');
  const symptomsInputRef = useRef<HTMLTextAreaElement>(null);
  const submitSymptoms = (event: FormEvent) => { event.preventDefault(); if (!symptoms.trim()) return; setError(''); setStep('date'); };
  const submitDate = async (event: FormEvent) => { event.preventDefault(); await findRecommendations(); };
  const findRecommendations = async () => { const items = symptoms.split(/\n|,/).map((item) => item.trim()).filter(Boolean); setBusy(true); setError(''); setInfo(''); try { setResult(await doctorRecommendationService.recommend(items, date)); } catch (reason) { if (axios.isAxiosError(reason) && reason.response?.status === 503) setInfo('We couldn’t find suggestions for this search right now. Please try again in a moment, or browse Find Care.'); else setError(getErrorMessage(reason, 'Could not recommend available doctors.')); } finally { setBusy(false); } };
  const updateSymptoms = (value: string) => {
    setSymptoms(value);
    const field = symptomsInputRef.current;
    if (field) { field.style.height = 'auto'; field.style.height = `${Math.min(field.scrollHeight, 144)}px`; }
  };
  return <div className="fixed right-3 bottom-3 z-40 max-w-[calc(100vw-1.5rem)] sm:right-6 sm:bottom-6">
    {open ? <section aria-label="ChiriKaro care assistant" className="mb-3 flex max-h-[min(78dvh,40rem)] w-[min(22rem,calc(100vw-1.5rem))] min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface-elevated shadow-lg motion-safe:animate-rise-in">
      <header className="flex items-center justify-between gap-3 bg-primary px-4 py-3.5 text-white"><div className="flex items-center gap-3"><span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-white/15 text-lg">✦</span><div><p className="m-0 text-sm font-semibold">Care assistant</p><p className="mb-0 mt-0.5 text-xs text-white/80">Find a dentist for your needs</p></div></div><button type="button" aria-label="Close care assistant" onClick={() => setOpen(false)} className="grid size-8 place-items-center rounded-full text-xl text-white/90 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">×</button></header>
      <div className="grid min-w-0 gap-3 overflow-y-auto p-4">
        {step === 'symptoms' && !result ? <>
          <div className="max-w-[92%] rounded-xl rounded-tl-sm bg-page p-3 text-sm leading-relaxed text-text-secondary">What symptoms are you experiencing?</div>
          <form className="grid gap-2" onSubmit={submitSymptoms}>
            <label className="sr-only" htmlFor="care-assistant-symptoms">What symptoms are you experiencing?</label>
            <textarea id="care-assistant-symptoms" ref={symptomsInputRef} value={symptoms} onChange={(event) => updateSymptoms(event.target.value)} maxLength={2400} rows={1} required placeholder="Type your symptoms…" className="min-h-11 w-full resize-none overflow-y-auto rounded-ui border border-border-strong bg-surface-elevated px-3 py-3 text-sm font-normal leading-5 text-text-primary outline-none transition-[color,background-color,border-color,box-shadow] duration-interactive placeholder:text-text-muted/80 hover:border-text-muted/60 focus-visible:border-focus focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1 focus-visible:ring-offset-surface-elevated" />
            <Button type="submit" size="sm" disabled={!symptoms.trim()}>Continue</Button>
          </form>
        </> : null}
        {step === 'date' && !result ? <>
          <div className="ml-auto max-w-[92%] whitespace-pre-wrap break-words rounded-xl rounded-tr-sm bg-primary-soft p-3 text-sm leading-relaxed text-text-primary">{symptoms}</div>
          <div className="max-w-[92%] rounded-xl rounded-tl-sm bg-page p-3 text-sm leading-relaxed text-text-secondary">Thanks for sharing. When would you like to visit? Choose a preferred date and I’ll look for available dentists.</div>
          <form className="grid gap-3" onSubmit={(event) => void submitDate(event)}>
            <label className="grid gap-1.5 text-xs font-semibold text-text-secondary">Preferred date<Input type="date" min={tomorrowDate()} value={date} onChange={(event) => setDate(event.target.value)} required /></label>
            {error ? <Notice tone="error">{error}</Notice> : null}
            {info ? <><Notice tone="info">{info}</Notice><Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => void findRecommendations()}>Try again</Button></> : null}
            <div className="flex gap-2"><Button type="button" size="sm" variant="secondary" onClick={() => { setStep('symptoms'); setError(''); }}>Back</Button><Button size="sm" disabled={busy}>{busy ? 'Finding dentists…' : 'Find available dentists'}</Button></div>
          </form>
        </> : null}
        {result ? <><div className="ml-auto max-w-[92%] rounded-xl rounded-tr-sm bg-primary-soft p-3 text-sm leading-relaxed text-text-primary">{new Date(`${result.date}T00:00:00`).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</div><div className="max-w-[92%] rounded-xl rounded-tl-sm bg-page p-3 text-sm leading-relaxed text-text-secondary">Here are the dentists available for your selected date.</div><Notice tone="warning">{result.notice}</Notice>{result.recommendations.length ? result.recommendations.map((doctor) => <article key={doctor.listingId} className="grid gap-2 rounded-xl border border-border p-3"><div><h3 className="m-0 text-sm font-semibold text-text-primary">{doctor.professionalTitle ? `${doctor.professionalTitle} ` : ''}{doctor.doctorName}</h3><p className="mb-0 mt-1 text-xs text-text-muted">{doctor.clinicName} · {doctor.reason}</p><p className="mb-0 mt-1 text-xs text-text-secondary">Available: {doctor.availableTimes.join(', ')}</p></div><Link to={`/patient/doctors/${encodeURIComponent(doctor.listingId)}?date=${encodeURIComponent(result.date)}`}><Button type="button" size="sm" className="w-full">View and book</Button></Link></article>) : <p className="m-0 rounded-xl bg-page p-3 text-sm text-text-secondary">No currently available dentist matched. Try another date or browse Find Care.</p>}<button type="button" onClick={() => { setResult(null); setStep('symptoms'); setSymptoms(''); setError(''); setInfo(''); }} className="justify-self-start text-sm font-semibold text-primary-hover underline underline-offset-4">Start a new search</button></> : null}
      </div>
      <footer className="border-t border-border px-4 py-2 text-center text-[10px] leading-relaxed text-text-muted">Suggestions support your search and don’t replace a dentist’s diagnosis.</footer>
    </section> : null}
    <div className="flex justify-end"><button type="button" aria-expanded={open} aria-label={open ? 'Close care assistant' : 'Open care assistant'} onClick={() => setOpen((value) => !value)} className="flex min-h-12 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-white shadow-lg transition-[transform,background-color,box-shadow] duration-interactive hover:-translate-y-0.5 hover:bg-primary-hover hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"><span aria-hidden="true" className="text-lg">✦</span><span>{open ? 'Close' : 'Ask ChiriKaro'}</span></button></div>
  </div>;
}
