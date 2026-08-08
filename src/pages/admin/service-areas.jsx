import { useEffect, useState } from 'react';
import AdminLayout from '@/components/admin/AdminLayout';
import Spinner from '@/components/ui/Spinner';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import Modal from '@/components/ui/Modal';
import api from '@/lib/api';
import { DISTRICTS } from '@/lib/constants';

const STATUS_BADGE = { active: 'dealer', comingSoon: 'featured', paused: 'individual' };
const STATUS_LABEL = { active: 'Active', comingSoon: 'Coming soon', paused: 'Paused' };
const emptyForm = { name: '', district: '', lat: '', lng: '', radiusKm: 20, status: 'comingSoon', notes: '' };

export default function ServiceAreas() {
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const fetchAreas = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/service-areas');
      setAreas(data.areas);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAreas(); }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (area) => {
    setEditingId(area._id);
    setForm({
      name: area.name,
      district: area.district || '',
      lat: area.centerPoint.coordinates[1],
      lng: area.centerPoint.coordinates[0],
      radiusKm: area.radiusKm,
      status: area.status,
      notes: area.notes || '',
    });
    setError('');
    setModalOpen(true);
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setForm((f) => ({ ...f, lat: pos.coords.latitude.toFixed(6), lng: pos.coords.longitude.toFixed(6) }));
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editingId) {
        await api.patch(`/admin/service-areas/${editingId}`, form);
      } else {
        await api.post('/admin/service-areas', form);
      }
      setModalOpen(false);
      fetchAreas();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not save this service area.');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (area, status) => {
    try {
      await api.patch(`/admin/service-areas/${area._id}`, { status });
      fetchAreas();
    } catch (err) {
      alert(err.response?.data?.error || 'Could not update status.');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this service area? The app will stop treating it as launched.')) return;
    try {
      await api.delete(`/admin/service-areas/${id}`);
      fetchAreas();
    } catch (err) {
      alert(err.response?.data?.error || 'Could not delete this service area.');
    }
  };

  return (
    <AdminLayout>
      <div className="mb-4 flex items-start justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold">Service areas</h2>
          <p className="text-ink-500 text-sm">
            This is the actual on/off switch for where GariDekho works. A city with status &quot;Active&quot;
            is where visitors can use the app; anyone outside every active radius sees the
            &quot;not available yet&quot; screen. No redeploy needed — just toggle status below.
          </p>
        </div>
        <Button onClick={openCreate} variant="primary" className="!py-2 !px-4 shrink-0">+ Add city</Button>
      </div>

      {loading ? <Spinner /> : areas.length === 0 ? (
        <div className="app-card p-8 text-center text-ink-400">
          No service areas yet — the app is unreachable everywhere until you add and activate at least one.
        </div>
      ) : (
        <div className="overflow-x-auto bg-white rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-ink-50 text-left text-ink-500">
              <tr>
                <th className="p-3">City</th>
                <th className="p-3">District</th>
                <th className="p-3">Radius</th>
                <th className="p-3">Status</th>
                <th className="p-3">Launched</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {areas.map((a) => (
                <tr key={a._id} className="border-t">
                  <td className="p-3 font-medium">{a.name}</td>
                  <td className="p-3 text-ink-600">{a.district || '—'}</td>
                  <td className="p-3 text-ink-600">{a.radiusKm} km</td>
                  <td className="p-3"><Badge type={STATUS_BADGE[a.status]}>{STATUS_LABEL[a.status]}</Badge></td>
                  <td className="p-3 text-ink-500">{a.launchedAt ? new Date(a.launchedAt).toLocaleDateString() : '—'}</td>
                  <td className="p-3">
                    <div className="flex gap-2 flex-wrap">
                      <button onClick={() => openEdit(a)} className="text-brand-700 text-xs font-semibold hover:underline">Edit</button>
                      {a.status !== 'active' && (
                        <button onClick={() => toggleStatus(a, 'active')} className="text-emerald-700 text-xs font-semibold hover:underline">Activate</button>
                      )}
                      {a.status === 'active' && (
                        <button onClick={() => toggleStatus(a, 'paused')} className="text-amber-700 text-xs font-semibold hover:underline">Pause</button>
                      )}
                      <button onClick={() => handleDelete(a._id)} className="text-red-600 text-xs font-semibold hover:underline">Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)}>
        <h3 className="text-lg font-bold mb-4">{editingId ? 'Edit service area' : 'Add service area'}</h3>
        <form onSubmit={handleSave} className="space-y-3">
          {error && <p className="text-red-600 text-sm bg-red-50 border border-red-100 rounded-lg px-3 py-2">{error}</p>}
          <input type="text" required placeholder="City name (e.g. Kolkata)" value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full border p-2.5 rounded-lg text-sm" />
          <select value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })}
            className="w-full border p-2.5 rounded-lg text-sm">
            <option value="">District (optional)</option>
            {DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-3">
            <input type="number" step="any" required placeholder="Latitude" value={form.lat}
              onChange={(e) => setForm({ ...form, lat: e.target.value })} className="w-full border p-2.5 rounded-lg text-sm" />
            <input type="number" step="any" required placeholder="Longitude" value={form.lng}
              onChange={(e) => setForm({ ...form, lng: e.target.value })} className="w-full border p-2.5 rounded-lg text-sm" />
          </div>
          <button type="button" onClick={useMyLocation} className="text-brand-700 text-xs font-semibold hover:underline">
            Use my current location
          </button>
          <input type="number" min="1" max="200" required placeholder="Radius (km)" value={form.radiusKm}
            onChange={(e) => setForm({ ...form, radiusKm: e.target.value })} className="w-full border p-2.5 rounded-lg text-sm" />
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}
            className="w-full border p-2.5 rounded-lg text-sm">
            <option value="comingSoon">Coming soon</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
          </select>
          <textarea placeholder="Notes (optional)" value={form.notes} rows={2}
            onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full border p-2.5 rounded-lg text-sm resize-none" />
          <Button type="submit" variant="primary" disabled={saving} className="w-full !py-2.5">
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </form>
      </Modal>
    </AdminLayout>
  );
}
