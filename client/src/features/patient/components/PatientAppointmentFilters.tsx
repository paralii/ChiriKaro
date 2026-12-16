export type AppointmentFilter = 'all' | 'upcoming' | 'past' | 'cancelled' | 'payment';
export type AppointmentSort = 'upcoming' | 'booked' | 'history';

export function PatientAppointmentFilters({ activeFilter, activeSort, counts, onFilterChange, onSortChange }: {
  activeFilter: AppointmentFilter;
  activeSort: AppointmentSort;
  counts: Record<AppointmentFilter, number>;
  onFilterChange: (filter: AppointmentFilter) => void;
  onSortChange: (sort: AppointmentSort) => void;
}) {
  const tabs: Array<[AppointmentFilter, string]> = [['all', 'All'], ['upcoming', 'Upcoming'], ['past', 'Completed'], ['cancelled', 'Cancelled']];
  return <section aria-label="Appointment list controls" className="grid gap-3 rounded-lg border border-border bg-page/50 p-3 sm:p-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="m-0 text-sm font-semibold text-text-primary">Find an appointment</p><label className="flex items-center gap-2 text-xs font-medium text-text-secondary" htmlFor="appointment-sort">Sort by<select id="appointment-sort" value={activeSort} onChange={(event) => onSortChange(event.target.value as AppointmentSort)} className="min-h-9 rounded-md border border-border-strong bg-surface-elevated px-2.5 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"><option value="upcoming">Upcoming date</option><option value="booked">Recently booked</option><option value="history">Recent updates</option></select></label></div>
    <nav aria-label="Appointment filters" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">{tabs.map(([filter, label]) => <button key={filter} type="button" aria-pressed={activeFilter === filter} onClick={() => onFilterChange(filter)} className={`min-h-10 shrink-0 rounded-md border px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${activeFilter === filter ? 'border-primary bg-primary-soft text-primary-hover' : 'border-border bg-surface text-text-secondary hover:bg-page'}`}>{label}<span className="ml-2 text-xs text-text-muted">{counts[filter]}</span></button>)}</nav>
  </section>;
}
