export default function Button({ children, variant = 'primary', className = '', ...props }) {
  const base =
    'inline-flex items-center justify-center gap-2 py-3 px-6 rounded-xl font-semibold text-center ' +
    'transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none ' +
    'focus:outline-none focus-visible:ring-4';
  const variants = {
    primary: 'bg-brand-600 text-white shadow-card hover:bg-brand-700 focus-visible:ring-brand-100',
    accent: 'bg-accent-500 text-white shadow-card hover:bg-accent-600 focus-visible:ring-accent-100',
    secondary: 'bg-ink-100 text-ink-800 hover:bg-ink-200 focus-visible:ring-ink-100',
    outline: 'bg-white text-ink-800 border border-ink-200 hover:bg-ink-50 focus-visible:ring-ink-100',
    danger: 'bg-red-600 text-white shadow-card hover:bg-red-700 focus-visible:ring-red-100',
    success: 'bg-emerald-600 text-white shadow-card hover:bg-emerald-700 focus-visible:ring-emerald-100',
  };
  return (
    <button className={`${base} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
}
