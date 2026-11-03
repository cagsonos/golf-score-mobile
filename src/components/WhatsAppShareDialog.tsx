import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
  rival: Player;
  buildMessage: (options: SummaryOption[]) => string;
  // Se llama con el número normalizado cuando cambió respecto al guardado
  onPhoneChange: (phone: string) => void;
}

export default function WhatsAppShareDialog({ open, onOpenChange, rival, buildMessage, onPhoneChange }: WhatsAppShareDialogProps) {
  const [selected, setSelected] = useState<SummaryOption[]>(DEFAULT_SUMMARY_OPTIONS);
  const [phoneInput, setPhoneInput] = useState(rival.phone ? `+${rival.phone}` : '');
  const phone = normalizePhone(phoneInput);

  const toggle = (key: SummaryOption, checked: boolean) =>
    setSelected((prev) => (checked ? [...prev, key] : prev.filter((k) => k !== key)));

  const send = () => {
    // Abrir WhatsApp dentro del clic: si se abre después de un await, el navegador lo bloquea
    window.open(whatsAppUrl(phone, buildMessage(selected)), '_blank', 'noopener');
    if (phone !== (rival.phone ?? '')) onPhoneChange(phone);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>¿Qué resultados le envías a {rival.firstName}?</DialogTitle>
          <DialogDescription>WhatsApp se abre con el mensaje escrito. Tú decides si lo envías.</DialogDescription>
        </DialogHeader>

        <div className="divide-y">
          {SUMMARY_OPTIONS.map((o) => (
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

        <div className="space-y-1.5">
          <Label htmlFor="rival-phone">WhatsApp de {rival.firstName}</Label>
          <Input
            id="rival-phone"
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
          disabled={!phone || selected.length === 0}
          className="h-12 text-base bg-golf-green hover:bg-golf-green/90"
        >
          <MessageCircle className="w-4 h-4 mr-2" />
          Abrir WhatsApp
        </Button>
      </DialogContent>
    </Dialog>
  );
}
