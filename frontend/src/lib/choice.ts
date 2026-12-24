/** A picture to choose by: a design or a paper. */
export const choice = (on: boolean) => `flex min-w-0 flex-col items-center gap-1 rounded-xl border-2 px-1.5 py-2 text-center text-sm font-semibold ${on ? 'border-brand bg-brand-soft text-brand-strong' : 'border-line hover:bg-ground'}`
