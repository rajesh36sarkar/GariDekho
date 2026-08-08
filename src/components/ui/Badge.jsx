export default function Badge({ children, type = 'default', className = '' }) {
  const colors = {
    dealer: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
    individual: 'bg-ink-100 text-ink-700 ring-1 ring-inset ring-ink-200',
    featured: 'bg-accent-50 text-accent-700 ring-1 ring-inset ring-accent-200',
    // Gradient background specifically (not just a solid color like the
    // others) — matches the product brief's explicit call for Pro Max to
    // visually stand out from a regular dealer badge, not just say
    // different text in the same style.
    pro_max: 'bg-gradient-to-r from-accent-500 to-brand-700 text-white ring-1 ring-inset ring-accent-300',
    // Deliberately blue, not green/gold like dealer/pro_max — this
    // represents IDENTITY verification (admin-reviewed profile, and for
    // dealers a passed WhatsApp call — see User.isIdentityVerified), a
    // completely different axis from subscription tier. A Pro Max
    // dealer and a Verified badge can and should show together; using
    // the same color family for both would blur that distinction.
    verified: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200',
    default: 'bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-200',
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide rounded-full ${colors[type] || colors.default} ${className}`}>
      {children}
    </span>
  );
}
