import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { AlertTriangle, ArrowLeft, Flag, MessageCircle, Pencil, UserPlus } from 'lucide-react';
import { GameSession, GolfCourse, Player, RoundResult } from '@/types/golf';
import { golfCoursesService, playersService, gameSessionsService } from '@/services/golfService';
import { calculateRoundResult, createComparison } from '@/utils/golfCalculations';
import { buildWhatsAppSummary, SummaryOption } from '@/utils/whatsappSummary';
import {
  QUICK_COURSE_NAME,
  QUICK_ME,
  findMe,
  findQuickCourse,
  findResumableSession,
  sortRivalsByRecent,
  toLocalDateString,
} from '@/utils/quickRound';
import QuickPlayerPicker from '@/components/QuickPlayerPicker';
import ScoreEntry from '@/components/ScoreEntry';
import PlayerComparison from '@/components/PlayerComparison';
import WhatsAppShareDialog from '@/components/WhatsAppShareDialog';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

type Step =
  | 'loading'
  | 'error'
  | 'resume'
  | 'me'
  | 'myScore'
  | 'pickRival'
  | 'rivalScore'
  | 'compare'
  | 'pickCorrection'
  | 'correct';

interface QuickRoundProps {
  onFinish: () => void;
}

const fullName = (p: Player) => `${p.firstName} ${p.lastName}`;
const isComplete = (session: GameSession, playerId: string) =>
  session.results.some((r) => r.playerId === playerId && r.holeResults.length === 18);
const NO_RESULTS: RoundResult[] = [];

export default function QuickRound({ onFinish }: QuickRoundProps) {
  const { toast } = useToast();
  const [step, setStep] = useState<Step>('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [course, setCourse] = useState<GolfCourse | null>(null);
  const [me, setMe] = useState<Player | null>(null);
  const [allPlayers, setAllPlayers] = useState<Player[]>([]);
  const [sessions, setSessions] = useState<GameSession[]>([]);
  const [resumable, setResumable] = useState<GameSession | null>(null);

  const [date, setDate] = useState(() => new Date());
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [players, setPlayers] = useState<Player[]>([]); // [0] = yo
  const [results, setResults] = useState<RoundResult[]>([]);
  const [rival, setRival] = useState<Player | null>(null);
  const [correctingId, setCorrectingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  // Jugadores que ya están en session_players (para no insertarlos dos veces al reintentar)
  const savedIds = useRef(new Set<string>());

  // Cada paso abre arriba (en el celular la lista de rivales es larga)
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  useEffect(() => {
    const load = async () => {
      try {
        const [courses, playersData, sessionsData] = await Promise.all([
          golfCoursesService.getAll(),
          playersService.getAll(),
          gameSessionsService.getAll(),
        ]);
        const quickCourse = findQuickCourse(courses);
        const quickMe = findMe(playersData);
        if (!quickCourse) {
          setErrorMessage(`No encontré el campo «${QUICK_COURSE_NAME}». Revisa el nombre en Configuración.`);
          setStep('error');
          return;
        }
        if (!quickMe) {
          setErrorMessage(`No encontré al jugador «${QUICK_ME.firstName} ${QUICK_ME.lastName}». Revisa el nombre en Configuración.`);
          setStep('error');
          return;
        }
        setCourse(quickCourse);
        setMe(quickMe);
        setAllPlayers(playersData);
        setSessions(sessionsData);
        const today = findResumableSession(sessionsData, quickCourse.id, new Date(), quickMe.id);
        setResumable(today);
        setStep(today ? 'resume' : 'me');
      } catch (error) {
        console.error('Error loading quick round:', error);
        setErrorMessage('No se pudieron cargar los datos. Revisa la señal e inténtalo otra vez.');
        setStep('error');
      }
    };
    load();
  }, []);

  // Recalcula totales: ScoreEntry deja el neto en 0 si no se tocó ningún hoyo
  const normalizeResult = (player: Player, result: RoundResult): RoundResult =>
    calculateRoundResult(
      player,
      course!,
      result.holeResults.map((h) => h.strokes),
      result.holeResults.map((h) => h.putts)
    );

  const saveRound = async (nextPlayers: Player[], nextResults: RoundResult[]): Promise<boolean> => {
    setSaving(true);
    try {
      let id = sessionId;
      if (!id) {
        id = await gameSessionsService.create({ courseId: course!.id, date, players: nextPlayers });
        nextPlayers.forEach((p) => savedIds.current.add(p.id));
        setSessionId(id);
      } else {
        const missing = nextPlayers.filter((p) => !savedIds.current.has(p.id));
        if (missing.length > 0) {
          await gameSessionsService.addPlayers(id, missing);
          missing.forEach((p) => savedIds.current.add(p.id));
        }
      }
      await gameSessionsService.saveResults(id, nextResults, course!);
      setPlayers(nextPlayers);
      setResults(nextResults);
      return true;
    } catch (error) {
      console.error('Error saving quick round:', error);
      toast({
        title: 'No se pudo guardar',
        description: 'Revisa la señal y toca Guardar otra vez.',
        variant: 'destructive',
      });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const resume = (session: GameSession) => {
    const mine = session.players.find((p) => p.id === me!.id)!;
    const others = session.players.filter((p) => p.id !== me!.id);
    setSessionId(session.id);
    setDate(session.date);
    // Un guardado que falló a medias deja jugadores sin hoyos: esos no cuentan como liquidados
    const settled = others.filter((p) => isComplete(session, p.id));
    setPlayers([mine, ...settled]);
    setResults(session.results.filter((r) => r.holeResults.length === 18));
    setRival(settled[settled.length - 1] ?? null);
    session.players.forEach((p) => savedIds.current.add(p.id));
    setStep(isComplete(session, mine.id) ? 'pickRival' : 'myScore');
  };

  // Jugador de la pantalla de score actual. Arrays memorizados: ScoreEntry se reinicia si cambian.
  const scorePlayer =
    step === 'myScore' ? players[0] ?? null
    : step === 'rivalScore' ? rival
    : step === 'correct' ? players.find((p) => p.id === correctingId) ?? null
    : null;
  const scorePlayers = useMemo(() => (scorePlayer ? [scorePlayer] : []), [scorePlayer]);
  const scoreExisting = useMemo(() => {
    const existing = scorePlayer && results.find((r) => r.playerId === scorePlayer.id);
    return existing ? [existing] : NO_RESULTS;
  }, [scorePlayer, results]);

  const handleScoreComplete = async ([raw]: RoundResult[]) => {
    if (!scorePlayer || !raw) return;
    const result = normalizeResult(scorePlayer, raw);

    if (step === 'myScore') {
      setResults([result, ...results.filter((r) => r.playerId !== result.playerId)]);
      setStep('pickRival');
    } else if (step === 'rivalScore') {
      if (await saveRound([...players, scorePlayer], [...results, result])) setStep('compare');
    } else if (step === 'correct') {
      const next = results.map((r) => (r.playerId === scorePlayer.id ? result : r));
      if (await saveRound(players, next)) {
        // Si corregí a un rival anterior, la comparación se abre con él para volver a liquidar
        if (scorePlayer.id !== players[0].id) setRival(scorePlayer);
        setStep('compare');
      }
    }
  };

  // Desactivado mientras guarda: si el guardado falla, la tarjeta sigue en pantalla para reintentar
  const backButton = (onClick: () => void) => (
    <Button variant="ghost" onClick={onClick} disabled={saving} className="mb-2 -ml-2 text-golf-green">
      <ArrowLeft className="w-4 h-4 mr-1" />
      Atrás
    </Button>
  );

  if (step === 'loading') {
    return <div className="text-center py-10 text-muted-foreground">Cargando La Sabana…</div>;
  }

  if (step === 'error') {
    return (
      <Card>
        <CardContent className="p-6 space-y-4 text-center">
          <AlertTriangle className="w-10 h-10 mx-auto text-orange-500" />
          <p>{errorMessage}</p>
          <Button onClick={onFinish} className="w-full h-12 bg-golf-green hover:bg-golf-green/90">
            Volver
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (step === 'resume' && resumable) {
    const rivals = resumable.players.filter((p) => p.id !== me!.id && isComplete(resumable, p.id));
    return (
      <Card className="shadow-[var(--shadow-card)]">
        <CardHeader className="bg-gradient-to-r from-golf-green to-golf-fairway text-white rounded-t-lg p-3 sm:p-6">
          <CardTitle className="text-lg sm:text-2xl">Ya hay una partida hoy en La Sabana</CardTitle>
        </CardHeader>
        <CardContent className="p-3 sm:p-6 space-y-4">
          <p className="text-center">
            {rivals.length > 0 ? (
              <>Ya liquidaste con: <span className="font-semibold">{rivals.map(fullName).join(', ')}</span></>
            ) : (
              'Todavía no has liquidado con nadie.'
            )}
          </p>
          <Button onClick={() => resume(resumable)} className="w-full h-12 bg-golf-green hover:bg-golf-green/90 text-base">
            Seguir con esta
          </Button>
          <Button variant="outline" onClick={() => setStep('me')} className="w-full h-12 text-base">
            Empezar otra
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (step === 'me') {
    return (
      <QuickPlayerPicker
        title="Tú"
        players={[me!]}
        initialPlayerId={me!.id}
        confirmLabel="Ingresar mi score"
        onBack={onFinish}
        onConfirm={(p) => {
          setPlayers([p]);
          setResults([]);
          setStep('myScore');
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-semibold truncate">{course!.name}</div>
            <div className="text-sm text-muted-foreground">Fecha de la partida</div>
          </div>
          <Input
            type="date"
            value={toLocalDateString(date)}
            onChange={(e) => e.target.value && setDate(new Date(e.target.value + 'T12:00:00'))}
            className="w-auto h-12"
          />
        </div>
      </QuickPlayerPicker>
    );
  }

  if ((step === 'myScore' || step === 'rivalScore' || step === 'correct') && scorePlayer) {
    const back = step === 'myScore' ? 'me' : step === 'rivalScore' ? 'pickRival' : 'compare';
    return (
      <div>
        {backButton(() => setStep(back))}
        <ScoreEntry
          key={`${step}-${scorePlayer.id}`}
          players={scorePlayers}
          course={course!}
          existingResults={scoreExisting}
          onResultsComplete={handleScoreComplete}
          showPutts={false}
          saving={saving}
        />
      </div>
    );
  }

  if (step === 'pickRival') {
    return (
      <QuickPlayerPicker
        key={players.length}
        title="Rival"
        players={sortRivalsByRecent(allPlayers, sessions, me!.id, players.map((p) => p.id))}
        confirmLabel="Ingresar su score"
        onBack={() => setStep(players.length > 1 && rival ? 'compare' : 'myScore')}
        onConfirm={(p) => {
          setRival(p);
          setStep('rivalScore');
        }}
      />
    );
  }

  if (step === 'compare' && rival) {
    // El teléfono vive en el jugador guardado; los de la partida pueden venir sin él
    const rivalWithPhone = { ...rival, phone: allPlayers.find((p) => p.id === rival.id)?.phone ?? null };
    const buildMessage = (options: SummaryOption[]) =>
      buildWhatsAppSummary({
        courseName: course!.name,
        date,
        comparison: createComparison(
          players[0],
          rival,
          results.find((r) => r.playerId === players[0].id)!,
          results.find((r) => r.playerId === rival.id)!
        ),
        handicaps: [players[0].handicap, rival.handicap],
        options,
      });
    const savePhone = async (phone: string) => {
      try {
        await playersService.update(rival.id, { phone });
        setAllPlayers((prev) => prev.map((p) => (p.id === rival.id ? { ...p, phone } : p)));
      } catch (error) {
        console.error('Error saving phone:', error);
        toast({
          title: 'No se pudo guardar el número',
          description: 'WhatsApp se abrió igual. La próxima vez tendrás que escribirlo de nuevo.',
          variant: 'destructive',
        });
      }
    };
    return (
      <div className="space-y-4">
        {/* Volver a ver la liquidación con cualquier rival de la partida */}
        {players.length > 2 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {players.slice(1).map((p) => (
              <Button
                key={p.id}
                variant={p.id === rival.id ? 'default' : 'outline'}
                onClick={() => setRival(p)}
                className={cn('h-10 shrink-0', p.id === rival.id && 'bg-golf-green hover:bg-golf-green/90')}
              >
                {p.firstName}
              </Button>
            ))}
          </div>
        )}
        <PlayerComparison
          key={rival.id}
          players={players}
          results={results}
          onNewComparison={() => {}}
          initialPlayerIds={[players[0].id, rival.id]}
        />
        <WhatsAppShareDialog
          key={rival.id}
          open={shareOpen}
          onOpenChange={setShareOpen}
          rival={rivalWithPhone}
          buildMessage={buildMessage}
          onPhoneChange={savePhone}
        />
        <div className="grid gap-2">
          <Button variant="outline" onClick={() => setShareOpen(true)} className="h-12 text-base">
            <MessageCircle className="w-4 h-4 mr-2" />
            Enviar por WhatsApp
          </Button>
          <Button variant="outline" onClick={() => setStep('pickCorrection')} className="h-12 text-base">
            <Pencil className="w-4 h-4 mr-2" />
            Corregir scores
          </Button>
          <Button onClick={() => setStep('pickRival')} className="h-12 text-base bg-golf-green hover:bg-golf-green/90">
            <UserPlus className="w-4 h-4 mr-2" />
            Siguiente rival
          </Button>
          <Button variant="outline" onClick={onFinish} className="h-12 text-base">
            <Flag className="w-4 h-4 mr-2" />
            Terminar
          </Button>
        </div>
      </div>
    );
  }

  if (step === 'pickCorrection' && rival) {
    const others = players.slice(1).filter((p) => p.id !== rival.id);
    const pick = (id: string) => {
      setCorrectingId(id);
      setStep('correct');
    };
    return (
      <Card className="shadow-[var(--shadow-card)]">
        <CardHeader className="bg-gradient-to-r from-golf-green to-golf-fairway text-white rounded-t-lg p-3 sm:p-6">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={() => setStep('compare')} className="text-white hover:bg-white/20 -ml-2">
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <CardTitle className="text-lg sm:text-2xl">¿Qué tarjeta corriges?</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="p-3 sm:p-6 space-y-3">
          {/* El rival actual primero, luego los anteriores del más reciente al más antiguo */}
          {[rival, ...[...others].reverse()].map((p) => (
            <Button key={p.id} variant="outline" onClick={() => pick(p.id)} className="w-full h-12 text-base">
              {fullName(p)}
            </Button>
          ))}
          <Button variant="outline" onClick={() => pick(players[0].id)} className="w-full h-12 text-base">
            La mía ({fullName(players[0])})
          </Button>
          {others.length > 0 && (
            <p className="text-sm text-orange-700 bg-orange-50 border border-orange-200 rounded-lg p-3">
              Si cambias tu tarjeta, también cambian las liquidaciones con: {others.map(fullName).join(', ')}.
            </p>
          )}
        </CardContent>
      </Card>
    );
  }

  return null;
}
