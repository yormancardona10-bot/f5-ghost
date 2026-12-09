# Prompt F5 Ghost 3D: Jugabilidad, Rampas, Moto y Entorno (`F5-100` a `F5-103`)

Guarda este contenido en `~/Documentos/f5-ghost-3d/PROMPTS_F5_100_103.md` y pégalo en **Antigravity** (u **OpenCode**) desde la carpeta del proyecto.

```text
Actúa como un Desarrollador Senior Full-Stack, Ingeniero de Físicas 3D y Director de Arte Técnico en Three.js / React Three Fiber / Rapier. Respóndeme siempre en español.

Lee la bitácora `BITÁCORA DE PRUEBAS Y CORRECCIÓN DE ERRORES: F5 GHOST 3D.md`. Necesito realizar 4 ajustes clave de jugabilidad, físicas y acabado visual siguiendo la línea estética actual del proyecto (Cyberpunk / Tron nocturno con Agujero Negro en el horizonte), manteniendo estrictamente los **60 FPS** y la seguridad de Rapier (`F5-65`).

**REGLAS TÉCNICAS INQUEBRANTABLES:**
- **Seguridad en Rapier (`F5-65`):** Prohibido leer o mutar cuerpos rígidos dentro de `onCollisionEnter` / `onIntersectionEnter`; procesa todo de forma segura en `useFrame` validando `Number.isFinite(...)`.
- **Rendimiento `Zero-Allocation`:** Prohibido crear `new THREE.Vector3()`, geometrías o materiales dentro de `useFrame`. Todo debe crearse en `useMemo` con su limpieza `.dispose()`.
- **Conservación:** Mantén intactos los láseres sincronizados por ETA (que solo dañan en rojo), la dificultad progresiva, Cyber Infinito, fantasmas, Cyber-Radio, Tuning, PostgreSQL y `pyload-ng`.

---

### 1. DEJAR LA FUNCIÓN DE LOS OBSTÁCULOS COMO ESTABA ANTES (`F5-100`)
- Revierte los cambios experimentales de física de impacto en barreras móviles y drones (`F5-98`) para restaurar exactamente el funcionamiento anterior de los obstáculos: colisión limpia, descuento de vida, destello rojo que se desvanece, respeto del escudo e invulnerabilidad temporal, sin piezas volando de forma caótica por la pista.

---

### 2. AUMENTAR EL SALTO Y ARREGLAR LAS RAMPAS QUE A VECES NO SIRVEN (`F5-101`)
- **Salto más alto y fluido:** Incrementa un poco más el impulso vertical del salto con `Espacio` (aprox. un `15%` a `20%` adicional sobre el valor actual) manteniendo una caída rápida, firme y con buena sensación de gravedad.
- **Reparar las rampas para que funcionen el 100% de las veces:**
  - **Problema actual:** A alta velocidad o según el ángulo de entrada, a veces el vehículo choca contra el borde inicial de la rampa (frenándose en seco) o pasa sin recibir el impulso de despegue.
  - **Solución obligatoria:**
    1. Entierra ligeramente el borde delantero de la rampa por debajo del nivel del asfalto (`y = -0.06`) y suaviza la rampa de colisión en Rapier para eliminar cualquier escalón o choque frontal al entrar.
    2. Amplía y refuerza la zona de detección/asistencia de rampa: mientras el vehículo esté subiendo por la inclinación de la rampa y tenga velocidad hacia adelante, aplica de forma suave y garantizada la componente de elevación (`vel.y`) acorde a la pendiente y velocidad actual para que siempre despegue limpiamente, manteniendo despejada la entrada de la rampa y conservando el obstáculo ancho obligatorio *después* del salto.

---

### 3. MEJORAR LA MOTO Y EL PILOTO CON LAS MEJORES HERRAMIENTAS (`F5-102`)
- Usa las mejores herramientas del ecosistema Three.js / React Three Fiber (`@react-three/drei` con `Environment`, `Trail` y soporte `useGLTF`, más `three-bvh-csg` o curvas spline `ExtrudeGeometry` / `TubeGeometry` biseladas) para lograr un acabado limpio y profesional:
  - **Moto Superbike afilada:** Punta frontal estrecha y deportiva (cero frente gordo), faros LED rasgados empotrados, cúpula oscura translúcida inclinada, carenado continuo con pintura metálica (`MeshPhysicalMaterial` con `clearcoat: 1.0` vinculada al color del Garaje), quilla unida al chasis sin flotar, núcleo ámbar en el motor, horquilla dorada, luz trasera LED roja de freno y llantas deportivas con doble aro neón cian apoyadas exactas en `y = 0`.
  - **Piloto estilizado sin clipping:** Postura *racing tuck* inclinada sobre el tanque, manos sujetando los puños del manillar, rodillas abrazando por fuera el carenado y casco aerodinámico con visera oscura brillante, acompañando la inclinación en curvas y la suspensión sin atravesar ninguna parte de la moto.
  - **Soporte `.glb`:** Mantén la carga automática de `/models/superbike-custom.glb` si existe en `public/`, usando esta versión procedural mejorada por defecto.

---

### 4. ENTORNO Y FONDO MÁS CÓMODO DE VER, LIMPIO Y ORGANIZADO (`F5-103`)
- Mejora toda la ambientación exterior (fondo, cielo, suelo neón, ríos de luz y ciudad) usando herramientas de `@react-three/drei` (`Environment` con `Lightformer`, `Sparkles` sutiles, shaders procedurales ordenados y ajuste de `ACESFilmicToneMapping` + `fogExp2`) siguiendo la misma línea Cyberpunk/Tron:
  - **Comodidad visual (cero fatiga ocular):** Suaviza los contrastes estridentes y el brillo excesivo de las texturas del fondo para que la vista descanse y la pista + obstáculos siempre tengan máxima claridad de lectura.
  - **Organización espacial:** Alinea los rascacielos y estructuras laterales en avenidas ordenadas y simétricas con distancias bien respiradas (siempre fuera de la pista), integra los ríos de neón en cauces limpios y paralelos a la vía con flujo suave, y armoniza el Agujero Negro Neón del horizonte (`F5-93`) con degradados atmosféricos limpios.

---

### VERIFICACIÓN OBLIGATORIA AL TERMINAR
1. Registra `F5-100`, `F5-101`, `F5-102` y `F5-103` como `[x] Corregido` en `BITÁCORA DE PRUEBAS Y CORRECCIÓN DE ERRORES: F5 GHOST 3D.md`.
2. Ejecuta `cd web && npm run typecheck && npm run lint && npm run build` con 0 errores.
3. Reconstruye y levanta el contenedor (`docker compose up -d --build web`).
4. Verifica en navegador headless (`http://localhost:3005`) probando saltos, rampas a distintas velocidades y la fluidez general con 0 errores en consola.
```
