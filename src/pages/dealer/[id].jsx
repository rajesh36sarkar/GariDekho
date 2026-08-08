import { useRouter } from 'next/router';
import { useState, useEffect } from 'react';
import api from '@/lib/api';
import DealerProfile from '@/components/dealer/DealerProfile';
import Spinner from '@/components/ui/Spinner';

export default function DealerPage() {
  const router = useRouter();
  const { id } = router.query;
  const [user, setUser] = useState(null);
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) {
      const fetchData = async () => {
        try {
          const { data: listingsData } = await api.get(`/listings/search?userId=${id}`);
          // No public "get user by id" endpoint exists, so the dealer's
          // profile info is derived from their first listing's populated
          // seller field. Note: a dealer with zero active listings won't
          // resolve a `user` here and this page will render nothing.
          if (listingsData.vehicles?.length > 0) {
            setUser(listingsData.vehicles[0].seller);
          }
          setListings(listingsData.vehicles || []);
        } catch (error) {
          console.error(error);
        } finally {
          setLoading(false);
        }
      };
      fetchData();
    }
  }, [id]);

  if (loading) return <Spinner />;
  return <DealerProfile user={user} listings={listings} />;
}