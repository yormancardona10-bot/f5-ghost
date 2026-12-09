# ENTREVISTA DE ARQUITECTURA Y DISEÑO: F5 GHOST 3D

## DIRECTIVA DE CONTEXTO
- **Proyecto:** F5 Ghost 3D (Juego de carreras Time-Attack de motos y carros en 3D con gestor de DLCs y telemetría).
- **Stack Tecnológico:** React 19, Next.js (App Router + TypeScript + Tailwind CSS), Three.js (`@react-three/fiber`, `@react-three/drei`, `@react-three/rapier`), pyLoad-ng, PostgreSQL y Docker Compose.
- **Idioma de trabajo:** Español estricto en documentación, comentarios clave, mensajes de UI y comunicación entre agentes.

---

## BLOQUE 1: CONCEPTO DEL JUEGO Y VEHÍCULOS
1. **Nombre del proyecto:** `F5 Ghost 3D`.
2. **Modos de juego (MVP):**
   - [x] Contrarreloj (Time-Attack) contra tu propia vuelta fantasma.
   - [x] Carreras contra fantasmas descargados (`.ghost.json`).
   - [x] Garaje 3D interactivo y Modo Libre de pruebas en pista.
3. **Diferencia entre Moto y Carro:**
   - **Moto:** Mayor aceleración inicial, inclinación dinámica (`roll`) en curvas y ángulo de caballito (`wheelie`) al activar nitro.
   - **Carro:** Mayor velocidad punta, tracción estable y mecánica de derrape (`drift`) controlada con freno de mano (`Espacio`).
4. **Circuitos múltiples:**
   - **Mapa 1 (Nocturno Cyber-Racing):** Circuito urbano nocturno con asfalto oscuro reflejante y barreras con iluminación neón.
   - **Mapa 2 (Circuito Técnico):** Trazado de competición tipo MotoGP/F1 con chicanas, pianos (bordillos) y rectas largas de alta velocidad.
   - **Mapas DLC:** Soporte dinámico para nuevos trazados cargados desde el volumen compartido de Docker.

---

## BLOQUE 2: MOTOR 3D Y FÍSICAS (THREE.JS + R3F)
5. **Nivel de físicas:**
   - [x] **Físicas híbridas fluidas y responsivas:** Motor de colisiones y gravedad (`@react-three/rapier`) combinado con curvas de aceleración, dirección y derrape arcade ajustadas a 60 FPS (`WASD` / Flechas + `Espacio` freno/derrape + `Shift` nitro + `R` reiniciar vehículo).
6. **Modelos 3D iniciales:**
   - [x] Moto deportiva y carro deportivo estilizados construidos proceduralmente en Three.js para ejecución inmediata desde el arranque, más cargador dinámico (`useGLTF`) para vehículos `.glb` descargados vía pyLoad.
7. **Cámaras del juego (Tecla `C`):**
   - [x] Tercera persona dinámica (con suavizado `lerp` y efecto FOV al activar nitro).
   - [x] Primera persona (vista desde manillar de moto / capó de carro).
   - [x] Cámara orbital libre en el Garaje 3D.

---

## BLOQUE 3: INTEGRACIÓN REAL CON DOCKER Y PYLOAD-NG
8. **Uso de pyLoad dentro del juego:**
   - [x] Descarga de nuevos modelos 3D de motos/carros (`.glb`), mapas (`.glb`), vueltas fantasma (`.ghost.json`) y pistas de audio/música de fondo (`.mp3`/`.ogg`) hacia el volumen compartido `./game-assets/dlcs`.
9. **Autenticación con pyLoad:**
   - [x] Conexión exclusiva desde los Route Handlers de Next.js mediante cabecera `X-API-Key` almacenada en `.env` (`PYLOAD_API_KEY`), sin exponer credenciales en el navegador.
10. **Control de descargas desde el HUD del juego:**
    - [x] Drawer/ventana flotante dentro del juego para pegar enlaces, ver velocidad en vivo (`MB/s`), porcentaje (`%`), pausar/reanudar la cola del servidor (`pause_server` / `unpause_server`) y eliminar paquetes.

---

## BLOQUE 4: BACKEND NEXT.JS Y BASE DE DATOS EN DOCKER
11. **Base de datos en Docker:**
    - [x] **PostgreSQL 16** (almacena mejores tiempos por circuito, tipo de vehículo y arrays JSONB con la telemetría de cada vuelta fantasma).
12. **Escaneo automático de DLCs:**
    - [x] Endpoint `/api/assets` que escanea en tiempo real `/app/public/dlcs` (volumen montado de pyLoad) y actualiza el catálogo disponible en el Garaje 3D sin reiniciar contenedores.

---

## BLOQUE 5: DISEÑO VISUAL Y EXPERIENCIA (PARA ANTIGRAVITY)
13. **Dirección visual y paleta:**
    - [x] **Autonomía creativa con estética Cyber-Telemetry:** Interfaz oscura de alto contraste (cristal esmerilado `backdrop-blur`, tipografía monoespaciada para telemetría y acentos neón cian/ámbar/esmeralda) que combina el estilo Cyber-Racing con instrumentación profesional de telemetría.
14. **Pantalla inicial (Garaje 3D):**
    - [x] Entrada directa al **Garaje 3D interactivo** donde el usuario rota su moto o carro con el mouse, personaliza el color de carrocería/carenaje, selecciona circuito, gestiona DLCs en pyLoad y pulsa **"INICIAR CARRERA"**.