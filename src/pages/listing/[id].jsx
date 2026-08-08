import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import api from '@/lib/api';
import ListingDetail from '@/components/listing/ListingDetail';
import Spinner from '@/components/ui/Spinner';

export default function ListingPage() {
  const router = useRouter();
  const { id } = router.query;
  const [vehicle, setVehicle] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) {
      api.get(`/listings/${id}`)
        .then(({ data }) => setVehicle(data))
        .catch(() => router.push('/'))
        .finally(() => setLoading(false));
    }
  }, [id]);

  if (loading) return <Spinner />;
  if (!vehicle) return null;

  return <ListingDetail vehicle={vehicle} />;
}