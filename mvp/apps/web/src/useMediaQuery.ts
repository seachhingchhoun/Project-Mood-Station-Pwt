import { useEffect, useState } from 'react';

/** Sama dengan breakpoint CSS tempat bar kirim bawah muncul. */
export const MOBILE_QUERY = '(max-width: 800px)';

export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);
  return matches;
}
