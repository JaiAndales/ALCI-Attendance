'use client';

import { useCallback, useState } from 'react';

export function useNotice() {
  const [notice, setNotice] = useState('');
  const showNotice = useCallback((message: string) => setNotice(message), []);
  return { notice, showNotice };
}
