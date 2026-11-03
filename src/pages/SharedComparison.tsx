import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Flag } from 'lucide-react';
import PlayerComparison from '@/components/PlayerComparison';
import { gameSessionsService } from '@/services/golfService';
import { GameSession } from '@/types/golf';
import { parseShortCode } from '@/utils/whatsappSummary';

// Página de solo lectura que abre el rival desde el link de WhatsApp. Muestra solo a esos dos jugadores.
// Link corto: /c/<8 de la partida>-<4 del jugador 1>-<4 del jugador 2>
// Link largo (los primeros que se enviaron): /comparar?partida=<id>&j1=<id>&j2=<id>

type State =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'error' }
  | { status: 'ready'; session: GameSession; ids: [string, string] };

export default function SharedComparison() {
  const [params] = useSearchParams();
  const { code } = useParams();
  const short = code ? parseShortCode(code) : null;
  const isShort = short !== null;
  const sessionId = short?.session ?? params.get('partida');
  const j1 = short?.player1 ?? params.get('j1');
  const j2 = short?.player2 ?? params.get('j2');
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    if (!sessionId || !j1 || !j2) {
      setState({ status: 'missing' });
      return;
    }
    const load = isShort ? gameSessionsService.getByIdPrefix(sessionId) : gameSessionsService.getById(sessionId);
    load
      .then((session) => {
        // En el link corto los jugadores vienen recortados: cada uno debe coincidir con uno solo
        const find = (id: string) => {
          const matches = session?.results.filter((r) => r.playerId.startsWith(id) && r.holeResults.length === 18) ?? [];
          return matches.length === 1 ? matches[0].playerId : null;
        };
        const id1 = find(j1);
        const id2 = find(j2);
        setState(session && id1 && id2 ? { status: 'ready', session, ids: [id1, id2] } : { status: 'missing' });
      })
      .catch((error) => {
        console.error('Error loading shared comparison:', error);
        setState({ status: 'error' });
      });
  }, [isShort, sessionId, j1, j2]);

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
