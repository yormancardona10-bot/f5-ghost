# PLAN DE MEJORAS DE JUGABILIDAD, FÍSICAS Y UI/UX: F5 GHOST 3D

## REGLAS OBLIGATORIAS PARA LAS IAs (OPENCODE / ANTIGRAVITY)
1. **Rol:** Actúa como un **Desarrollador Senior Full-Stack y Especialista en Videojuegos Web 3D (Three.js / React Three Fiber / Rapier)**.
2. **Idioma:** Toda comunicación, comentarios en código y textos de la interfaz deben estar estrictamente en **español**.
3. **Regla de no destrucción:** NO elimines la integración existente con PostgreSQL, `pyload-ng` (`X-API-Key`), ni los modelos base. Mejora y refina sobre la arquitectura actual.
4. **Control de avance:** Al terminar cada bloque de mejoras, marca los ítems como `[x]` en este mismo archivo y reconstruye el contenedor `web` (`docker compose up -d --build web`) para validar.
5. **Dudas técnicas:** Si necesitas confirmar valores de equilibrio (velocidades máximas o diseño de interfaz), **pregúntame en español** antes de aplicar cambios destructivos.

---

## BLOQUE 1: COLISIONES Y ELIMINACIÓN DE PAREDES INVISIBLES (CRÍTICO)
- [x] **Auditoría de Colliders (`@react-three/rapier`):** Revisar todos los `<RigidBody>` y `<CuboidCollider>` / `<TrimeshCollider>` de las pistas. Asegurar que ningún objeto decorativo, arco de luz o terreno tenga cajas de colisión sobresaliendo hacia el carril de conducción.
- [x] **Muros visibles alineados 1:1:** Todo límite físico de la pista debe coincidir exactamente con un muro visual (barreras de neón, guardarraíles o muros de contención). Prohibido tener barreras invisibles en medio de rectas o curvas.
- [x] **Deslizamiento en roce (Sin frenado en seco):** Configurar fricción baja (`friction={0.1}`, `restitution={0.2}`) en los muros laterales para que, si el jugador roza la barrera en curva, el vehículo se deslice acompañando el muro en lugar de quedarse pegado o salir disparado.
- [x] **Reinicio inteligente (Tecla `R`):** Si el vehículo se vuelca o sale de pista, la tecla `R` debe recolocarlo exactamente sobre el centro del **último checkpoint cruzado**, mirando hacia la dirección correcta del siguiente tramo y con velocidad `0`.

---

## BLOQUE 2: SEÑALIZACIÓN CLARA DEL RECORRIDO Y CIRCUITOS
- [x] **Guías visuales de trazada en el asfalto:** Agregar flechas luminosas direccionales en el suelo antes y durante las curvas, líneas centrales discontinuas y pianos/bordillos (rojo/blanco en circuito técnico; cian/magenta emisivo en circuito nocturno) que indiquen el radio de giro.
- [x] **Pórticos de Checkpoints visibles:** Hacer que cada checkpoint tenga un arco o baliza sutil con luz que cambie de color (ej. ámbar pendiente -> verde completado) y mostrar una flecha guía discreta en el HUD apuntando al siguiente punto de control.
- [x] **Minimapa 2D en tiempo real (HUD):** Añadir en una esquina del HUD un radar/minimapa SVG ligero que dibuje el contorno del circuito, el punto del jugador, el punto del vehículo fantasma y la línea de meta.

---

## BLOQUE 3: CONTROL DE VELOCIDAD, FÍSICAS Y SENSACIÓN DE CONDUCCIÓN
- [x] **Limitador de velocidad máxima (Top Speed Cap):** Establecer límites claros y realistas por vehículo y marcha (ej. Moto: `240 km/h` normal / `285 km/h` con Nitro; Carro: `260 km/h` normal / `310 km/h` con Nitro) usando curvas de aceleración progresiva en lugar de fuerza infinita.
- [x] **Frenado y desaceleración natural:** Implementar resistencia aerodinámica (*drag*) cuando se suelta el acelerador (`W`), freno progresivo con `S` y freno de mano/derrape controlado con `Espacio` que reduzca velocidad sin bloquear la física.
- [x] **Diferenciación pulida Moto vs. Carro:**
  - **Moto:** Inclinación lateral suave (`roll`) proporcional a la velocidad y giro; mayor agilidad en curvas cerradas.
  - **Carro:** Mayor estabilidad a alta velocidad y ligero deslizamiento trasero al tomar curvas cerradas con `Espacio`.
- [x] **Feedback visual de velocidad:** Ajustar dinámicamente el campo de visión (`FOV`) de la cámara según la velocidad (ej. de `55°` en reposo a `72°` con Nitro) y añadir partículas de humo/chispas sutiles en las ruedas al derrapar o acelerar fuerte.

---

## BLOQUE 4: REDISEÑO RESPONSIVO DE PANTALLA DE INICIO (GARAJE 3D) Y HUD
- [x] **Corregir desbordamiento de botones en el inicio:** Reestructurar el layout de `GarageOverlay.tsx` usando contenedores flex/grid adaptables (`max-h-screen overflow-y-auto` o paneles laterales compactos) para que ningún botón, tarjeta de vehículo ni selector de pista se salga de la pantalla en resoluciones de laptop/monitor (`1280x720`, `1366x768`, `1920x1080`).
- [x] **Jerarquía limpia en el Garaje:**
  - Panel izquierdo compacto: Selección de Vehículo (Moto / Carro / Modelos DLC `.glb`) y Selector de Color de Pintura.
  - Panel derecho compacto: Selección de Circuito + Tabla de Mejores Tiempos (Top 3).
  - Barra inferior fija: Botón principal **"INICIAR CARRERA"** siempre visible y accesible, junto con el botón para abrir el **Gestor DLC (pyLoad)**.
- [x] **Semáforo de salida (`3, 2, 1, ¡YA!`):** Bloquear el movimiento del vehículo durante los 3 segundos de cuenta regresiva inicial para evitar salidas en falso antes de que empiece el cronómetro.

---

## BLOQUE 5: SONIDO SINTETIZADO Y PULIDO GENERAL (SIN DEPENDER DE ARCHIVOS EXTERNOS)
- [x] **Audio procedural con Web Audio API (Opcional / Toggle Mute):** Generar un sonido de motor dinámico cuya frecuencia (`Hz`) suba y baje según las RPM reales del vehículo, además de pitidos para el semáforo de salida y cruce de meta, con un botón de silenciar (`Mute`) en el HUD.
- [x] **Pausa real con tecla `ESC`:** Congelar tanto el reloj de vuelta como las físicas y el fantasma al abrir el menú de pausa o el panel de descargas de `pyLoad` en mitad de una carrera.