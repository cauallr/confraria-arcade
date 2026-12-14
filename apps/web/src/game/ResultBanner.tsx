import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import './result.css';

type Props = { names: string[]; label: string; tie?: boolean; summary?: string };

export function ResultBanner({names, label, tie, summary}: Props) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 5200);
    return () => window.clearTimeout(timer);
  }, []);
  if (!visible) return null;
  return createPortal(<section className="guild-result" role="status" aria-atomic="true">
    <button type="button" aria-label="Dispensar resultado" onClick={() => setVisible(false)}>×</button>
    <small>✦ {label} ✦</small>
    <strong>{!names.length ? 'Sem vencedor' : tie ? 'Empate' : names.length > 1 ? '🏆 Vencedores' : '🏆 Vitória!'}</strong>
    {!!names.length && <b>{names.join(' · ')}</b>}
    {summary && <span>{summary}</span>}
  </section>, document.body);
}
