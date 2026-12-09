import {
  CanvasTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  Texture,
} from "three";

/**
 * Generador de Texturas Procedurales PBR en memoria para F5 Ghost 3D.
 * Cero dependencias externas, cero consumo de ancho de banda y cero leaks.
 * Utiliza Canvas 2D offscreen con filtrado mipmapping de alta calidad.
 */

// Cache persistente de texturas para evitar re-creación
const textureCache = new Map<string, Texture>();

function setupTexture(texture: CanvasTexture, repeatX = 1, repeatY = 1): CanvasTexture {
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/**
 * 1. Textura de Asfalto Húmedo / Cyber (Difuso, Rugosidad y Micro-relieve)
 */
export function getWetAsphaltTextures(): {
  map: CanvasTexture;
  roughnessMap: CanvasTexture;
  bumpMap: CanvasTexture;
} {
  const key = "wet_asphalt";
  if (textureCache.has(`${key}_diff`)) {
    return {
      map: textureCache.get(`${key}_diff`) as CanvasTexture,
      roughnessMap: textureCache.get(`${key}_rough`) as CanvasTexture,
      bumpMap: textureCache.get(`${key}_bump`) as CanvasTexture,
    };
  }

  const size = 512;

  // --- 1. Mapa de Color Difuso (Asfalto oscuro con grava y desgaste) ---
  const diffCanvas = document.createElement("canvas");
  diffCanvas.width = size;
  diffCanvas.height = size;
  const diffCtx = diffCanvas.getContext("2d");
  if (diffCtx) {
    // Base oscura de asfalto
    diffCtx.fillStyle = "#0c1322";
    diffCtx.fillRect(0, 0, size, size);

    // Ruido fino de grano/árido
    const imgData = diffCtx.getImageData(0, 0, size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const grain = (Math.random() - 0.5) * 24;
      data[i] = Math.max(0, Math.min(255, data[i] + grain));
      data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + grain * 1.1));
      data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + grain * 1.3));
    }
    diffCtx.putImageData(imgData, 0, 0);

    // Huellas de neumáticos sutiles y manchas de hidrocarburo
    diffCtx.fillStyle = "rgba(4, 7, 14, 0.45)";
    for (let i = 0; i < 6; i++) {
      const y = Math.random() * size;
      diffCtx.fillRect(0, y, size, 8 + Math.random() * 16);
    }
  }

  // --- 2. Mapa de Rugosidad (Zonas de charcos con baja rugosidad ~0.08 y zonas secas ~0.75) ---
  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const roughCtx = roughCanvas.getContext("2d");
  if (roughCtx) {
    // Asfalto seco general
    roughCtx.fillStyle = "rgb(180, 180, 180)"; // ~0.7 rugosidad
    roughCtx.fillRect(0, 0, size, size);

    // Charcos de agua reflectante (baja rugosidad -> oscuro en roughnessMap)
    for (let i = 0; i < 18; i++) {
      const cx = Math.random() * size;
      const cy = Math.random() * size;
      const radX = 30 + Math.random() * 70;
      const radY = 20 + Math.random() * 40;
      const angle = Math.random() * Math.PI;

      const grad = roughCtx.createRadialGradient(cx, cy, 5, cx, cy, radX);
      grad.addColorStop(0, "rgb(15, 15, 15)"); // Casi espejo (charco liso)
      grad.addColorStop(0.6, "rgb(45, 45, 45)");
      grad.addColorStop(1, "rgba(180, 180, 180, 0)");

      roughCtx.save();
      roughCtx.translate(cx, cy);
      roughCtx.rotate(angle);
      roughCtx.scale(1, radY / radX);
      roughCtx.fillStyle = grad;
      roughCtx.beginPath();
      roughCtx.arc(0, 0, radX, 0, Math.PI * 2);
      roughCtx.fill();
      roughCtx.restore();
    }
  }

  // --- 3. Mapa de Relieve / Bump (Textura de granulado áspero) ---
  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bumpCtx = bumpCanvas.getContext("2d");
  if (bumpCtx) {
    bumpCtx.fillStyle = "rgb(128, 128, 128)";
    bumpCtx.fillRect(0, 0, 256, 256);
    const imgData = bumpCtx.getImageData(0, 0, 256, 256);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const bump = (Math.random() - 0.5) * 55;
      const val = Math.max(0, Math.min(255, 128 + bump));
      data[i] = val;
      data[i + 1] = val;
      data[i + 2] = val;
    }
    bumpCtx.putImageData(imgData, 0, 0);
  }

  const diffTex = setupTexture(new CanvasTexture(diffCanvas), 4, 32);
  const roughTex = setupTexture(new CanvasTexture(roughCanvas), 4, 32);
  const bumpTex = setupTexture(new CanvasTexture(bumpCanvas), 12, 96);

  textureCache.set(`${key}_diff`, diffTex);
  textureCache.set(`${key}_rough`, roughTex);
  textureCache.set(`${key}_bump`, bumpTex);

  return { map: diffTex, roughnessMap: roughTex, bumpMap: bumpTex };
}

/**
 * 2. Textura de Asfalto Técnico de Competición
 */
export function getTechnicalTrackTextures(): {
  map: CanvasTexture;
  roughnessMap: CanvasTexture;
  bumpMap: CanvasTexture;
} {
  const key = "tech_asphalt";
  if (textureCache.has(`${key}_diff`)) {
    return {
      map: textureCache.get(`${key}_diff`) as CanvasTexture,
      roughnessMap: textureCache.get(`${key}_rough`) as CanvasTexture,
      bumpMap: textureCache.get(`${key}_bump`) as CanvasTexture,
    };
  }

  const size = 512;
  const diffCanvas = document.createElement("canvas");
  diffCanvas.width = size;
  diffCanvas.height = size;
  const diffCtx = diffCanvas.getContext("2d");
  if (diffCtx) {
    diffCtx.fillStyle = "#1e2430";
    diffCtx.fillRect(0, 0, size, size);

    // Trazada de neumáticos gomosa oscura en el centro
    const grad = diffCtx.createLinearGradient(0, 0, size, 0);
    grad.addColorStop(0, "rgba(20, 24, 33, 0.2)");
    grad.addColorStop(0.3, "rgba(10, 12, 18, 0.75)"); // Goma en rodadura izquierda
    grad.addColorStop(0.5, "rgba(28, 34, 46, 0.2)"); // Centro menos pisado
    grad.addColorStop(0.7, "rgba(10, 12, 18, 0.75)"); // Goma en rodadura derecha
    grad.addColorStop(1, "rgba(20, 24, 33, 0.2)");
    diffCtx.fillStyle = grad;
    diffCtx.fillRect(0, 0, size, size);

    // Micro-grano
    const imgData = diffCtx.getImageData(0, 0, size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const grain = (Math.random() - 0.5) * 18;
      data[i] = Math.max(0, Math.min(255, data[i] + grain));
      data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + grain));
      data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + grain));
    }
    diffCtx.putImageData(imgData, 0, 0);
  }

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const roughCtx = roughCanvas.getContext("2d");
  if (roughCtx) {
    roughCtx.fillStyle = "rgb(205, 205, 205)"; // Asfalto técnico seco (~0.8)
    roughCtx.fillRect(0, 0, 256, 256);
    // Huella de caucho pulido tiene menor rugosidad (~0.5)
    const grad = roughCtx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, "rgba(0, 0, 0, 0)");
    grad.addColorStop(0.3, "rgba(60, 60, 60, 0.5)");
    grad.addColorStop(0.5, "rgba(0, 0, 0, 0)");
    grad.addColorStop(0.7, "rgba(60, 60, 60, 0.5)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    roughCtx.fillStyle = grad;
    roughCtx.fillRect(0, 0, 256, 256);
  }

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bumpCtx = bumpCanvas.getContext("2d");
  if (bumpCtx) {
    bumpCtx.fillStyle = "rgb(128, 128, 128)";
    bumpCtx.fillRect(0, 0, 256, 256);
    const imgData = bumpCtx.getImageData(0, 0, 256, 256);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const bump = (Math.random() - 0.5) * 40;
      const val = Math.max(0, Math.min(255, 128 + bump));
      data[i] = val;
      data[i + 1] = val;
      data[i + 2] = val;
    }
    bumpCtx.putImageData(imgData, 0, 0);
  }

  const diffTex = setupTexture(new CanvasTexture(diffCanvas), 4, 30);
  const roughTex = setupTexture(new CanvasTexture(roughCanvas), 4, 30);
  const bumpTex = setupTexture(new CanvasTexture(bumpCanvas), 12, 90);

  textureCache.set(`${key}_diff`, diffTex);
  textureCache.set(`${key}_rough`, roughTex);
  textureCache.set(`${key}_bump`, bumpTex);

  return { map: diffTex, roughnessMap: roughTex, bumpMap: bumpTex };
}

/**
 * 3. Textura de Pianos Bicolores Texturizados (Curbs de carreras)
 */
export function getCurbTextures(colorA = "#ef4444", colorB = "#f8fafc"): CanvasTexture {
  const key = `curb_${colorA}_${colorB}`;
  if (textureCache.has(key)) return textureCache.get(key) as CanvasTexture;

  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Franja A
    ctx.fillStyle = colorA;
    ctx.fillRect(0, 0, 128, 128);
    // Franja B
    ctx.fillStyle = colorB;
    ctx.fillRect(0, 128, 128, 128);

    // Textura estriada y biselada en 3D
    for (let y = 0; y < 256; y += 16) {
      ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
      ctx.fillRect(0, y, 128, 3);
      ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
      ctx.fillRect(0, y + 3, 128, 3);
    }

    // Micrograno de hormigón
    const imgData = ctx.getImageData(0, 0, 128, 256);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const grain = (Math.random() - 0.5) * 20;
      data[i] = Math.max(0, Math.min(255, data[i] + grain));
      data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + grain));
      data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + grain));
    }
    ctx.putImageData(imgData, 0, 0);
  }

  const texture = setupTexture(new CanvasTexture(canvas), 1, 32);
  textureCache.set(key, texture);
  return texture;
}

/**
 * 4. Textura de Fibra de Carbono Automotriz (2x2 Twill Weave)
 */
export function getCarbonFiberTexture(): CanvasTexture {
  const key = "carbon_fiber";
  if (textureCache.has(key)) return textureCache.get(key) as CanvasTexture;

  const canvas = document.createElement("canvas");
  const s = 64;
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#111418";
    ctx.fillRect(0, 0, s, s);

    const step = 8;
    for (let y = 0; y < s; y += step) {
      for (let x = 0; x < s; x += step) {
        const isDiagonal = ((x / step) + (y / step)) % 2 === 0;
        ctx.fillStyle = isDiagonal ? "#232a35" : "#14171d";
        ctx.fillRect(x, y, step, step);

        // Hilos reflectantes
        ctx.fillStyle = isDiagonal ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.25)";
        ctx.fillRect(x, y, step, 2);
        ctx.fillRect(x, y, 2, step);
      }
    }
  }

  const texture = setupTexture(new CanvasTexture(canvas), 8, 8);
  textureCache.set(key, texture);
  return texture;
}

/**
 * 5. Textura de Flechas Chevron Neón Animadas para Rampas y Boost Pads
 */
export function getChevronArrowTexture(color = "#22d3ee"): CanvasTexture {
  const key = `chevron_${color}`;
  if (textureCache.has(key)) return textureCache.get(key) as CanvasTexture;

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "rgba(4, 10, 24, 0.75)";
    ctx.fillRect(0, 0, 256, 512);

    // 4 flechas chevron consecutivas
    const arrowCount = 4;
    const arrowSpacing = 512 / arrowCount;

    for (let i = 0; i < arrowCount; i++) {
      const cy = i * arrowSpacing + arrowSpacing * 0.5;

      ctx.save();
      ctx.beginPath();
      // Dibujar flecha chevron hacia arriba
      ctx.moveTo(128, cy - 35);
      ctx.lineTo(230, cy + 25);
      ctx.lineTo(200, cy + 45);
      ctx.lineTo(128, cy + 5);
      ctx.lineTo(56, cy + 45);
      ctx.lineTo(26, cy + 25);
      ctx.closePath();

      // Relleno degradado neón
      const grad = ctx.createLinearGradient(0, cy - 35, 0, cy + 45);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.4, color);
      grad.addColorStop(1, "rgba(0, 0, 0, 0.2)");
      ctx.fillStyle = grad;
      ctx.fill();

      // Borde resplandeciente
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
      ctx.restore();
    }
  }

  const texture = setupTexture(new CanvasTexture(canvas), 1, 1);
  textureCache.set(key, texture);
  return texture;
}

/**
 * 6. Textura de Fachadas de Megaestructuras y Rascacielos Futuristas
 */
export function getBuildingFacadeTexture(): CanvasTexture {
  const key = "building_facade";
  if (textureCache.has(key)) return textureCache.get(key) as CanvasTexture;

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Fondo de torre de aleación oscura
    ctx.fillStyle = "#090d16";
    ctx.fillRect(0, 0, 256, 512);

    // Retícula de paneles estructurales
    ctx.strokeStyle = "#162033";
    ctx.lineWidth = 2;
    for (let x = 0; x < 256; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }

    // Ventanas iluminadas con colores cyberpunk (Cian, Magenta, Ámbar, Blanco)
    const colors = ["#22d3ee", "#e879f9", "#f59e0b", "#f8fafc", "#38bdf8"];
    const rows = 32;
    const cols = 8;
    const colW = 256 / cols;
    const rowH = 512 / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // Probabilidad de ventana encendida: ~40%
        if (Math.random() < 0.42) {
          const winColor = colors[Math.floor(Math.random() * colors.length)];
          const brightness = 0.5 + Math.random() * 0.5;

          ctx.fillStyle = winColor;
          ctx.globalAlpha = brightness;
          ctx.fillRect(c * colW + 4, r * rowH + 3, colW - 8, rowH - 6);
        }
      }
    }
    ctx.globalAlpha = 1.0;

    // Franjas de iluminación perimetral vertical (acento neón continuo)
    ctx.fillStyle = "#22d3ee";
    ctx.fillRect(0, 0, 4, 512);
    ctx.fillRect(252, 0, 4, 512);
  }

  const texture = setupTexture(new CanvasTexture(canvas), 1, 4);
  textureCache.set(key, texture);
  return texture;
}

/**
 * 7. Textura de Suelo de Showroom Automotriz (Hormigón pulido / Espejo oscuro con rejilla técnica)
 */
export function getShowroomFloorTexture(): {
  map: CanvasTexture;
  roughnessMap: CanvasTexture;
  bumpMap: CanvasTexture;
} {
  const key = "showroom_floor";
  if (textureCache.has(`${key}_diff`)) {
    return {
      map: textureCache.get(`${key}_diff`) as CanvasTexture,
      roughnessMap: textureCache.get(`${key}_rough`) as CanvasTexture,
      bumpMap: textureCache.get(`${key}_bump`) as CanvasTexture,
    };
  }

  const size = 512;
  const diffCanvas = document.createElement("canvas");
  diffCanvas.width = size;
  diffCanvas.height = size;
  const diffCtx = diffCanvas.getContext("2d");
  if (diffCtx) {
    diffCtx.fillStyle = "#070b14";
    diffCtx.fillRect(0, 0, size, size);

    // Losas hexagonales / cuadradas de estudio automotriz de 64x64
    diffCtx.strokeStyle = "#10192e";
    diffCtx.lineWidth = 2;
    for (let x = 0; x <= size; x += 64) {
      diffCtx.beginPath();
      diffCtx.moveTo(x, 0);
      diffCtx.lineTo(x, size);
      diffCtx.stroke();
    }
    for (let y = 0; y <= size; y += 64) {
      diffCtx.beginPath();
      diffCtx.moveTo(0, y);
      diffCtx.lineTo(size, y);
      diffCtx.stroke();
    }

    // Micrograno pulido
    const imgData = diffCtx.getImageData(0, 0, size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const g = (Math.random() - 0.5) * 8;
      data[i] = Math.max(0, Math.min(255, data[i] + g));
      data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + g));
      data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + g * 1.5));
    }
    diffCtx.putImageData(imgData, 0, 0);
  }

  // Mapa de rugosidad: suelo pulido muy reflectante (~0.12) con juntas menos reflectantes (~0.6)
  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const roughCtx = roughCanvas.getContext("2d");
  if (roughCtx) {
    roughCtx.fillStyle = "rgb(32, 32, 32)"; // Muy reflectante
    roughCtx.fillRect(0, 0, size, size);

    // Juntas entre losas
    roughCtx.strokeStyle = "rgb(150, 150, 150)";
    roughCtx.lineWidth = 3;
    for (let x = 0; x <= size; x += 64) {
      roughCtx.beginPath();
      roughCtx.moveTo(x, 0);
      roughCtx.lineTo(x, size);
      roughCtx.stroke();
    }
    for (let y = 0; y <= size; y += 64) {
      roughCtx.beginPath();
      roughCtx.moveTo(0, y);
      roughCtx.lineTo(size, y);
      roughCtx.stroke();
    }
  }

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bumpCtx = bumpCanvas.getContext("2d");
  if (bumpCtx) {
    bumpCtx.fillStyle = "rgb(128, 128, 128)";
    bumpCtx.fillRect(0, 0, 256, 256);
    bumpCtx.strokeStyle = "rgb(80, 80, 80)";
    bumpCtx.lineWidth = 2;
    for (let x = 0; x <= 256; x += 32) {
      bumpCtx.beginPath();
      bumpCtx.moveTo(x, 0);
      bumpCtx.lineTo(x, 256);
      bumpCtx.stroke();
    }
    for (let y = 0; y <= 256; y += 32) {
      bumpCtx.beginPath();
      bumpCtx.moveTo(0, y);
      bumpCtx.lineTo(256, y);
      bumpCtx.stroke();
    }
  }

  const diffTex = setupTexture(new CanvasTexture(diffCanvas), 8, 8);
  const roughTex = setupTexture(new CanvasTexture(roughCanvas), 8, 8);
  const bumpTex = setupTexture(new CanvasTexture(bumpCanvas), 8, 8);

  textureCache.set(`${key}_diff`, diffTex);
  textureCache.set(`${key}_rough`, roughTex);
  textureCache.set(`${key}_bump`, bumpTex);

  return { map: diffTex, roughnessMap: roughTex, bumpMap: bumpTex };
}

/**
 * 8. Textura de Franjas de Precaución Industriales (Hazard Stripes negro / amarillo de alta visibilidad)
 */
export function getHazardTexture(): CanvasTexture {
  const key = "hazard_stripes";
  if (textureCache.has(key)) return textureCache.get(key) as CanvasTexture;

  const canvas = document.createElement("canvas");
  const size = 256;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Fondo negro carbón
    ctx.fillStyle = "#0c111c";
    ctx.fillRect(0, 0, size, size);

    // Franjas diagonales a 45 grados en amarillo ámbar de alta visibilidad
    ctx.fillStyle = "#eab308";
    const stripeWidth = 28;
    for (let x = -size; x < size * 2; x += stripeWidth * 2) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + stripeWidth, 0);
      ctx.lineTo(x + stripeWidth + size, size);
      ctx.lineTo(x + size, size);
      ctx.closePath();
      ctx.fill();
    }

    // Micro-grano industrial y bisel
    ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
    ctx.fillRect(0, 0, size, 4);
    ctx.fillRect(0, size - 4, size, 4);
  }

  const texture = setupTexture(new CanvasTexture(canvas), 2, 2);
  textureCache.set(key, texture);
  return texture;
}

/**
 * 9. Textura de Bandera de Meta / Cuadros de Competición
 */
export function getFinishGridTexture(): CanvasTexture {
  const key = "finish_grid";
  if (textureCache.has(key)) return textureCache.get(key) as CanvasTexture;

  const canvas = document.createElement("canvas");
  const size = 256;
  canvas.width = size;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const checkW = 32;
    const checkH = 32;
    for (let y = 0; y < 64; y += checkH) {
      for (let x = 0; x < size; x += checkW) {
        const isWhite = ((x / checkW) + (y / checkH)) % 2 === 0;
        ctx.fillStyle = isWhite ? "#f8fafc" : "#090d16";
        ctx.fillRect(x, y, checkW, checkH);
      }
    }
    // Acento neón cian en los bordes
    ctx.fillStyle = "#22d3ee";
    ctx.fillRect(0, 0, size, 3);
    ctx.fillRect(0, 61, size, 3);
  }

  const texture = setupTexture(new CanvasTexture(canvas), 1, 1);
  textureCache.set(key, texture);
  return texture;
}

/**
 * 10. Textura Procedural para Haz de Luz de Faro Delantero (Gradiente Radial Suave Elíptico)
 */
export function getHeadlightBeamTexture(): CanvasTexture {
  const key = "headlight_beam";
  if (textureCache.has(key)) return textureCache.get(key) as CanvasTexture;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);

    // Gradiente radial extendido elíptico orientado hacia adelante
    const grad = ctx.createRadialGradient(256, 440, 10, 256, 256, 260);
    grad.addColorStop(0, "rgba(224, 242, 254, 0.75)"); // Blanco azulado intenso en el origen
    grad.addColorStop(0.25, "rgba(56, 189, 248, 0.45)"); // Cian luminoso
    grad.addColorStop(0.65, "rgba(14, 165, 233, 0.18)"); // Difuminado
    grad.addColorStop(1, "rgba(14, 165, 233, 0.0)"); // Transparente total en los bordes

    ctx.fillStyle = grad;
    ctx.beginPath();
    // Forma trapezoidal / abanico redondeado proyectado hacia adelante
    ctx.moveTo(210, 480);
    ctx.quadraticCurveTo(120, 240, 40, 40);
    ctx.quadraticCurveTo(256, 10, 472, 40);
    ctx.quadraticCurveTo(392, 240, 302, 480);
    ctx.closePath();
    ctx.fill();
  }

  const texture = setupTexture(new CanvasTexture(canvas), 1, 1);
  textureCache.set(key, texture);
  return texture;
}

/**
 * 11. Textura Procedural de Cartel / Pantalla Holográfica Futurista Animable
 */
export function getHologramAdTexture(variant: "cyan" | "fuchsia" | "amber" = "cyan"): CanvasTexture {
  const key = `hologram_ad_${variant}`;
  if (textureCache.has(key)) return textureCache.get(key) as CanvasTexture;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#030712";
    ctx.fillRect(0, 0, 512, 256);

    const primaryColor = variant === "cyan" ? "#06b6d4" : variant === "fuchsia" ? "#d946ef" : "#f59e0b";
    const accentColor = variant === "cyan" ? "#67e8f9" : variant === "fuchsia" ? "#f472b6" : "#fcd34d";

    // Scanlines de pantalla holográfica
    ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
    for (let y = 0; y < 256; y += 4) {
      ctx.fillRect(0, y, 512, 2);
    }

    // Borde brillante
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 244);

    // Texto y gráficos
    ctx.fillStyle = accentColor;
    ctx.font = "bold 34px sans-serif";
    ctx.letterSpacing = "4px";
    ctx.fillText("F5 CYBER MATRIX", 36, 75);

    ctx.font = "18px monospace";
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("HIGH SPEED SECTOR // BOOST ACTIVE", 38, 115);

    // Ecualizador de ondas / gráfica
    for (let i = 0; i < 28; i++) {
      const h = 20 + Math.sin(i * 0.7) * 35 + Math.cos(i * 1.3) * 20;
      ctx.fillStyle = i % 2 === 0 ? primaryColor : accentColor;
      ctx.fillRect(40 + i * 15, 220 - h, 10, h);
    }
  }

  const texture = setupTexture(new CanvasTexture(canvas), 1, 1);
  textureCache.set(key, texture);
  return texture;
}

export function createSoftGlowTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  const size = 128;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.22, "rgba(255,255,255,0.72)");
    grad.addColorStop(0.55, "rgba(255,255,255,0.2)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new CanvasTexture(canvas);
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Limpieza general de texturas al desmontar la app si fuese necesario.
 */
export function disposeProceduralTextures(): void {
  for (const [, texture] of textureCache) {
    texture.dispose();
  }
  textureCache.clear();
}
