# Inicio rápido La Sabana — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un botón "Inicio rápido" que carga La Sabana, pide el score de Carlos y luego un rival a la vez, muestra la comparación y guarda la partida creciendo rival por rival.

**Architecture:** Un paso nuevo `'quick'` en la máquina de estados de `Index.tsx` renderiza `QuickRound`, que tiene su propia mini máquina de estados interna. Reutiliza `ScoreEntry` (con prop nueva para ocultar putts) y `PlayerComparison` (con prop nueva para arrancar con la pareja ya elegida). La lógica pura (buscar campo, buscar a Carlos, ordenar rivales, detectar partida a retomar) vive en `src/utils/quickRound.ts`.

**Tech Stack:** Vite 5, React 18, TypeScript, shadcn/ui, Tailwind, Supabase (`golfService.ts`).

**Spec:** [docs/superpowers/specs/2026-10-30-inicio-rapido.md](../specs/2026-10-30-inicio-rapido.md)

## Global Constraints

- **Sin test runner.** El repo no tiene tests (CLAUDE.md). Choque con la skill de TDD: manda el proyecto, no se agrega vitest. Cada tarea se verifica con `npm run build` (incluye typecheck) y `npm run lint`, y la tarea final con el navegador a 390 px de ancho.
- UI y toasts en español. Decir "gross", nunca "bruto"; "neto" sí.
- Imports con `@/`. Toasts desde `@/hooks/use-toast`.
- Servicios: solo `src/services/golfService.ts`. No tocar los servicios viejos ni `src/integrations/supabase/types.ts`.
- No cambiar el esquema ni correr migraciones.
- Fechas: guardar con año/mes/día locales; leer `session.date` como `new Date(d + 'T12:00:00')` (ya lo hace `getAll`).
- Móvil: nada de `backdrop-blur` sin `md:`. Botones táctiles de al menos `h-12`.
- Nombre exacto del campo: `Club Campestre de la Sabana`. Usuario: `Carlos` / `Gutiérrez`.
- Commits terminan con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Loop infinito en `ScoreEntry`.** Su `useEffect` depende de `players` y `existingResults`; si `QuickRound` pasa arrays nuevos en cada render, reinicia los scores sin fin. Pasar siempre arrays memorizados (`useMemo`). Verificado en Task 5, paso de navegador.
2. **Sin señal en el club.** Si falla el guardado, los scores no se pierden: se queda en la pantalla del score con un toast, y tocar Guardar de nuevo reintenta. Task 4.
3. **Doble toque en Guardar** crearía dos partidas. `ScoreEntry` recibe `saving` y deshabilita el botón. Task 2 + Task 4.
4. **No existe el campo o no existe Carlos** (renombrado, base nueva). Mostrar un mensaje claro con "Volver", nunca pantalla en blanco. Task 4.
5. **Handicap plus** (ej. `-5`). El campo de handicap acepta negativos y el neto usa la regla plus existente. Task 3.

Aceptado por la spec, no se arregla: al retomar una partida, el tee de cada jugador viene del jugador guardado (no se guardó el tee ajustado); si se corrige su tarjeta, el neto se recalcula con ese tee.

---

### Task 1: Lógica pura y servicio `addPlayers`

**Files:**
- Create: `src/utils/quickRound.ts`
- Modify: `src/services/golfService.ts` (`gameSessionsService.create`, líneas ~248-283)

**Interfaces:**
- Consumes: `normalize(s: string): string` de `@/utils/importMatching`; tipos de `@/types/golf`.
- Produces:
  - `QUICK_COURSE_NAME = 'Club Campestre de la Sabana'`
  - `QUICK_ME = { firstName: 'Carlos', lastName: 'Gutiérrez' }`
  - `findQuickCourse(courses: GolfCourse[]): GolfCourse | null` — `normalize(name) === normalize(QUICK_COURSE_NAME)`.
  - `findMe(players: Player[]): Player | null` — compara `normalize` de nombre y apellido.
  - `toLocalDateString(date: Date): string` — `'YYYY-MM-DD'` con componentes locales.
  - `findResumableSession(sessions: GameSession[], courseId: string, date: Date, meId: string): GameSession | null` — mismo campo, misma `toLocalDateString`, y `meId` entre sus jugadores. Si hay varias, la primera (vienen ordenadas por fecha desc).
  - `sortRivalsByRecent(players: Player[], sessions: GameSession[], meId: string, excludeIds: string[]): Player[]` — quita `meId` y `excludeIds`; ordena por la fecha más reciente en que jugó en una partida con `meId` (desc); los que nunca jugaron con él van al final; empates por `firstName + ' ' + lastName` con `localeCompare(…, 'es')`.
  - `gameSessionsService.addPlayers(sessionId: string, players: Player[]): Promise<void>` — inserta filas en `session_players` (`session_id`, `player_id`, `handicap`). `create` pasa a usarla en vez de su insert propio.

- [ ] **Step 1: Escribir `src/utils/quickRound.ts`** con las cinco funciones y dos constantes de arriba. Comentarios en español, breves.
- [ ] **Step 2: Agregar `addPlayers` y hacer que `create` la llame.** Lanza el error de Supabase si lo hay (mismo patrón que `create`).
- [ ] **Step 3: Verificar**

Run: `npm run build && npm run lint`
Expected: build sin errores de tipos; lint sin errores nuevos en estos dos archivos.

- [ ] **Step 4: Commit**

```bash
git add src/utils/quickRound.ts src/services/golfService.ts
git commit -m "feat: lógica pura del inicio rápido y addPlayers"
```

---

### Task 2: `ScoreEntry` sin putts y `PlayerComparison` con pareja fija

**Files:**
- Modify: `src/components/ScoreEntry.tsx`
- Modify: `src/components/PlayerComparison.tsx`

**Interfaces:**
- Produces:
  - `ScoreEntryProps` gana `showPutts?: boolean` (default `true`) y `saving?: boolean` (default `false`).
  - `PlayerComparisonProps` gana `initialPlayerIds?: [string, string]`.

- [ ] **Step 1: `showPutts={false}` en `ScoreEntry`.** Los putts arrancan en `0` (inicio, `resetCurrentPlayer`, `fillRemainingPlayersWithPar`). Se ocultan: la columna Putts en móvil (el bloque de golpes queda centrado, ancho completo), el input Putts en escritorio y la celda Putts del resumen (la grilla pasa a 2 columnas). Con `true` todo queda igual que hoy.
- [ ] **Step 2: `saving` en `ScoreEntry`.** Deshabilita el botón Guardar mientras es `true`.
- [ ] **Step 3: `initialPlayerIds` en `PlayerComparison`.** Si viene, `player1Id`/`player2Id` arrancan con esos ids y `comparison` arranca ya calculada con `createComparison` (inicializador de `useState`). El botón "Nueva" no se muestra en ese modo. Sin la prop, todo igual que hoy.
- [ ] **Step 4: Verificar**

Run: `npm run build && npm run lint`
Expected: sin errores. Flujo normal (`npm run dev`, campo → jugadores → resultados) sigue mostrando putts y la comparación con selectores.

- [ ] **Step 5: Commit**

```bash
git add src/components/ScoreEntry.tsx src/components/PlayerComparison.tsx
git commit -m "feat: ScoreEntry sin putts y comparación con pareja fija"
```

---

### Task 3: `QuickPlayerPicker`

**Files:**
- Create: `src/components/QuickPlayerPicker.tsx`

**Interfaces:**
- Consumes: `Player`, componentes de `@/components/ui/`.
- Produces:

```ts
interface QuickPlayerPickerProps {
  title: string;
  players: Player[];          // ya filtrados y ordenados
  initialPlayerId?: string;   // preseleccionado (Carlos)
  confirmLabel: string;       // "Ingresar mi score" / "Ingresar su score"
  onConfirm: (player: Player) => void; // copia con handicap y teeColor ajustados
  onBack?: () => void;
  children?: React.ReactNode; // slot arriba de la lista (fecha en el paso de Carlos)
}
export default function QuickPlayerPicker(props: QuickPlayerPickerProps): JSX.Element
```

- [ ] **Step 1: Escribir el componente.** Lista de botones grandes (`h-12`, ancho completo), uno por jugador: nombre, "HCP n" y punto de color del tee. Tocar marca uno (solo uno a la vez). Con uno marcado aparece debajo: input numérico de handicap (acepta negativos, `inputMode="numeric"`, `parseInt`) y selector de tee Azul/Blanco/Rojo, prellenados con lo guardado. Botón `confirmLabel` deshabilitado si el handicap no es número. `onConfirm` recibe `{ ...player, handicap, teeColor }`; el jugador guardado no se toca. Lista vacía → texto "No hay más jugadores guardados. Créalos en Configuración."
- [ ] **Step 2: Verificar**

Run: `npm run build && npm run lint`
Expected: sin errores.

- [ ] **Step 3: Commit**

```bash
git add src/components/QuickPlayerPicker.tsx
git commit -m "feat: selector de jugador del inicio rápido"
```

---

### Task 4: `QuickRound` (flujo completo)

**Files:**
- Create: `src/components/QuickRound.tsx`

**Interfaces:**
- Consumes: todo lo de Task 1-3; `playersService.getAll`, `gameSessionsService.getAll | create | addPlayers | saveResults`; `ScoreEntry`, `PlayerComparison`.
- Produces: `export default function QuickRound({ courses, onFinish }: { courses: GolfCourse[]; onFinish: () => void })`.

Estado interno: `step: 'loading' | 'error' | 'resume' | 'me' | 'myScore' | 'pickRival' | 'rivalScore' | 'compare' | 'pickCorrection' | 'correct'`, `date`, `sessionId: string | null`, `players: Player[]` (índice 0 = Carlos), `results: RoundResult[]`, `rival: Player | null`, `correctingId: string | null`, `saving`.

- [ ] **Step 1: Carga.** Al montar: `playersService.getAll()` y `gameSessionsService.getAll()` en paralelo. Sin campo (`findQuickCourse`) → `'error'` con "No encontré el campo «Club Campestre de la Sabana». Revisa el nombre en Configuración." Sin Carlos (`findMe`) → "No encontré al jugador «Carlos Gutiérrez». Revisa el nombre en Configuración." Ambos con botón "Volver" (`onFinish`). Si `findResumableSession(…, hoy, me.id)` → `'resume'`, si no → `'me'`.
- [ ] **Step 2: Retomar.** Texto "Ya hay una partida hoy en La Sabana" y "Ya liquidaste con: {nombres de los rivales}". Botón "Seguir con esta" → carga `sessionId`, `players` (Carlos primero), `results`, `date` de la sesión → `'pickRival'`. Botón "Empezar otra" → `'me'`.
- [ ] **Step 3: Paso de Carlos.** `QuickPlayerPicker` con solo Carlos, preseleccionado, título "Tú", `children` = input `type="date"` con la fecha (cambiarla actualiza `date` con `new Date(v + 'T12:00:00')`). Confirmar → `players = [me]` → `'myScore'`.
- [ ] **Step 4: Scores.** `ScoreEntry` con `showPutts={false}`, `players` = array de un jugador y `existingResults` = su resultado si existe, ambos memorizados con `useMemo` (Review Focus 1). Mi score → guarda en `results[0]` sin persistir → `'pickRival'`. Rival → `saveRound([...players, rival], [...results, r], [rival])` → `'compare'`.
- [ ] **Step 5: `saveRound(nextPlayers, nextResults, newPlayers)`.** `saving = true`. Sin `sessionId`: `create({ courseId, date, players: nextPlayers })` y guarda el id. Con `sessionId`: `addPlayers(sessionId, newPlayers)` si hay. Luego `saveResults(id, nextResults, course)`. Éxito: actualiza estado y avanza. Error: toast destructive "No se pudo guardar" / "Revisa la señal y toca Guardar otra vez.", se queda en el paso con los scores (Review Focus 2). Siempre `saving = false`.
- [ ] **Step 6: Elegir rival.** `QuickPlayerPicker` con `sortRivalsByRecent(todos, sesiones, me.id, players.map(p => p.id))`, título "Rival", botón Atrás → `'compare'` si ya hay rivales, si no `'myScore'`.
- [ ] **Step 7: Comparación.** `PlayerComparison` con `players`, `results` e `initialPlayerIds={[me.id, rival.id]}` (con `key={rival.id}` para que se rearme). Debajo, tres botones: "Corregir scores" → `'pickCorrection'`; "Siguiente rival" → `'pickRival'`; "Terminar" → `onFinish()`.
- [ ] **Step 8: Corregir.** Dos botones: tarjeta de Carlos y tarjeta del rival actual. Si hay rivales ya liquidados además del actual, junto al botón de Carlos: "Si cambias tu tarjeta, también cambian las liquidaciones con: {nombres}." Elegir → `'correct'` con `ScoreEntry` de ese jugador; al guardar reemplaza su resultado y `saveRound(players, nuevosResults, [])` → `'compare'`.
- [ ] **Step 9: Verificar**

Run: `npm run build && npm run lint`
Expected: sin errores.

- [ ] **Step 10: Commit**

```bash
git add src/components/QuickRound.tsx
git commit -m "feat: flujo de inicio rápido rival por rival"
```

---

### Task 5: Conectar en `Index.tsx`, probar en el celular y documentar

**Files:**
- Modify: `src/pages/Index.tsx`
- Modify: `CLAUDE.md` (sección Arquitectura: nuevo paso `'quick'`)

**Interfaces:**
- Consumes: `QuickRound` de Task 4.

- [ ] **Step 1: Paso `'quick'`.** Agregar `'quick'` a `AppStep`; `canNavigateToStep('quick')` → `true`. Excluirlo de `showMainNav`, del banner de sesión y de la ayuda de navegación de escritorio. Renderizar `<QuickRound courses={courses} onFinish={resetApp} />` dentro de la misma tarjeta que usan los demás pasos.
- [ ] **Step 2: Botón.** En el paso `'course'`, encima de la tarjeta de `CourseSetup`: `Button` ancho completo, `h-14`, `bg-golf-green`, texto "⚡ Inicio rápido · La Sabana", `onClick={() => setCurrentStep('quick')}`.
- [ ] **Step 3: Verificar build**

Run: `npm run build && npm run lint`
Expected: sin errores.

- [ ] **Step 4: Probar en el navegador a 390 px** (`npm run dev`, http://localhost:8080). Recorrido: botón → fecha de hoy y Carlos con su HCP → cambiar 2 hoyos → elegir rival (los recientes arriba, sin Carlos) → su score → ver Medal/Match/Skins → "Siguiente rival" (el primero ya no sale) → otro rival → "Corregir scores" en la tarjeta de Carlos (sale el aviso con el nombre del primer rival) → "Terminar". Luego recargar, tocar el botón y ver "Ya hay una partida hoy"; "Seguir con esta" lleva a elegir rival. En Historial queda **una** partida con los tres jugadores, sin putts. Consola sin errores ni renders en bucle (Review Focus 1). Al final, borrar la partida de prueba desde Historial.
- [ ] **Step 5: Documentar en `CLAUDE.md`** el paso `'quick'` (una línea en Arquitectura con el enlace a la spec).
- [ ] **Step 6: Commit**

```bash
git add src/pages/Index.tsx CLAUDE.md docs/superpowers
git commit -m "feat: botón de inicio rápido La Sabana"
```
