import { InstancedBufferAttribute, type BufferGeometry, type MeshStandardMaterial } from "three";

export function createOpacityGeometry<T extends BufferGeometry>(geometry: T, count: number) {
  const clone = geometry.clone();
  const opacity = new Float32Array(count);
  clone.setAttribute("instanceOpacity", new InstancedBufferAttribute(opacity, 1));
  return { geometry: clone, opacity };
}

export function enableInstanceOpacity(material: MeshStandardMaterial): void {
  material.transparent = true;
  material.depthWrite = false;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float instanceOpacity;\nvarying float vInstanceOpacity;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvInstanceOpacity = instanceOpacity;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vInstanceOpacity;")
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.a *= vInstanceOpacity;",
      );
  };
  material.customProgramCacheKey = () => "instance-opacity-v1";
  material.needsUpdate = true;
}
