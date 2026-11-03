import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Player, RoundResult, ComparisonResult } from '@/types/golf';
import { createComparison } from '@/utils/golfCalculations';
import SkinsBoard from '@/components/SkinsBoard';
import MedalBoard from '@/components/MedalBoard';
import MatchBoard from '@/components/MatchBoard';
import WhatsAppShareDialog from '@/components/WhatsAppShareDialog';
import { playersService } from '@/services/golfService';
import { buildWhatsAppSummary, comparisonLink, SummaryOption } from '@/utils/whatsappSummary';
import { findMe } from '@/utils/quickRound';
import { useToast } from '@/hooks/use-toast';
import { Trophy, Target, Medal, Coins, MessageCircle } from 'lucide-react';

interface PlayerComparisonProps {
  players: Player[];
  results: RoundResult[];
  onNewComparison: () => void;
  // Inicio rápido: la pareja llega ya elegida y no se puede cambiar
  initialPlayerIds?: [string, string];
  // Con campo y fecha de la partida se puede enviar el resumen por WhatsApp
  courseName?: string;
  date?: Date;
  // Partida guardada: permite incluir el link de solo lectura en el mensaje
  sessionId?: string;
}

export default function PlayerComparison({ players, results, onNewComparison, initialPlayerIds, courseName, date, sessionId }: PlayerComparisonProps) {
  const { toast } = useToast();
  const [shareOpen, setShareOpen] = useState(false);
  // Números guardados en esta pantalla: los jugadores llegan por props y no se recargan
  const [savedPhones, setSavedPhones] = useState<Record<string, string>>({});
  const [player1Id, setPlayer1Id] = useState<string>(initialPlayerIds?.[0] ?? '');
  const [player2Id, setPlayer2Id] = useState<string>(initialPlayerIds?.[1] ?? '');
  const [comparison, setComparison] = useState<ComparisonResult | null>(() => {
    if (!initialPlayerIds) return null;
    const [id1, id2] = initialPlayerIds;
    return createComparison(
      players.find(p => p.id === id1)!,
      players.find(p => p.id === id2)!,
      results.find(r => r.playerId === id1)!,
      results.find(r => r.playerId === id2)!
    );
  });

  const handleCompare = () => {
    if (!player1Id || !player2Id) return;

    const player1 = players.find(p => p.id === player1Id)!;
    const player2 = players.find(p => p.id === player2Id)!;
    const result1 = results.find(r => r.playerId === player1Id)!;
    const result2 = results.find(r => r.playerId === player2Id)!;

    const comparisonResult = createComparison(player1, player2, result1, result2);
    setComparison(comparisonResult);
  };

  const handleNewComparison = () => {
    // Reset the comparison state to show selection interface again
    setComparison(null);
    setPlayer1Id('');
    setPlayer2Id('');
  };

  if (!comparison) {
    return (
      <Card className="w-full max-w-4xl mx-auto shadow-[var(--shadow-card)]">
        <CardHeader className="bg-gradient-to-r from-golf-green to-golf-fairway text-white rounded-t-lg">
          <CardTitle className="text-lg sm:text-2xl flex items-center gap-2">
            <Trophy className="w-5 h-5 sm:w-6 sm:h-6" />
            Comparación de Jugadores
          </CardTitle>
          <CardDescription className="text-white/90 text-xs sm:text-sm">
            Selecciona dos jugadores para comparar
          </CardDescription>
        </CardHeader>
        <CardContent className="p-3 sm:p-6 space-y-4 sm:space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Jugador 1</label>
              <Select value={player1Id} onValueChange={setPlayer1Id}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar jugador" />
                </SelectTrigger>
                <SelectContent>
                  {players.map(player => (
                    <SelectItem key={player.id} value={player.id} disabled={player.id === player2Id}>
                      {player.firstName} {player.lastName} (HCP: {player.handicap})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Jugador 2</label>
              <Select value={player2Id} onValueChange={setPlayer2Id}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar jugador" />
                </SelectTrigger>
                <SelectContent>
                  {players.map(player => (
                    <SelectItem key={player.id} value={player.id} disabled={player.id === player1Id}>
                      {player.firstName} {player.lastName} (HCP: {player.handicap})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          
          <Button
            onClick={handleCompare}
            disabled={!player1Id || !player2Id}
            className="w-full bg-golf-green hover:bg-golf-green/90"
            size="lg"
          >
            Comparar Jugadores
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Get gross scores from results for display
  const result1 = results.find(r => r.playerId === player1Id)!;
  const result2 = results.find(r => r.playerId === player2Id)!;

  const withPhone = (p: Player): Player => ({ ...p, phone: savedPhones[p.id] ?? p.phone ?? null });
  const sharePlayers: [Player, Player] = [withPhone(comparison.player1), withPhone(comparison.player2)];
  // Si uno de los dos soy yo, se lo envío al otro; si son dos amigos, al segundo
  const me = findMe(sharePlayers);
  const defaultRecipientId = me && me.id === sharePlayers[1].id ? sharePlayers[0].id : sharePlayers[1].id;

  const link =
    sessionId && !sessionId.startsWith('temp-')
      ? comparisonLink(
          window.location.origin,
          sessionId,
          comparison.player1.id,
          comparison.player2.id,
          players.map(p => p.id)
        )
      : undefined;

  const buildMessage = (options: SummaryOption[]) =>
    buildWhatsAppSummary({
      courseName: courseName!,
      date: date!,
      comparison,
      handicaps: [comparison.player1.handicap, comparison.player2.handicap],
      options,
      link,
    });

  const savePhone = async (playerId: string, phone: string) => {
    try {
      await playersService.update(playerId, { phone });
      setSavedPhones(prev => ({ ...prev, [playerId]: phone }));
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
    <div className="w-full max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <Card className="shadow-[var(--shadow-card)]">
        <CardHeader className="bg-gradient-to-r from-golf-green to-golf-fairway text-white rounded-t-lg">
          <div className="flex justify-between items-center">
            <div>
              <CardTitle className="text-lg sm:text-2xl flex items-center gap-2">
                <Trophy className="w-5 h-5 sm:w-6 sm:h-6" />
                Comparación
              </CardTitle>
              <CardDescription className="text-white/90 text-xs sm:text-sm">
                {comparison.player1.firstName} vs {comparison.player2.firstName}
              </CardDescription>
            </div>
            {!initialPlayerIds && (
              <Button variant="outline" size="sm" onClick={handleNewComparison} className="bg-white text-golf-green hover:bg-white/90">
                Nueva
              </Button>
            )}
          </div>
        </CardHeader>
      </Card>

      <Tabs defaultValue="medal" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="medal" className="flex items-center gap-1 sm:gap-2 text-xs sm:text-sm">
            <Medal className="w-4 h-4" />
            Medal Play
          </TabsTrigger>
          <TabsTrigger value="match" className="flex items-center gap-1 sm:gap-2 text-xs sm:text-sm">
            <Target className="w-4 h-4" />
            Match Play
          </TabsTrigger>
          <TabsTrigger value="skins" className="flex items-center gap-1 sm:gap-2 text-xs sm:text-sm">
            <Coins className="w-4 h-4" />
            Skins
          </TabsTrigger>
        </TabsList>

        <TabsContent value="medal" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Resultados Medal Play (neto)</CardTitle>
              <CardDescription>
                Suma de golpes netos de la ronda. El número grande es el neto; debajo va el gross.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <MedalBoard comparison={comparison} result1={result1} result2={result2} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="match" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Resultados Match Play (neto)</CardTitle>
              <CardDescription>
                Se juega hoyo por hoyo: gana el hoyo quien tenga menos golpes netos.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <MatchBoard comparison={comparison} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="skins" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Resultados Skins (neto)</CardTitle>
              <CardDescription>
                Gana el hoyo quien tenga menos golpes netos. Si empatan, el skin se acumula al siguiente hoyo.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <SkinsBoard comparison={comparison} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {courseName && date && (
        <>
          <Button variant="outline" onClick={() => setShareOpen(true)} className="w-full h-12 text-base">
            <MessageCircle className="w-4 h-4 mr-2" />
            Enviar por WhatsApp
          </Button>
          <WhatsAppShareDialog
            key={`${comparison.player1.id}-${comparison.player2.id}`}
            open={shareOpen}
            onOpenChange={setShareOpen}
            players={sharePlayers}
            defaultRecipientId={defaultRecipientId}
            canLink={!!link}
            buildMessage={buildMessage}
            onPhoneChange={savePhone}
          />
        </>
      )}
    </div>
  );
}
