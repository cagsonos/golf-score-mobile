# Inicio rápido — La Sabana (spec)

Acordado con el usuario el 2026-10-30 (sesión `/grill-me`). Objetivo: cargar scores en el celular justo después de jugar y liquidar las apuestas rival por rival.

## Flujo

1. **Botón** grande y verde arriba de la primera pantalla (paso `course`): "⚡ Inicio rápido · La Sabana".
2. **Campo:** siempre el campo de nombre exacto **"Club Campestre de la Sabana"**. **Fecha:** hoy, editable con un toque.
3. **Retomar:** si ya existe una partida en ese campo, en esa fecha, en la que juega el usuario, preguntar: seguir con esa (mostrando con quién ya liquidó) o empezar otra. Si sigue, salta directo a elegir el siguiente rival.
4. **El usuario primero:** es el jugador guardado **"Carlos Gutiérrez"** (se busca por nombre, sin preguntar). Puede ajustar su handicap y su tee solo para esta partida.
5. **Su score:** hoyo por hoyo con − y +, arrancando en par. **Sin putts** (se guardan en 0).
6. **Un rival:** lista de jugadores guardados como botones; arriba los que jugaron con el usuario más recientemente. Handicap y tee ajustables solo para esta partida. Solo jugadores ya guardados: no se crean jugadores aquí. No aparecen ni el usuario ni los rivales ya liquidados en esta partida.
7. **Score del rival:** igual que el del usuario.
8. **Comparación:** la vista actual de 3 pestañas (Medal, Match, Skins), usuario contra ese rival, ya armada (sin tener que elegir los dos jugadores). Si ya hay más de un rival, arriba hay un botón por rival para volver a ver la liquidación con cualquiera (pedido del usuario, 2026-10-30).
9. **Guardar:** al terminar cada rival se guarda. Una sola partida que va creciendo: el primer rival la crea (usuario + rival); los siguientes se agregan a la misma.
10. **Corregir:** botón "Corregir scores" en la comparación → elegir la tarjeta propia o la de **cualquier** rival de la partida (no solo el actual; pedido del usuario, 2026-10-30); si es un rival anterior, la comparación se abre con él, cambiar, volver a comparar; se guarda solo. Si se corrige la tarjeta propia y ya hay otros rivales liquidados, avisar que esas liquidaciones cambian (nombrándolos).
11. **Siguiente rival** → vuelve al paso 6. **Terminar** → vuelve al inicio de la app.

## Decisiones tomadas por Claude (el usuario no las objetó)

- El handicap/tee ajustado vale solo para la partida (`session_players.handicap`); el jugador guardado no cambia.
- No se cambia el esquema por el tee: `session_players` no tiene columna de tee, pero `hole_results.net_strokes` guarda el neto ya calculado, así que la liquidación queda bien en el historial. Solo la etiqueta de tee en tarjetas viejas puede mostrar el tee guardado del jugador.
- No hay resumen final de todos los rivales.
