import { Redirect, useLocalSearchParams } from 'expo-router';

export default function ShowDetailsRedirect() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <Redirect
      href={{
        pathname: '/show/[id]/focus',
        params: { id: String(id) },
      }}
    />
  );
}
