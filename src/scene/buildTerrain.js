import * as THREE from 'three';

/**
 * Builds the 5.2 km x 5.2 km real-world DEM Andean terrain of Celendín valley
 * with blended high-res Esri World Imagery satellite textures (sat_center + sat_valley).
 */
export function buildTerrain(scene, getHeight, satCenterTex, satValleyTex, satMeta) {
  const size = 5200;
  const segs = 170;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, getHeight(x, z));
  }
  geo.computeVertexNormals();

  const { satCenterBounds: cb, satValleyBounds: vb } = satMeta;

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0.02,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSatCenter = { value: satCenterTex };
    shader.uniforms.uSatValley = { value: satValleyTex };
    shader.uniforms.uCenterBounds = { value: new THREE.Vector4(cb.minX, cb.maxX, cb.minZ, cb.maxZ) };
    shader.uniforms.uValleyBounds = { value: new THREE.Vector4(vb.minX, vb.maxX, vb.minZ, vb.maxZ) };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vWorldPosXZ;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vWorldPosXZ = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform sampler2D uSatCenter;
         uniform sampler2D uSatValley;
         uniform vec4 uCenterBounds;
         uniform vec4 uValleyBounds;
         varying vec3 vWorldPosXZ;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
         float wx = vWorldPosXZ.x;
         float wz = vWorldPosXZ.z;
         float wy = vWorldPosXZ.y;

         // Procedural Andean hillside fallback beyond satellite valley bounds
         float noise1 = sin(wx * 0.013) * cos(wz * 0.015) * 0.5 + 0.5;
         float noise2 = sin(wx * 0.047 + wz * 0.031) * 0.5 + 0.5;
         vec3 hillGreen = vec3(0.26, 0.34, 0.21);
         vec3 hillBrown = vec3(0.39, 0.34, 0.25);
         vec3 hillRock  = vec3(0.44, 0.42, 0.38);
         vec3 procCol = mix(hillGreen, hillBrown, clamp((wy - 30.0) / 280.0 + noise1 * 0.35, 0.0, 1.0));
         procCol = mix(procCol, hillRock, smoothstep(220.0, 460.0, wy) * noise2 * 0.65);

         // Sample valley satellite (z=15)
         vec2 uvV = vec2(
           (wx - uValleyBounds.x) / (uValleyBounds.y - uValleyBounds.x),
           1.0 - (wz - uValleyBounds.z) / (uValleyBounds.w - uValleyBounds.z)
         );
         float inV = smoothstep(0.0, 0.04, uvV.x) * smoothstep(1.0, 0.96, uvV.x) *
                     smoothstep(0.0, 0.04, uvV.y) * smoothstep(1.0, 0.96, uvV.y);
         vec3 satV = texture2D(uSatValley, clamp(uvV, 0.002, 0.998)).rgb;
         vec3 finalCol = mix(procCol, satV, inV);

         // Blend crisp center satellite (z=17) inside urban bounds
         vec2 uvC = vec2(
           (wx - uCenterBounds.x) / (uCenterBounds.y - uCenterBounds.x),
           1.0 - (wz - uCenterBounds.z) / (uCenterBounds.w - uCenterBounds.z)
         );
         float inC = smoothstep(0.0, 0.05, uvC.x) * smoothstep(1.0, 0.95, uvC.x) *
                     smoothstep(0.0, 0.05, uvC.y) * smoothstep(1.0, 0.95, uvC.y);
         vec3 satC = texture2D(uSatCenter, clamp(uvC, 0.002, 0.998)).rgb;
         finalCol = mix(finalCol, satC, inC);

         // Slightly mute bright white rooftops in hero center where 3D roads/plaza sit
         diffuseColor.rgb *= finalCol;`
      );
  };

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'AndeanTerrain';
  scene.add(mesh);
  return mesh;
}
