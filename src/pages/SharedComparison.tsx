import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Flag } from 'lucide-react';
import PlayerComparison from '@/components/PlayerComparison';
import { gameSessionsService } from '@/services/golfService';
import { GameSession } from '@/types/golf';

// Página de solo lectura que abre el rival desde el link de WhatsApp:
// /comparar?partida=<id>&j1=<id>&j2=<id>. Muestra solo a esos dos jugadores.

type State =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'error' }
  | { status: 'ready'; session: GameSession; ids: [string, string] };

export default function SharedComparison() {
  const [params] = useSearchParams();
  const sessionId = params.get('partida');
  const j1 = params.get('j1');
  const j2 = params.get('j2');
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    if (!sessionId || !j1 || !j2) {
      setState({ status: 'missing' });
      return;
    }
    gameSessionsService
      .getById(sessionId)
      .then((session) => {
        const hasBoth = [j1, j2].every((id) =>
          session?.results.some((r) => r.playerId === id && r.holeResults.length === 18)
        );
        setState(session && hasBoth ? { status: 'ready', session, ids: [j1, j2] } : { status: 'missing' });
      })
      .catch((error) => {
        console.error('Error loading shared comparison:', error);
        setState({ status: 'error' });
      });
  }, [sessionId, j1, j2]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-golf-green/10 via-background to-golf-fairway/10 p-3 sm:p-6">
      <div className="max-w-4xl mx-auto">
        {state.status === 'loading' && <Message text="Cargando la partida…" />}
        {state.status === 'missing' && <Message text="Esta partida ya no existe." />}
        {state.status === 'error' && (
          <Message text="No se pudo cargar la partida. Revisa la señal y vuelve a abrir el link." />
        )}
        {state.status === 'ready' && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 px-1 text-sm text-muted-foreground">
              <Flag className="w-4 h-4 text-golf-green" />
              <span>
                {state.session.course.name} ·{' '}
                {state.session.date.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })}
              </span>
            </div>
            <div className="bg-card rounded-xl p-3 sm:p-6 border border-golf-green/20 shadow-golf">
              <PlayerComparison
                players={state.session.players}
                results={state.session.results}
                onNewComparison={() => {}}
                initialPlayerIds={state.ids}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Message({ text }: { text: string }) {
  return (
    <div className="bg-card rounded-xl p-6 border border-golf-green/20 text-center text-base">{text}</div>
  );
}
