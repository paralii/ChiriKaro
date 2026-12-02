import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

type Props = { children: ReactNode };
type State = { failed: boolean };

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };
  static getDerivedStateFromError(): State { return { failed: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('Application render error', error, info.componentStack); }
  render() {
    if (this.state.failed) return <main role="alert" className="grid min-h-screen place-items-center bg-page p-6"><section className="w-full max-w-lg rounded-xl border border-border bg-surface-elevated p-7 text-center shadow-md"><p className="m-0 text-sm font-semibold tracking-wide text-danger">ERROR 500</p><h1 className="mb-2 mt-3 text-2xl font-bold text-text-primary">Something went wrong</h1><p className="m-0 text-sm leading-relaxed text-text-secondary">This page hit an unexpected error. You can retry it or return to the home page.</p><div className="mt-5 flex justify-center gap-3"><button type="button" onClick={() => this.setState({ failed: false })} className="min-h-10 rounded-ui bg-primary px-4 text-sm font-semibold text-white">Try again</button><Link to="/" onClick={() => this.setState({ failed: false })} className="inline-flex min-h-10 items-center rounded-ui border border-border-strong px-4 text-sm font-semibold text-text-secondary">Home</Link></div></section></main>;
    return this.props.children;
  }
}
