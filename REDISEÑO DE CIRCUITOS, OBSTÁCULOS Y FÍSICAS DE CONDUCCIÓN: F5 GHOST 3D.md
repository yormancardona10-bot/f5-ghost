# REDISEÑO DE CIRCUITOS, OBSTÁCULOS Y FÍSICAS DE CONDUCCIÓN: F5 GHOST 3D

## REGLAS OBLIGATORIAS PARA LAS IAs (OPENCODE / ANTIGRAVITY)
1. **Rol:** Actúa como un **Desarrollador Senior Full-Stack y Diseñador de Físicas de Videojuegos 3D (Three.js / R3F / Rapier)**.
2. **Idioma:** Toda comunicación, comentarios en el código y textos de la interfaz deben estar estrictamente en **español**.
3. **Regla de no destrucción:** Mantén intactas las conexiones con PostgreSQL, `pyload-ng` (`X-API-Key`), el escaneo de DLCs en `/api/assets` y el Garaje 3D.
4. **Control de progreso:** Marca cada ítem completado como `[x]` dentro de este archivo y reconstruye el contenedor `web` (`docker compose up -d --build web`) al terminar.
5. **Dudas:** Si necesitas confirmar algún parámetro antes de modificar archivos clave, **pregúntame primero en español**.

---

## BLOQUE 1: CIRCUITOS MÁS GRANDES Y BIEN CONSTRUIDOS
- [x] **Construcción por Spline continuo (`CatmullRomCurve3`):** Reemplazar bloques sueltos o desconectados por un trazado cerrado y continuo generado a partir de una curva suave (`CatmullRomCurve3`) con ancho de calzada amplio (`16` a `20` unidades) para evitar escalones, grietas o esquinas rotas entre tramos.
- [x] **Escala ampliada (Vuelta de 35 a 50 segundos):** Aumentar el tamaño total de ambos circuitos combinando:
  - Una recta principal larga para alcanzar velocidad máxima y usar Nitro.
  - Curvas rápidas de radio abierto (peraltadas visualmente o con pianos anchos).
  - Una zona técnica de curvas en "S" (chicanas) fluida.
- [x] **Muros laterales continuos:** Generar las barreras físicas (`TrimeshCollider` o segmentos alineados exactamente al borde de la curva) siguiendo la misma geometría del camino para que no existan huecos por donde caer al vacío ni paredes invisibles.

---

## BLOQUE 2: OBSTÁCULOS DIVERTIDOS Y ACCESIBLES (SIN FRUSTRACIÓN)
- [x] **Zonas Turbo (Boost Pads en el asfalto):** Franjas luminosas en puntos estratégicos de la pista que, al pasar por encima, otorgan un impulso temporal de velocidad y recargan un `25%` de la barra de Nitro.
- [x] **Rampas suaves de salto:** Colocar 1 o 2 rampas amplias con ángulo bajo (`12°` a `15°`) y aterrizaje ancho para saltar sin perder el control ni volcar el vehículo.
- [x] **Chicanas con conos o bolardos físicos ligeros:** Añadir conos de tráfico o separadores flexibles (`RigidBody` dinámico de baja masa) en curvas clave; si el jugador los toca, salen volando de forma realista sin frenar el vehículo en seco.
- [x] **Zonas de penalización leve (Grava / Bordes externos):** En lugar de chocar contra un muro seco en todas las curvas abiertas, dejar escapatorias exteriores que reduzcan ligeramente la velocidad máxima mientras el jugador esté fuera del asfalto.

---

## BLOQUE 3: ARRANQUE (SALIDA) Y FRENADO DE PRECISIÓN
- [x] **Curva de arranque progresiva (Sin patinaje ni lentitud):**
  - Ajustar el torque inicial para que el vehículo salga con fuerza inmediata en los primeros `0 - 80 km/h`, evitando que se sienta pesado al arrancar desde cero o tras frenar en una curva cerrada.
  - Añadir un **Impulso de Salida Perfecta**: si el jugador acelera justo cuando el semáforo cambia a verde (`¡YA!`), recibe un pequeño boost inicial.
- [x] **Sistema de frenado dual (`S` vs `Espacio`):**
  - **Freno principal (`S` / Flecha Abajo):** Desaceleración firme, lineal y predecible sin bloquear la dirección, permitiendo entrar controlado a las curvas. Además, activar marcha atrás solo cuando la velocidad llegue a `0 km/h`.
  - **Freno de mano / Derrape (`Espacio`):** Reduce velocidad moderadamente mientras aumenta el ángulo de giro (`yaw`) para tomar curvas cerradas derrapando con fluidez.
- [x] **Asistencia de estabilidad (Anti-vuelco y agarre lateral):** Limitar el balanceo excesivo del chasis y aplicar agarre lateral inteligente para que ni la moto ni el carro salgan rebotando o volcándose al pisar un bordillo.

---

## BLOQUE 4: MEJORAS DE EXPERIENCIA DE JUEGO Y SENSACIÓN DE VELOCIDAD
- [x] **Diferencial de tiempo en vivo contra el Fantasma (`+/- 0.00s`):** Mostrar en el HUD superior si vas por delante (en verde, ej. `-0.42s`) o por detrás (en rojo, ej. `+0.18s`) respecto a tu vuelta fantasma en cada checkpoint.
- [x] **Efectos visuales de conducción:**
  - Estelas de luz trasera / marcas de neumático en el asfalto al frenar fuerte o derrapar.
  - Luz de freno roja intensa y chispas/fuego en el escape al activar el Nitro (`Shift`).
  - Ligera vibración de cámara (*camera shake* sutil) a altas velocidades o al aterrizar de un salto.
- [x] **Resumen de vuelta al cruzar meta:** Mostrar una tarjeta rápida con el tiempo total, velocidad máxima alcanzada en esa vuelta, tiempo por sectores y botón rápido de **"Repetir Vuelta"** o **"Volver al Garaje"**.

---

## BLOQUE 5: EXPERIENCIA DE JUEGO, SALIDAS Y SENSACIÓN DE VELOCIDAD
- [x] **Cyber infinito:** Convertir Cyber en una carretera procedural infinita con chunks continuos, muros, obstáculos y distancia acumulada; sin vueltas, récord ni fantasma guardado en este circuito.
- [x] **Barra de vida y derrota:** Añadir `health`, daño por muro/cono/caída, invulnerabilidad breve, barra en el HUD, sonido de impacto y pantalla de **Vida agotada** con opciones de reintento, garaje y salida.
- [x] **Tope real de velocidad:** Aplicar el límite de `240/285 km/h` para moto y `260/310 km/h` para carro directamente al cuerpo físico, respetando grava y nitro, y mostrar el límite vigente en el HUD.
- [x] **Fantasmas participantes:** Mostrar hasta 3 fantasmas guardados como competidores con tinte y desfase, y una tabla de participantes en circuitos cerrados.
- [x] **Salida desde `ESC`:** El menú de pausa permite **Salir al garaje** y **Salir del juego**; ambas acciones limpian teclas retenidas y llevan a garaje o pantalla de título.
- [x] **Guía y escenario corregidos:** Normales y suelo ampliado, muros alineados con la nueva escapatoria, guía de ruta adelantada y carpeta visual específica para Cyber.