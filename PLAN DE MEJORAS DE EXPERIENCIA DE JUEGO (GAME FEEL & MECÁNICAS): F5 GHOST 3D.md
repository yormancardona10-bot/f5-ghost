# PLAN DE MEJORAS DE EXPERIENCIA DE JUEGO (GAME FEEL & MECÁNICAS): F5 GHOST 3D

## REGLAS OBLIGATORIAS PARA LAS IAs (OPENCODE / ANTIGRAVITY)
1. **Rol:** Actúa como un **Desarrollador Senior Full-Stack y Especialista en Videojuegos Web 3D (Three.js / React Three Fiber / Rapier)**.
2. **Idioma:** Toda comunicación, análisis, comentarios en código y textos de la interfaz deben estar estrictamente en **español**.
3. **Regla de no destrucción:** NO elimines ni rompas las integraciones existentes con PostgreSQL (`ghost_records`), `pyload-ng` (`X-API-Key`), el cargador de DLCs (`.glb`, `.track.json`, `.ghost.json`, `.mp3`/`.ogg`) ni los modos actuales.
4. **Registro en Bitácora:** Agrega los ítems `F5-33` a `F5-38` en `BITÁCORA DE PRUEBAS Y CORRECCIÓN DE ERRORES: F5 GHOST 3D.md` y márcalos como `[x] Corregido` a medida que los implementes y verifiques.
5. **Preguntas:** Si necesitas confirmar algún parámetro de diseño o equilibrio antes de modificar archivos clave, **pregúntame primero en español**.

---

## F5-33: ÍTEMS DE SUPERVIVENCIA EN PISTA (CYBER INFINITO Y CIRCUITOS)
- [ ] **Núcleo de Reparación (Verde):** Ítem 3D flotante y giratorio distribuido en el trazado que al recogerlo restaura `+25%` de vida (`health`), con efecto de partículas y sonido de recogida.
- [ ] **Escudo Temporal (Cian):** Ítem 3D giratorio que otorga un escudo de energía activo (indicado visualmente alrededor del vehículo y en el HUD) capaz de absorber por completo el siguiente impacto contra muro, cono o dron sin restar vida.
- [ ] **Bono de Tramo Limpio:** Al cruzar un checkpoint o arco de sector sin haber recibido daño durante ese tramo, restaurar automáticamente `+10%` de vida con notificación breve en pantalla.

---

## F5-34: SISTEMA DE COMBOS POR RIESGO (NEAR-MISS, DERRAPE Y AIRE)
- [ ] **Roce Extremo (*Near Miss*):** Detectar cuando el jugador pasa a menos de `1.5` unidades de un muro, cono u obstáculo a más de `180 km/h` sin colisionar; mostrar aviso en el HUD (`¡ROCE EXTREMO! +15% Nitro`), sumar puntos de combo y recargar `15%` de Nitro.
- [ ] **Derrape Sostenido y Tiempo en el Aire:** Acumular puntos y multiplicador de combo mientras el vehículo mantiene derrape activo (`Espacio`) en curvas o permanece en el aire tras saltar por las rampas de `13°`, otorgando un bono de Nitro al aterrizar limpio.

---

## F5-35: OBSTÁCULOS MÓVILES EN CYBER INFINITO (`endless.ts`)
- [ ] **Drones Láser / Vehículos Bloqueadores:** Incorporar obstáculos dinámicos en `endless.ts` y `EndlessTrackScene` que se desplacen por carriles o patrullen lateralmente a velocidad moderada.
- [ ] **Señalización de Advertencia Anticipada:** Equipar estos obstáculos con luces de advertencia visibles desde lejos para que el jugador pueda reaccionar frenando con `S` o cambiando de carril en el último segundo.

---

## F5-36: REPRODUCTOR "CYBER-RADIO" EN EL HUD (DLCS DE AUDIO)
- [ ] **Mini-Reproductor Integrado en el HUD:** Añadir un widget compacto y translúcido en una esquina del `RaceHUD` conectado a los archivos `.mp3` / `.ogg` detectados por `/api/assets` (descargados mediante `pyload-ng`).
- [ ] **Controles y Visualización:** Mostrar el nombre de la pista actual, botones de **Play / Pausa**, **Siguiente pista**, control de volumen y barras de ecualizador animadas sincronizadas con la reproducción.

---

## F5-37: AJUSTE MECÁNICO (TUNING) EN EL GARAJE 3D
- [ ] **Sliders de Configuración en `GarageOverlay`:** Añadir 2 barras de ajuste rápido antes de iniciar carrera, aplicables tanto a la moto como al carro y reflejadas en `VehicleController`:
  - **Relación de Caja:** *Aceleración Corta* (mayor empuje inicial) ↔ *Velocidad Punta* (mayor tope final en recta).
  - **Suspensión / Neumáticos:** *Agarre Máximo* (trazada firme en curva) ↔ *Derrape Suave* (facilita el deslizamiento controlado con `Espacio`).

---

## F5-38: "GAME FEEL" (FEEDBACK SENSORIAL DE IMPACTO Y VELOCIDAD)
- [ ] **Feedback de Daño:** Mostrar un destello rojo en los bordes de la pantalla (*vignette* dinámico) acompañado de una micro-sacudida de cámara cada vez que el vehículo pierde vida.
- [ ] **Líneas de Velocidad y Viento:** Renderizar líneas cinéticas en los bordes de la cámara al activar el **Nitro (`Shift`)**, pisar placas turbo o entrar en **rebufo** detrás de un vehículo fantasma.
- [ ] **Cámara Lenta Cinematográfica (*Slow-Motion*):** Reducir temporalmente la escala de tiempo durante `1.5s` al cruzar la línea de meta estableciendo un nuevo récord o al agotarse por completo la barra de vida.

---

## VERIFICACIÓN FINAL OBLIGATORIA
1. Ejecutar `npm run typecheck`, `npm run lint` y `npm run build` dentro de `web/` sin errores.
2. Reconstruir y levantar el contenedor (`docker compose up -d --build web`).
3. Actualizar la tabla de `BITÁCORA DE PRUEBAS Y CORRECCIÓN DE ERRORES: F5 GHOST 3D.md` con todos los ítems resueltos.