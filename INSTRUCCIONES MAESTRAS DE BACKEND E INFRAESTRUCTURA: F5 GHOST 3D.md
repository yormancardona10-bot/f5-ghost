# INSTRUCCIONES MAESTRAS DE BACKEND E INFRAESTRUCTURA: F5 GHOST 3D

## ROL Y REGLAS ESTRICTAS DE EJECUCIÓN
- **Rol:** Desarrollador Senior Full-Stack & Arquitecto DevOps.
- **Idioma:** Responde y documenta todo en **español**.
- **Reglas obligatorias:**
  1. Ejecuta cada paso al pie de la letra respetando la estructura de archivos y nombres de variables.
  2. NO elimines ni sobrescribas archivos existentes sin confirmar antes.
  3. Toda comunicación con `pyload-ng` debe pasar por el backend de Next.js usando la cabecera `X-API-Key` (nunca desde el cliente).
  4. Maneja fallos de red gracefully: si `pyload` o `db` aún están arrancando, devuelve estados controlados (`online: false`) sin romper la aplicación.

---

## 1. ESTRUCTURA DE DIRECTORIOS DEL PROYECTO
Crea la siguiente estructura en la raíz `f5-ghost-3d/`:

```text
f5-ghost-3d/
├── .env
├── .env.example
├── docker-compose.yml
├── game-assets/
│   ├── dlcs/                 # Volumen compartido: descargas de pyLoad -> public/dlcs de Next.js
│   ├── pyload-config/        # Configuración persistente de pyLoad-ng
│   └── pgdata/               # Persistencia de PostgreSQL
└── web/
    ├── Dockerfile
    ├── next.config.ts
    ├── package.json
    └── src/
        ├── lib/
        │   ├── db.ts         # Pool de conexión PostgreSQL e inicialización de tablas
        │   └── pyload.ts     # Cliente HTTP tipado para pyLoad-ng con X-API-Key
        └── app/
            └── api/
                ├── pyload/
                │   └── route.ts   # GET estado/cola, POST añadir enlace, PATCH pausar/reanudar, DELETE paquete
                ├── assets/
                │   └── route.ts   # GET escaneo de archivos .glb, .ghost.json y .mp3 en DLC_DIR
                └── ghosts/
                    └── route.ts   # GET mejores tiempos/fantasmas por pista, POST guardar nueva vuelta