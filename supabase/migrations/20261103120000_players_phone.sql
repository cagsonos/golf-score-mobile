-- WhatsApp del jugador, con indicativo y solo dígitos (ej. 573001234567).
-- Se usa para mandar el resumen de la liquidación desde el inicio rápido.
ALTER TABLE public.players ADD COLUMN IF NOT EXISTS phone TEXT;
