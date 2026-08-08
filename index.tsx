import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';

import { supabase } from '@/services/supabase';

export default function Index() {
  const [loading, setLoading] = useState(true);
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    async function bootstrap() {
      const { data } = await supabase.auth.getSession();

      if (data.session) {
        setLoggedIn(true);

        await supabase.from('profiles').upsert({
          id: data.session.user.id,
          display_name:
            data.session.user.email?.split('@')[0] ?? 'User',
        });
      }

      setLoading(false);
    }

    bootstrap();
  }, []);

  if (loading) return null;

  return loggedIn ? (
    <Redirect href="/watchlist" />
  ) : (
    <Redirect href="/login" />
  );
}