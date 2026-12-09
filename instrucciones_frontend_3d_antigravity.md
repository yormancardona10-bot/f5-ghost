# INSTRUCCIONES DE DISEÑO Y MOTOR 3D: F5 GHOST 3D (PARA ANTIGRAVITY)

## ROL Y VISIÓN CREATIVA
- **Rol:** Ingeniero Senior de Gráficos Web 3D (Three.js / React Three Fiber) y Diseñador UI/UX de Videojuegos.
- **Idioma:** Toda la interfaz de usuario, etiquetas del HUD, notificaciones y respuestas deben estar en **español**.
- **Objetivo:** Construir la experiencia completa del juego **F5 Ghost 3D** con un acabado visual sobresaliente, rendimiento fluido a 60 FPS y una integración natural entre el Garaje 3D, la Pista y el Gestor de Descargas (pyLoad).

---

## 1. DEPENDENCIAS DEL FRONTEND (`web/`)
Instalar y configurar en Next.js (App Router + TypeScript + Tailwind CSS):
- `three`, `@types/three`
- `@react-three/fiber`
- `@react-three/drei`
- `@react-three/rapier` (físicas y colisiones)
- `lucide-react` (iconografía técnica del HUD)
- `zustand` (estado global ligero para telemetría, vehículo seleccionado, cámara activa y estado de carrera sin provocar re-renders innecesarios en el loop 3D).

---

## 2. ARQUITECTURA DE COMPONENTES 3D Y UI

```text
web/src/
├── store/
│   └── useGameStore.ts          # Estado global: modo (garaje/carrera), vehículo, color, pista, velocidad, RPM, cronómetro
├── components/
│   ├── canvas/
│   │   ├── GameCanvas.tsx       # <Canvas> principal con sombras, entorno HDR/iluminación y post-procesado
│   │   ├── GarageScene.tsx      # Plataforma giratoria 3D, luces de estudio y OrbitControls
│   │   ├── TrackScene.tsx       # Pistas seleccionables (Cyber-Nocturno y Circuito Técnico) + checkpoints
│   │   ├── VehicleController.tsx# Físicas fluidas de Moto y Carro + grabación de telemetría cada 50ms
│   │   ├── ProceduralVehicles.tsx # Modelos 3D detallados de Moto Deportiva y Carro Deportivo + cargador .glb
│   │   └── GhostRacer.tsx       # Reproductor interpolado de la vuelta fantasma con material holográfico
│   └── hud/
│       ├── GarageOverlay.tsx    # Selector de vehículo, paleta de pintura, selector de mapa y botón INICIAR
│       ├── RaceHUD.tsx          # Velocímetro digital, barra de RPM, marcha, nitro, cronómetro y tecla C (cámara)
│       └── PyloadDlcDrawer.tsx  # Panel flotante para añadir enlaces a pyLoad, ver MB/s, pausar/reanudar y ver DLCs
```

---

## 3. ESPECIFICACIONES DEL MOTOR 3D Y FÍSICAS

### A. Comportamiento de Vehículos (`VehicleController.tsx`)
- **Controles:** `W/S` o `Flechas Arriba/Abajo` (acelerar/frenar), `A/D` o `Flechas Izquierda/Derecha` (girar), `Espacio` (freno de mano / derrape), `Shift` (nitro con recarga progresiva), `C` (cambiar cámara), `R` (reposicionar en pista).
- **Diferenciación física:**
  - **Moto Deportiva:** Chasis estilizado con dos ruedas, horquilla delantera y piloto/cúpula. Al girar a velocidad, el cuerpo de la moto debe inclinarse (`rotation.z`) proporcionalmente al ángulo de giro y velocidad. Al usar nitro, levanta ligeramente la rueda delantera (`pitch`).
  - **Carro Deportivo:** Carrocería aerodinámica con alerón, luces delanteras/traseras funcionales (se encienden en rojo intenso al frenar) y efecto de deslizamiento lateral (`drift`) al usar `Espacio` en curva.
- **Soporte DLC (`.glb`):** Si el usuario selecciona un modelo `.glb` descargado vía pyLoad desde `/api/assets`, renderizarlo dinámicamente con `useGLTF` centrado y escalado sobre el collider del vehículo.

### B. Sistema de Pistas y Checkpoints (`TrackScene.tsx`)
- **Pista 1 — Cyber-Nocturno:** Asfalto oscuro con rugosidad baja para reflejos, bordes emisivos en cian y magenta, arcos de luz neón sobre la pista y barreras físicas laterales (`RigidBody` fijo).
- **Pista 2 — Circuito Técnico:** Asfalto gris competición, pianos rojos y blancos en las curvas, recta principal con pórtico de salida/meta y escapatorias delimitadas.
- **Lógica de Vuelta:** Línea de meta + 3 checkpoints intermedios obligatorios para validar la vuelta y evitar atajos.

### C. Grabación y Reproducción de Fantasma (`GhostRacer.tsx`)
- Durante la carrera, guarda un frame `{ t, x, y, z, rx, ry, rz }` cada `50ms` en memoria.
- Al cruzar la meta:
  1. Envía el tiempo y la telemetría a `POST /api/ghosts`.
  2. Instancia `<GhostRacer />` con el mejor tiempo registrado.
- **Estética del Fantasma:** Renderiza la silueta del vehículo récord con un material semitransparente holográfico (`transparent: true, opacity: 0.42`, tono cian brillante) interpolando suavemente (`lerp` / `slerp`) entre frames para que se mueva sin saltos.

---

## 4. DIRECCIÓN VISUAL Y EXPERIENCIA DE USUARIO (UI/UX)
- **Identidad Cyber-Telemetry:**
  - Fondos translúcidos oscuros (`bg-slate-950/75 backdrop-blur-md`) con bordes finos (`border-cyan-500/30`).
  - Números de telemetría (velocidad en `KM/H`, tiempo `00:00.000`, `MB/s` de pyLoad) en fuente monoespaciada (`tabular-nums`) para evitar vibraciones visuales al cambiar dígitos.
- **Flujo de Usuario sin fricción:**
  1. **Garaje 3D (Pantalla inicial):** El usuario ve su moto o carro sobre una plataforma iluminada, puede girarlo con el ratón, cambiar el color de pintura en tiempo real (metalizado/mate), elegir entre **Moto** o **Carro**, seleccionar el circuito y abrir el **Gestor DLC (pyLoad)**.
  2. **Gestor DLC (pyLoad) integrado:** Accesible desde un botón discreto en la esquina superior derecha tanto en el Garaje como en Pausa. Permite pegar URLs de descarga directa hacia pyLoad, ver barras de progreso en tiempo real (`MB/s` y `%`), pausar/reanudar descargas y equipar los `.glb` o `.ghost.json` detectados por `/api/assets`.
  3. **Transición a Carrera:** Al pulsar **"INICIAR CARRERA"**, la cámara realiza una transición suave hacia la parrilla de salida con semáforo de cuenta regresiva (`3, 2, 1, ¡YA!`).

---

## 5. REGLAS DE RENDIMIENTO Y CALIDAD DE CÓDIGO
- No ejecutar `setState` de React dentro de `useFrame` a 60 FPS; actualizar referencias (`useRef`) de Three.js directamente y sincronizar el HUD a una frecuencia controlada (ej. 15-20 Hz) o mediante selectores atómicos de Zustand.
- Limpiar geometrías, materiales y listeners de teclado al desmontar componentes.
- Asegurar que toda la interfaz funcione correctamente en resoluciones de escritorio (1080p / 1440p) con soporte completo de teclado y ratón.