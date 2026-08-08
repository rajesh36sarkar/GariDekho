// Shared wrapper for the static content pages (About, Terms, Privacy,
// FAQ — see pages/about.jsx etc). These are plain Next.js pages, not a
// database-backed CMS with an admin editor — see the note in each
// page's own file header for why that's a deliberate scope decision,
// not an oversight. Centralizing the layout here just keeps their
// typography consistent without duplicating the same wrapper markup
// five times.
export default function LegalPageLayout({ title, updatedDate, children }) {
  return (
    <div className="max-w-2xl mx-auto p-4 py-8">
      <h1 className="text-2xl font-bold text-ink-900 mb-1">{title}</h1>
      {updatedDate && <p className="text-xs text-ink-400 mb-6">Last updated: {updatedDate}</p>}
      {/* Plain Tailwind utilities, not the @tailwindcss/typography plugin's
          `prose` classes — that plugin isn't installed in this project,
          and `prose` silently does nothing without it (no error, just
          unstyled text), which is worse than not using it at all. Each
          content page below applies its own text-sm/space-y/h2 styling
          directly instead. */}
      <div className="text-sm text-ink-700 space-y-4">
        {children}
      </div>
    </div>
  );
}

export function Section({ heading, children }) {
  return (
    <div>
      {heading && <h2 className="text-lg font-bold text-ink-900 mt-6 mb-2">{heading}</h2>}
      {children}
    </div>
  );
}
