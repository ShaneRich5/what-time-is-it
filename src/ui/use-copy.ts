import { useState } from 'react';

/** Copies text and says how it went. Some browsers and embedded pages refuse. */
export function useCopy() {
  const [copied, setCopied] = useState<{ text: string; ok: boolean } | null>(null);
  const copy = async (text: string) => {
    const ok = await navigator.clipboard.writeText(text).then(() => true, () => false);
    setCopied({ text, ok });
    setTimeout(() => setCopied((c) => (c?.text === text ? null : c)), 4000);
  };
  return { copied, copy };
}
