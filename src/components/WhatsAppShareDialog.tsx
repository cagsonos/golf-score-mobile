import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { MessageCircle } from 'lucide-react';
import { Player } from '@/types/golf';
import {
  DEFAULT_SUMMARY_OPTIONS,
  SUMMARY_OPTIONS,
  SummaryOption,
  normalizePhone,
  whatsAppUrl,
} from '@/utils/whatsappSummary';

interface WhatsAppShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Los dos jugadores de la comparación; el mensaje se le envía a uno de ellos
  players: [Player, Player];
  defaultRecipientId: string;
  // Sin partida guardada no hay link que compartir
  canLink: boolean;
  buildMessage: (options: SummaryOption[]) => string;
  // Se llama con el número normalizado cuando cambió respecto al guardado
  onPhoneChange: (playerId: string, phone: string) => void;
}

const savedPhoneInput = (p: Player) => (p.phone ? `+${p.phone}` : '');

export default function WhatsAppShareDialog({
  open,
  onOpenChange,
  players,
  defaultRecipientId,
  canLink,
  buildMessage,
  onPhoneChange,
}: WhatsAppShareDialogProps) {
  const [selected, setSelected] = useState<SummaryOption[]>(DEFAULT_SUMMARY_OPTIONS);
  const [recipientId, setRecipientId] = useState(defaultRecipientId);
  const recipient = players.find((p) => p.id === recipientId) ?? players[1];
  const [phoneInput, setPhoneInput] = useState(() => savedPhoneInput(recipient));
  const phone = normalizePhone(phoneInput);
  const options = SUMMARY_OPTIONS.filter((o) => o.key !== 'link' || canLink);
  const chosen = selected.filter((k) => options.some((o) => o.key === k));

  const toggle = (key: SummaryOption, checked: boolean) =>
    setSelected((prev) => (checked ? [...prev, key] : prev.filter((k) => k !== key)));

  const pickRecipient = (id: string) => {
    setRecipientId(id);
    setPhoneInput(savedPhoneInput(players.find((p) => p.id === id)!));
  };

  const send = () => {
    // Abrir WhatsApp dentro del clic: si se abre después de un await, el navegador lo bloquea
    window.open(whatsAppUrl(phone, buildMessage(chosen)), '_blank', 'noopener');
    if (phone !== (recipient.phone ?? '')) onPhoneChange(recipient.id, phone);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Enviar por WhatsApp</DialogTitle>
          <DialogDescription>WhatsApp se abre con el mensaje escrito. Tú decides si lo envías.</DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Label>¿A quién se lo envías?</Label>
          <RadioGroup value={recipientId} onValueChange={pickRecipient} className="grid grid-cols-2 gap-2">
            {players.map((p) => (
              <Label
                key={p.id}
                className="flex items-center gap-2 rounded-lg border p-3 text-base font-normal cursor-pointer has-[[data-state=checked]]:border-golf-green"
              >
                <RadioGroupItem value={p.id} />
                {p.firstName}
              </Label>
            ))}
          </RadioGroup>
        </div>

        <div>
          <Label>¿Qué resultados le envías?</Label>
          <div className="divide-y">
            {options.map((o) => (
              <Label key={o.key} className="flex items-center gap-3 py-2.5 text-base font-normal cursor-pointer">
                <Checkbox
                  checked={selected.includes(o.key)}
                  onCheckedChange={(c) => toggle(o.key, c === true)}
                  className="h-5 w-5"
                />
                {o.label}
              </Label>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="recipient-phone">WhatsApp de {recipient.firstName}</Label>
          <Input
            id="recipient-phone"
            type="tel"
            inputMode="tel"
            placeholder="300 123 4567"
            value={phoneInput}
            onChange={(e) => setPhoneInput(e.target.value)}
            className="h-12 text-base"
          />
          <p className="text-xs text-muted-foreground">Sin indicativo se usa +57. Se guarda para la próxima vez.</p>
        </div>

        <Button
          onClick={send}
          disabled={!phone || chosen.length === 0}
          className="h-12 text-base bg-golf-green hover:bg-golf-green/90"
        >
          <MessageCircle className="w-4 h-4 mr-2" />
          Abrir WhatsApp
        </Button>
      </DialogContent>
    </Dialog>
  );
}
