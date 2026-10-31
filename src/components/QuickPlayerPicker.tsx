import { Fragment, ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft, Minus, Plus } from 'lucide-react';
import { Player } from '@/types/golf';
import { cn } from '@/lib/utils';

const TEES: { color: Player['teeColor']; label: string; dot: string }[] = [
  { color: 'blue', label: 'Azul', dot: 'bg-blue-500' },
  { color: 'white', label: 'Blanco', dot: 'bg-white border border-gray-400' },
  { color: 'red', label: 'Rojo', dot: 'bg-red-500' },
];

const teeOf = (color: Player['teeColor']) => TEES.find((t) => t.color === color) ?? TEES[1];

interface QuickPlayerPickerProps {
  title: string;
  players: Player[]; // ya filtrados y ordenados
  initialPlayerId?: string;
  confirmLabel: string;
  // Recibe una copia con handicap y tee ajustados: el jugador guardado no se toca
  onConfirm: (player: Player) => void;
  onBack?: () => void;
  children?: ReactNode;
}

export default function QuickPlayerPicker({
  title,
  players,
  initialPlayerId,
  confirmLabel,
  onConfirm,
  onBack,
  children,
}: QuickPlayerPickerProps) {
  const initial = players.find((p) => p.id === initialPlayerId) ?? null;
  const [selected, setSelected] = useState<Player | null>(initial);
  const [handicap, setHandicap] = useState(initial?.handicap ?? 0);
  const [teeColor, setTeeColor] = useState<Player['teeColor']>(initial?.teeColor ?? 'white');

  const select = (player: Player) => {
    setSelected(player);
    setHandicap(player.handicap);
    setTeeColor(player.teeColor);
  };

  return (
    <Card className="w-full mx-auto shadow-[var(--shadow-card)]">
      <CardHeader className="bg-gradient-to-r from-golf-green to-golf-fairway text-white rounded-t-lg p-3 sm:p-6">
        <div className="flex items-center gap-2">
          {onBack && (
            <Button variant="ghost" size="icon" onClick={onBack} className="text-white hover:bg-white/20 -ml-2">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          )}
          <CardTitle className="text-lg sm:text-2xl">{title}</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="p-3 sm:p-6 space-y-4">
        {children}

        {players.length === 0 ? (
          <p className="text-center text-muted-foreground py-6">
            No hay más jugadores guardados. Créalos en Configuración.
          </p>
        ) : (
          <div className="space-y-2">
            {players.map((p) => {
              const tee = teeOf(p.teeColor);
              const isSelected = selected?.id === p.id;
              return (
                <Fragment key={p.id}>
                  <button
                    onClick={() => select(p)}
                    className={cn(
                      'w-full h-12 px-4 rounded-lg border flex items-center justify-between text-left transition-colors',
                      isSelected ? 'bg-golf-green text-white border-golf-green' : 'bg-card hover:bg-golf-green/10'
                    )}
                  >
                    <span className="font-medium truncate">
                      {p.firstName} {p.lastName}
                    </span>
                    <span className="flex items-center gap-2 text-sm shrink-0">
                      <span className={cn('h-2.5 w-2.5 rounded-full', tee.dot)} />
                      HCP {p.handicap}
                    </span>
                  </button>
                  {isSelected && (
                    <div className="p-3 rounded-lg border-2 border-golf-green bg-golf-green/5 space-y-4">
                      <div className="text-sm text-muted-foreground text-center">
                        Solo para esta partida: {selected.firstName} {selected.lastName}
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="font-semibold">Handicap</span>
                        <div className="flex items-center gap-3">
                          <Button variant="outline" size="icon" className="w-12 h-12 rounded-full" onClick={() => setHandicap(handicap - 1)}>
                            <Minus className="w-5 h-5" />
                          </Button>
                          <span className="text-3xl font-bold w-12 text-center tabular-nums">{handicap}</span>
                          <Button variant="outline" size="icon" className="w-12 h-12 rounded-full" onClick={() => setHandicap(handicap + 1)}>
                            <Plus className="w-5 h-5" />
                          </Button>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        {TEES.map((t) => (
                          <button
                            key={t.color}
                            onClick={() => setTeeColor(t.color)}
                            className={cn(
                              'h-12 rounded-lg border flex items-center justify-center gap-2 font-medium',
                              teeColor === t.color ? 'border-golf-green border-2 bg-golf-green/10' : 'bg-card'
                            )}
                          >
                            <span className={cn('h-3 w-3 rounded-full', t.dot)} />
                            {t.label}
                          </button>
                        ))}
                      </div>

                      <Button
                        onClick={() => onConfirm({ ...p, handicap, teeColor })}
                        className="w-full h-12 bg-golf-green hover:bg-golf-green/90 text-base"
                      >
                        {confirmLabel}
                      </Button>
                    </div>
                  )}
                </Fragment>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
