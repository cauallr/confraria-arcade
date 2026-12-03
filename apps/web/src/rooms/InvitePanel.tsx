import { useState } from 'react';

export function InvitePanel({ code, lanUrls }: { code: string; lanUrls: string[] }) {
  const [origin, setOrigin] = useState(location.origin);
  const [message, setMessage] = useState('');
  const origins = [...new Set([location.origin, ...lanUrls])];
  const link = `${origin}/?room=${code}`;
  async function copy() {
    try {
      if (!navigator.clipboard) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(link); setMessage('Link copiado.');
    } catch {
      const input = document.getElementById('invite-link') as HTMLInputElement | null;
      input?.focus(); input?.select(); setMessage('Link selecionado. Use Copiar no seu dispositivo.');
    }
  }
  return <div className="invite-panel"><p>Compartilhe o código <strong>{code}</strong> ou este link. O convidado escolhe seu próprio apelido.</p><label>Endereço para convite<select value={origin} onChange={(event) => { setOrigin(event.target.value); setMessage(''); }}>{origins.map((url) => <option key={url} value={url}>{url}</option>)}</select></label><label>Link de convite<input id="invite-link" readOnly value={link} onFocus={(event) => event.target.select()} /></label><button className="secondary" onClick={() => { void copy(); }}>Copiar link</button><p className="copy-message" role="status">{message}</p><p className="lobby-note">Todos precisam estar na mesma rede. Para outro dispositivo, escolha o IP do Wi-Fi ou cabo do servidor. localhost só abre no próprio computador.</p></div>;
}
