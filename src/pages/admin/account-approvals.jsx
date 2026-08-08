import { useEffect, useState } from 'react';
import AdminLayout from '@/components/admin/AdminLayout';
import Spinner from '@/components/ui/Spinner';
import Button from '@/components/ui/Button';
import api from '@/lib/api';

const CALL_OUTCOMES = [
  { value: 'passed', label: 'Passed' },
  { value: 'failed', label: 'Failed' },
  { value: 'unreachable', label: 'Unreachable' },
];

function DealerVerificationRow({ account, onRecorded }) {
  const [outcome, setOutcome] = useState('passed');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const current = account.dealerVerification?.callOutcome || 'not_contacted';

  const record = async () => {
    setBusy(true);
    try {
      const { data } = await api.patch(`/admin/account-approvals/${account._id}/dealer-verification`, { outcome, notes });
      onRecorded(account._id, data.dealerVerification);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to record call outcome');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 pt-3 border-t border-ink-100">
      <p className="text-xs font-semibold text-ink-500 mb-2">
        WhatsApp video call — manual verification (not an API; your team calls the dealer directly)
      </p>
      <p className="text-xs text-ink-400 mb-2">
        Current: <span className="font-medium">{current}</span>
        {account.dealerVerification?.notes && ` — "${account.dealerVerification.notes}"`}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <select value={outcome} onChange={(e) => setOutcome(e.target.value)} className="text-sm border rounded px-2 py-1.5">
          {CALL_OUTCOMES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Notes (optional)"
          className="text-sm border rounded px-2 py-1.5 flex-1 min-w-[160px]"
        />
        <Button onClick={record} disabled={busy} variant="secondary" className="!py-1.5 !px-3 text-sm">
          {busy ? 'Saving…' : 'Record call outcome'}
        </Button>
      </div>
    </div>
  );
}

export default function AccountApprovals() {
  const [status, setStatus] = useState('pending_review');
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const fetchAccounts = async (s) => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/account-approvals', { params: { status: s } });
      setAccounts(data.accounts);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAccounts(status); }, [status]);

  const decide = async (id, decision) => {
    const note = decision === 'reject' ? prompt('Reason for rejecting (shown to the user):') : null;
    if (decision === 'reject' && note === null) return; // cancelled the prompt
    setBusyId(id);
    try {
      await api.patch(`/admin/account-approvals/${id}`, { decision, note });
      setAccounts((prev) => prev.filter((a) => a._id !== id));
    } catch (err) {
      alert(err.response?.data?.error || 'Action failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleVerificationRecorded = (id, dealerVerification) => {
    setAccounts((prev) => prev.map((a) => (a._id === id ? { ...a, dealerVerification } : a)));
  };

  return (
    <AdminLayout>
      <div className="mb-4">
        <h2 className="text-lg font-bold">Account Approvals</h2>
        <p className="text-ink-500 text-sm">
          Every account must be approved here before it can post. Individuals need a complete
          profile + verified phone (already true by the time they reach this queue). Dealers
          additionally need a passed WhatsApp verification call — record that below before
          approving.
        </p>
      </div>

      <div className="flex gap-2 mb-4">
        {['pending_review', 'approved', 'rejected', 'incomplete'].map((s) => (
          <button
            key={s}
            onClick={() => setStatus(s)}
            className={`text-sm px-3 py-1.5 rounded-full ${status === s ? 'bg-brand-700 text-white' : 'bg-ink-100 text-ink-600'}`}
          >
            {s.replace('_', ' ')}
          </button>
        ))}
      </div>

      {loading ? <Spinner /> : accounts.length === 0 ? (
        <div className="app-card p-8 text-center text-ink-400">No accounts in this queue.</div>
      ) : (
        <div className="space-y-3">
          {accounts.map((a) => (
            <div key={a._id} className="app-card p-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <p className="font-semibold">{a.name || 'Unnamed'} <span className="text-xs text-ink-400 font-normal">({a.role})</span></p>
                  <p className="text-xs text-ink-500">{a.phoneNumber || 'no phone'} · {a.email || 'no email'} · {a.district || 'no district'}</p>
                </div>
                {a.isIdentityVerified && <span className="text-xs font-semibold text-emerald-700">✓ Previously verified</span>}
              </div>

              {a.role === 'dealer' && status === 'pending_review' && (
                <DealerVerificationRow account={a} onRecorded={handleVerificationRecorded} />
              )}

              {status === 'pending_review' && (
                <div className="flex gap-2 mt-3">
                  <Button onClick={() => decide(a._id, 'approve')} disabled={busyId === a._id} className="!py-1.5 !px-3 text-sm">
                    Approve
                  </Button>
                  <Button onClick={() => decide(a._id, 'reject')} disabled={busyId === a._id} variant="danger" className="!py-1.5 !px-3 text-sm">
                    Reject
                  </Button>
                </div>
              )}

              {a.accountStatusNote && (
                <p className="text-xs text-ink-400 mt-2">Note: {a.accountStatusNote}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}
