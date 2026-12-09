# Herramientas usadas y responsables de la física en F5 Ghost 3D

Este documento explica qué herramientas intervienen en el proyecto, qué hace cada una y cuál es la responsable directa de que la moto no se caiga a través del suelo, rebote y sea detenida por las paredes laterales de la pista.

## 1. Herramientas principales del proyecto

| Herramienta | Para qué sirve en F5 Ghost 3D |
| --- | --- |
| **Next.js 15.5** | Framework de la aplicación web. Crea las rutas `/`, `/api/assets`, `/api/ghosts`, `/api/pyload` y sirve el juego en el puerto `3000` dentro del contenedor. |
| **React 19** | Maneja la interfaz: menú, garaje, HUD, tuneo, Cyber-Radio, paneles DLC y el ciclo de vida de los componentes 3D. |
| **TypeScript 5.7** | Tipa todo el código y permite detectar errores antes de compilar con `npm run typecheck`. |
| **Three.js 0.171** | Motor de render 3D. Dibuja mallas, geometrías, materiales, luces, cámara, niebla, estrellas y shaders. **No es el motor de físicas**. |
| **React Three Fiber 9.3** | Conecta React con Three.js. Permite declarar la escena con componentes JSX y ejecutar lógica por frame con `useFrame`. |
| **@react-three/drei 10.7** | Utilidades auxiliares de React Three Fiber usadas en la escena y en efectos visuales. |
| **@react-three/rapier 2.2** | Puente entre React Three Fiber y **Rapier**. Es la herramienta que realmente ejecuta la simulación física. Aporta `<Physics>`, `<RigidBody>`, `<CuboidCollider>`, gravedad, colisiones, fricción, restitución y cuerpos dinámicos/fijos. |
| **Rapier / WASM** | Motor físico compilado a WebAssembly. Calcula contactos, gravedad, velocidades, rebotes y colisiones. Es el “cerebro” de la física. |
| **Zustand 5** | Store global de estado del juego: vida, escudo, nitro, modo, vehículo, cámara, telemetría, objetos recolectados, etc. |
| **Tailwind CSS 3.4** | Estilos de la interfaz. Controla paneles, HUD, botones, tipografía y diseño adaptable. |
| **Lucide React** | Iconos de la interfaz, como play, casa, radio, casco y controles. |
| **PostgreSQL 16 + `pg`** | Base de datos para fantasmas, tiempos, DLCs y persistencia. El driver `pg` conecta la app Node con PostgreSQL. |
| **pyload-ng** | Gestor de descargas para los DLCs del juego. Expone contenido en `/dlcs` y se consulta desde `/api/pyload`. |
| **Docker Compose** | Levanta y orquesta los tres servicios: `db`, `pyload-ng` y `web`. El sitio queda expuesto en `http://localhost:3005`. |
| **npm / Node.js 22** | Instala dependencias y ejecuta los scripts `dev`, `build`, `start`, `lint` y `typecheck`. |
| **ESLint + eslint-config-next** | Revisa el código y avisa de problemas de estilo o errores probables. |
| **Chrome headless + CDP** | Prueba automática del juego en navegador. Permite entrar al garaje, iniciar carrera, pulsar teclas, capturar consola y detectar errores de Rapier/WASM. |
| **curl** | Verifica que los endpoints HTTP respondan `200` después de levantar el contenedor. |

## 2. Módulos internos importantes creados o usados

| Archivo | Función |
| --- | --- |
| `web/src/components/canvas/GameCanvas.tsx` | Crea el `<Canvas>` y dentro de él el componente `<Physics>` con gravedad `[0, -9.81, 0]`, paso de tiempo `1/60` y `interpolate={false}`. Es el punto donde se activa Rapier. |
| `web/src/components/canvas/VehicleController.tsx` | Crea la moto/carro como `<RigidBody type="dynamic">`, aplica aceleración, frenado, dirección, salto, daño y reacciones de impacto de forma segura dentro de `useFrame`. |
| `web/src/components/canvas/TrackScene.tsx` | Escena de circuitos cerrados. Crea el suelo fijo, las paredes laterales, rampas, conos, obstáculos y decoración. |
| `web/src/components/canvas/EndlessTrackScene.tsx` | Escena de Cyber Infinito. Crea suelo, paredes laterales por chunk, rampas, conos, drones y obstáculos. |
| `web/src/components/canvas/TrackObjects.tsx` | Conos dinámicos con Rapier: salen disparados, giran, rebotan y se reciclan al quedar atrás. |
| `web/src/components/canvas/DynamicObstacles.tsx` | Láseres, bloques móviles, zonas de peligro y chicanas. Las señales de chicanas también son cuerpos dinámicos ligeros. |
| `web/src/components/canvas/ImpactEffects.tsx` | Sistema instanciado de chispas metálicas y descargas eléctricas. No crea objetos nuevos por frame. |
| `web/src/components/canvas/NeonTerrain.tsx` | Suelo exterior neón con grid, terrazas y ríos animados mediante shader. |
| `web/src/components/canvas/NeonBlackHole.tsx` | Agujero negro del horizonte: disco de acreción, anillo de fotones, lente gravitacional y partículas orbitales. |
| `web/src/components/canvas/AtmosphericEnvironment.tsx` | Skyline, estrellas, tráfico, farolas, puentes, partículas y horizonte. |
| `web/src/lib/impactBus.ts` | Canal seguro de eventos de impacto. Publica impactos desde `useFrame` y los consumen los efectos visuales. |
| `web/src/lib/obstacleRegistry.ts` | Registro de cuerpos Rapier de conos y balizas para poder impulsarlos sin usar callbacks de colisión. |
| `web/src/lib/physicsSafety.ts` | Helpers seguros para leer/escribir posición, velocidad y rotación de bodies con validación `Number.isFinite`. |
| `web/src/lib/proceduralTextures.ts` | Texturas generadas en memoria: asfalto, curbs, fachadas, hazard stripes, hologramas, halos, etc. |
| `web/src/lib/raceState.ts` | Estado rápido de carrera compartido entre componentes sin provocar renderizados React por frame. |

## 3. ¿Cuál es la encargada de las físicas?

La encargada es **Rapier**, a través de **@react-three/rapier**.

React Three Fiber dibuja la escena, Three.js renderiza, pero **Rapier calcula la física real**:

- Aplica la gravedad.
- Detecta contactos entre la moto y el suelo.
- Impide que la moto atraviese el asfalto.
- Detiene y rebota la moto contra las paredes laterales.
- Hace que conos y balizas salgan disparados y giren en el aire.
- Aporta fricción, restitución, damping y CCD para evitar túneles a alta velocidad.

El componente que enciende el motor físico está en `web/src/components/canvas/GameCanvas.tsx:43`:

```tsx
<Physics gravity={[0, -9.81, 0]} timeStep={1 / 60} interpolate={false} updatePriority={-1}>
```

Sin ese `<Physics>`, los `<RigidBody>` y `<CuboidCollider>` no tendrían simulación activa.

## 4. Cómo funciona la física de la moto

La moto es un cuerpo dinámico en `web/src/components/canvas/VehicleController.tsx:1864`:

```tsx
<RigidBody
  type="dynamic"
  colliders={false}
  enabledRotations={[false, false, false]}
  linearDamping={0.08}
  ccd
>
  <CuboidCollider
    args={[0.4, 0.65, 1.05]}
    friction={0.1}
    restitution={0.2}
  />
</RigidBody>
```

Esto significa:

- `type="dynamic"`: la moto se mueve y responde a gravedad y colisiones.
- `CuboidCollider`: es la caja de colisión de la moto.
- `ccd`: detección continua de colisiones; evita que a alta velocidad atraviese una pared o el suelo.
- `linearDamping={0.08}`: pierde un poco de velocidad de forma natural.
- `enabledRotations={[false, false, false]}`: la moto no vuelca físicamente; la inclinación visual se controla aparte.
- `friction={0.1}` y `restitution={0.2}`: contacto resbaladizo con rebote suave.

La lógica de conducción no empuja directamente la malla visual: escribe velocidades seguras al cuerpo de Rapier dentro de `useFrame`, usando helpers que validan `Number.isFinite`. Por eso no aparecen errores `unreachable` ni `unsafe aliasing in rust`.

## 5. Por qué la moto no se cae por el suelo

El suelo es un cuerpo fijo con un collider gigante.

En circuitos, `web/src/components/canvas/TrackScene.tsx:627`:

```tsx
<RigidBody type="fixed" colliders={false}>
  <CuboidCollider
    args={[800, 0.15, 800]}
    position={[0, -0.23, 0]}
    friction={0.1}
    restitution={0.2}
  />
</RigidBody>
```

En Cyber Infinito, `web/src/components/canvas/EndlessTrackScene.tsx:484` hay un collider equivalente que sigue al bloque base del mundo.

La parte superior del collider queda alrededor de `y = -0.08`, justo donde está la superficie visual. Como la moto tiene un collider con media altura `0.65`, Rapier la mantiene apoyada sobre esa superficie. Si por un salto o golpe la moto baja demasiado, también existe una recuperación automática en `VehicleController.tsx` cuando `translation.y < -3`.

## 6. Quién da física a las paredes laterales

Las paredes laterales son cuerpos fijos con un `CuboidCollider` por segmento.

En circuitos, `web/src/components/canvas/TrackScene.tsx:643`:

```tsx
<RigidBody type="fixed" colliders={false}>
  {barriers.map((barrier) => (
    <CuboidCollider
      args={[barrier.halfThickness, 0.55, barrier.length / 2]}
      position={barrier.position}
      rotation={[0, barrier.yaw, 0]}
      friction={0.1}
      restitution={0.2}
    />
  ))}
</RigidBody>
```

En Cyber Infinito, `web/src/components/canvas/EndlessTrackScene.tsx:353` hace lo mismo para cada segmento de barrera del chunk.

Además, `VehicleController.tsx` tiene una corrección matemática de seguridad:

- En circuitos calcula la distancia del vehículo a cada segmento de barrera.
- Si se pasa del límite, corrige la posición y reduce la velocidad.
- En infinito usa `ENDLESS_WALL_OFFSET` como límite lateral.

Esa corrección es una red de seguridad gameplay, pero **la reacción física real la hace Rapier** mediante los colliders fijos.

## 7. Quién da física a los obstáculos

- **Conos**: `TrackObjects.tsx` los crea como `<RigidBody type="dynamic">` con `CuboidCollider`, `friction 0.75` y `restitution 0.48`. Al chocar, `VehicleController.tsx` les aplica `linvel` y `angvel` seguros para que salgan volando y giren.
- **Señales de chicanas / balizas**: `DynamicObstacles.tsx` también usa cuerpos dinámicos con `restitution 0.42`. Se reciclan cuando quedan detrás del jugador.
- **Rampas**: `TrackScene.tsx` y `EndlessTrackScene.tsx` crean colliders fijos inclinados para que la moto pueda subir y saltar.
- **Bloques móviles industriales**: son obstáculos pesados. No se lanzan, pero el vehículo recibe rebote controlado, sacudida de suspensión y chispas.
- **Láseres activos en rojo**: además del daño, aplican un empuje electromagnético leve con `setLinvel` seguro y partículas de descarga.

## 8. Herramientas de verificación usadas

| Herramienta | Resultado |
| --- | --- |
| `npm run typecheck` | 0 errores de TypeScript. |
| `npm run lint` | `✔ No ESLint warnings or errors`; solo aviso de deprecación de `next lint`. |
| `npm run build` | Compilación correcta de Next.js 15.5.29. |
| `docker compose up -d --build web` | Contenedores `db`, `pyload-ng` y `web` activos; web en `localhost:3005`. |
| `curl` | `/`, `/api/assets`, `/api/ghosts`, `/api/pyload`, `/icon.svg` y `/dlcs/circuito-demo.track.json` responden `200`. |
| Chrome headless + CDP | Entró al garaje, inició carrera, pulsó `W`, `D`, `W`, `Espacio`, `A`, `S`, `W`, recorrió `66 m`, sufrió colisiones reales y terminó con `consoleErrors=0` y `fatalErrors=0`. |

## 9. Respuesta corta

La moto no se cae y las paredes la detienen gracias a **Rapier**, configurado por **@react-three/rapier** dentro de `<Physics>`. El suelo y las paredes son `<RigidBody type="fixed">` con `<CuboidCollider>`; la moto es un `<RigidBody type="dynamic">` con su propio `<CuboidCollider>`. Three.js solo dibuja; Rapier simula.
