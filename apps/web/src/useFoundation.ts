import { useCallback, useEffect, useRef, useState } from 'react';
import { networkInfoSchema, pingResponseSchema, serverInfoSchema } from '@confrade/shared';
import { createConnection, createRequestId } from './connection.js';
import type { ArcadeSocket } from './connection.js';

export function useFoundation(bindSocket?: (socket: ArcadeSocket) => () => void) {
  const socketRef = useRef<ArcadeSocket | null>(null);
  const revision = useRef(0);
  const [status, setStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const [ping, setPing] = useState<{ busy: boolean; latency: number | null; error: string | null }>({ busy: false, latency: null, error: null });
  const [connectionNotice,setConnectionNotice]=useState<{kind:'lost'|'back'|'connecting';text:string}|null>(null);
  const [network, setNetwork] = useState<{ urls: string[]; unavailable: boolean }>({ urls: [], unavailable: false });

  useEffect(() => {
    const socket = createConnection();
    const unbind = bindSocket?.(socket);
    socketRef.current = socket;
    const controller = new AbortController();let connectedOnce=false;let recoveryTimer:ReturnType<typeof setTimeout>|undefined;
    function resetConnection() {
      revision.current += 1;
      setStatus('disconnected');if(connectedOnce){clearTimeout(recoveryTimer);setConnectionNotice({kind:'lost',text:'Conexão perdida. As ações estão bloqueadas; tentando reconectar.'});}
      setPing({ busy: false, latency: null, error: null });
    }
    function ready(info: unknown) {
      if (serverInfoSchema.safeParse(info).success) {setStatus('connected');if(connectedOnce){clearTimeout(recoveryTimer);setConnectionNotice({kind:'back',text:'Conexão restabelecida. Confira sua participação: mãos abandonadas não são restauradas.'});recoveryTimer=setTimeout(()=>setConnectionNotice(null),6000);}connectedOnce=true;}
      else resetConnection();
    }
    function reconnecting() {setStatus('connecting');if(connectedOnce)setConnectionNotice({kind:'connecting',text:'Reconectando à mesa… As ações continuam bloqueadas.'});}
    function connectError(error:Error){resetConnection();if(error.message==='RATE_LIMITED'||error.message==='SERVER_BUSY')setConnectionNotice({kind:'lost',text:'Servidor ocupado ou muitas tentativas. Aguarde alguns segundos para reconectar.'});}
    socket.on('foundation:ready', ready);
    socket.on('disconnect', resetConnection);
    socket.on('connect_error', connectError);
    socket.io.on('reconnect_attempt', reconnecting);
    socket.connect();
    void fetch('/api/network', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Network unavailable');
        const info = networkInfoSchema.parse(await response.json());
        setNetwork({ urls: info.urls, unavailable: false });
      })
      .catch(() => { if (!controller.signal.aborted) setNetwork({ urls: [], unavailable: true }); });
    return () => {
      controller.abort();clearTimeout(recoveryTimer);
      revision.current += 1;
      socket.off('foundation:ready', ready);
      socket.off('disconnect', resetConnection);
      socket.off('connect_error', connectError);
      socket.io.off('reconnect_attempt', reconnecting);
      socket.disconnect();
      unbind?.();
      socketRef.current = null;
    };
  }, [bindSocket]);

  const testConnection = useCallback(async () => {
    const socket = socketRef.current;
    if (!socket?.connected) return;
    const current = ++revision.current;
    const requestId = createRequestId();
    const started = performance.now();
    setPing({ busy: true, latency: null, error: null });
    try {
      const response = pingResponseSchema.parse(await socket.timeout(3000).emitWithAck('foundation:ping', { requestId }));
      if (!response.ok || response.requestId !== requestId) throw new Error('Invalid response');
      if (current === revision.current) setPing({ busy: false, latency: Math.round(performance.now() - started), error: null });
    } catch {
      if (current === revision.current) setPing({ busy: false, latency: null, error: 'Sem resposta do servidor. Tente novamente.' });
    }
  }, []);
  const retryConnection=useCallback(()=>{if(!socketRef.current?.connected)socketRef.current?.connect();},[]);
  return { status, ping, network, testConnection,connectionNotice,retryConnection };
}
