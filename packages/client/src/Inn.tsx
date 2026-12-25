import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as T from "three";

type View = "hall" | "pool" | "cards" | "ice";
const ink = 0x28192e,
  beam = 0x522138,
  brim = 0x982f39,
  gilt = 0xff9e42;

// A batch of painted timber blocks. Bake the three shades into the cube so
// a distant roof and a single whisker cost the same one instance each.
function joinery() {
  const blocks: { mat: T.Matrix4; color: number }[] = [];
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    r = 0,
  ) {
    const mat = new T.Matrix4()
      .makeRotationZ(r)
      .scale(new T.Vector3(w, h, d))
      .setPosition(x, y, z);
    blocks.push({ mat, color });
    return blocks.length - 1;
  }
  function finish() {
    const shape = new T.BoxGeometry();
    const n = shape.getAttribute("normal");
    const shades = [];
    for (let i = 0; i < n.count; i++) {
      const v =
        n.getY(i) > 0
          ? 1.16
          : n.getY(i) < 0
            ? 0.45
            : n.getX(i) !== 0
              ? 0.66
              : 1;
      shades.push(v, v, v);
    }
    shape.setAttribute("color", new T.Float32BufferAttribute(shades, 3));
    const mesh = new T.InstancedMesh(
      shape,
      new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
      blocks.length,
    );
    blocks.forEach(({ mat, color }, i) => {
      mesh.setMatrixAt(i, mat);
      mesh.setColorAt(i, new T.Color(color));
    });
    return mesh;
  }
  return { box, finish };
}

function cat(coat: number, patch: number, scarf: number) {
  const { box, finish } = joinery();
  const white = 0xffe5bb;
  box(0, 4, 0, 10, 8, 7, coat);
  box(0, 4, 3.6, 6, 7, 1, white);
  box(0, 7, 0, 12, 2, 9, scarf);
  box(0, 6, 4.7, 2, 2, 1, gilt);
  box(0, 13, 0, 14, 10, 9, coat);
  box(0, 13, 0, 16, 6, 8, coat);
  box(0, 12, 4.55, 12, 6, 1, white);
  box(0, 10, 4.55, 10, 4, 1, white);
  const eyes: number[] = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      box(s * (4.5 + i * 0.5), 18 + i, 0, 5 - i, 1, 5, s === 1 ? patch : coat);
      if (i < 3) box(s * (5 + i * 0.5), 18 + i, 2.6, 3 - i, 1, 1, 0xf18070);
    }
    eyes.push(box(s * 4, 13.5, 5.2, 1.5, 2.8, 0.7, ink));
    box(s * 5, 11.6, 5.2, 2, 1, 0.5, 0xfd8b78);
    box(s * 7.6, 11, 4.6, 3, 0.68, 1, beam, s * -0.12);
    box(s * 7.6, 12.8, 4.6, 3, 0.68, 1, beam, s * 0.12);
    box(s, 10.65, 5.2, 1.6, 0.65, 1, beam, s * 0.34);
    box(s * 4, 2, 4, 4, 3, 5, white);
  }
  box(0, 11.7, 5.3, 1.8, 1.1, 1, beam);
  box(4.5, 16.5, 4.6, 5, 3, 0.6, patch);
  box(1, 17, 4.6, 2, 2, 0.6, patch);
  box(-3, 16.5, 4.6, 1, 3, 0.6, patch);
  const mesh = finish();
  let shut = false;
  const eyeMatrix = new T.Matrix4();
  return Object.assign(mesh, {
    blink(closed: boolean) {
      if (shut === closed) return;
      shut = closed;
      for (const index of eyes) {
        mesh.getMatrixAt(index, eyeMatrix);
        eyeMatrix.elements[5] = closed ? 0.54 : 2.8;
        mesh.setMatrixAt(index, eyeMatrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  });
}

function terrace(view: View) {
  const scene = new T.Scene();
  const { box, finish } = joinery();
  let seed = 36;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const sky = new T.Mesh(
    new T.SphereGeometry(95, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 dir;
 void main(){
 vec3 n=normalize(dir); float y=floor(n.y*90.)/90.;
 vec3 c=mix(vec3(1.,.74,.34),vec3(1.,.31,.22),smoothstep(-.09,.11,y));
 c=mix(c,vec3(.24,.12,.3),smoothstep(.09,.35,y));
 float d=length(n.xy-vec2(.26,.03));
 c+=vec3(.48,.45,.16)*exp(-12.*d);
 if(d<.062)c=vec3(1.,.95,.61);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  scene.add(sky);
  // Let the floor fall into shade under the table in the planning view.
  const shade = new T.Mesh(
    new T.PlaneGeometry(40, 40),
    new T.MeshBasicMaterial({
      color: 0x110c21,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  shade.renderOrder = 10;
  shade.rotation.x = -Math.PI / 2;
  scene.add(shade);
  // Layered ridges. The far skyline is made of vertical basalt steps.
  for (let i = 0; i < 3; i++) {
    const z = -48 + i * 12;
    for (let j = -110; j <= 110; j++) {
      const x = j * 0.56;
      const top =
        1 -
        i * 1.35 +
        Math.sin(j * 0.1 + i) * 1.3 +
        Math.sin(j * 0.23) * 0.5 +
        rand() * 0.38 +
        Math.max(0, 7 - Math.abs(j + 28) * 0.38) * (i === 0 ? 1 : 0);
      box(x, top - 10, z, 0.6, 20, 1, [0xd47171, 0x994e68, 0x653958][i] ?? ink);
      if (top > 5) box(x, top - 0.55, z + 0.6, 0.6, 1 + rand(), 0.5, 0xffc198);
    }
  }
  for (let i = 0; i < 40; i++) {
    const x = rand() * 90 - 45,
      y = rand() * 12 + 3;
    box(x, y, -55, 3 + rand() * 10, 0.12 + rand() * 0.34, 1, 0xffb978);
    box(x + 1, y + 0.34, -55, rand() * 4, 0.3, 1, 0xffb978);
  }
  // Village roofs, gold-lit windows and a five-storey bell tower.
  function roof(x: number, y: number, z: number, w: number) {
    for (let i = 0; i < 5; i++)
      box(
        x,
        y + i * w * 0.036,
        z,
        w * (1 - i * 0.14),
        w * 0.04,
        w * (0.65 - i * 0.08),
        i === 0 ? 0x381e39 : 0x56304a,
      );
    for (const s of [-1, 1])
      box(
        x + s * w * 0.46,
        y + 0.12,
        z,
        w * 0.19,
        0.14,
        w * 0.65,
        0x371f37,
        s * 0.24,
      );
    box(x, y - 0.09, z, w * 0.82, 0.12, w * 0.48, 0xf07a42);
  }
  for (let i = -16; i <= 16; i++) {
    const x = i * 1.6,
      y = -0.9 + rand() * 1.7,
      z = -10 - rand() * 8;
    box(x, y - 1, z, 1.7, 2, 1.6, 0x592d49);
    roof(x, y, z, 2.3);
    for (let k = -2; k <= 2; k++)
      if (rand() > 0.24)
        box(x + k * 0.3, y - 0.5, z + 0.85, 0.18, 0.32, 0.1, 0xffb34d);
  }
  for (let i = 0; i < 5; i++) {
    const y = 0.4 + i * 1.02,
      w = 4.6 - i * 0.38;
    box(9, y - 0.48, -18, w * 0.55, 1, w * 0.44, 0x652942);
    for (let j = -2; j <= 2; j++)
      box(
        9 + j * w * 0.1,
        y - 0.48,
        -18 + w * 0.23,
        w * 0.066,
        0.47,
        0.2,
        0xffb54b,
      );
    roof(9, y, -18, w);
  }
  box(9, 5.5, -18, 0.11, 2, 0.11, ink);
  for (let i = 0; i < 5; i++)
    box(9, 5.15 + 0.19 * i, -18, 0.5 - 0.05 * i, 0.09, 0.4, ink);
  // Lacquer floor with streaks of reflected light.
  for (let j = -15; j < 41; j++) {
    const z = j * 0.39;
    for (let i = -5; i < 5; i++) {
      const x = i * 3.7 + (j % 2) * 1.85;
      const glow =
        Math.max(0, 1 - Math.abs(z + 3) / 8) * (0.6 + 0.4 * Math.cos(x * 1.6));
      const color = new T.Color(0x462035).lerp(
        new T.Color(0xbd5037),
        glow * 0.8 + rand() * 0.12,
      );
      box(x, -0.87, z, 3.68, 0.14, 0.376, color.getHex());
      for (let k = 0; k < 4; k++)
        box(
          x + rand() * 2.8 - 1.4,
          -0.798,
          z + rand() * 0.3 - 0.15,
          rand() * 0.85,
          0.004,
          0.018,
          color
            .clone()
            .multiplyScalar(0.55 + rand() * 1.12)
            .getHex(),
        );
    }
  }
  box(0, -1, 0, 40, 0.2, 36, ink);
  for (let i = -60; i <= 60; i++) {
    box(i * 0.24, -0.28, -4, 0.075, 1.05, 0.09, 0x8f2932);
  }
  for (const y of [-0.65, 0.15, 0.31]) box(0, y, -4, 30, 0.105, 0.18, brim);
  box(0, 0.4, -4, 30, 0.09, 0.2, ink);
  box(0, 0.45, -4, 30, 0.022, 0.22, 0xff9854);
  function lantern(x: number, y: number, z: number, s: number) {
    box(x, y + s, z, 0.028, s * 2, 0.03, ink);
    for (let i = -6; i <= 6; i++) {
      const w = s * (0.81 - 0.009 * i * i);
      box(
        x,
        y + i * s * 0.082,
        z,
        w,
        s * 0.084,
        w * 0.78,
        Math.abs(i) === 6 ? ink : i % 2 === 0 ? 0xe23c26 : 0xff6532,
      );
      if (Math.abs(i) < 5)
        box(
          x,
          y + i * s * 0.082,
          z + w * 0.396,
          w * 0.64,
          s * 0.084,
          0.02,
          i % 2 === 0 ? 0xff9933 : 0xffd55a,
        );
    }
    box(x, y - 0.72 * s, z, 0.08 * s, 0.38 * s, 0.1, 0xff792f);
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const x = s * (3 + j * 3);
      box(x, 2.2, -3.85, 0.24, 6, 0.3, beam);
      box(x - s * 0.11, 2.2, -3.68, 0.05, 6, 0.04, 0xce4631);
      for (const y of [-0.42, 0.45, 3.9]) box(x, y, -3.85, 0.34, 0.2, 0.4, ink);
      box(x, 3.88, -3.85, 1.32, 0.21, 0.45, brim);
      box(x, 3.62, -3.85, 0.82, 0.28, 0.42, beam);
      lantern(x - s * 0.5, 3.18, -3.46, 0.79);
    }
    // Maple branches and asymmetric clusters of leaves.
    for (let j = 0; j < 15; j++) {
      const x = s * (9 - j * 0.34),
        y = 2.5 + j * 0.19;
      box(x, y, -5, 0.65, 0.34, 0.6, ink);
      for (let k = 0; k < 36; k++) {
        const xx = x + (rand() - 0.5) * 3,
          yy = y + rand() * 1.55 - 0.25;
        box(
          xx,
          yy,
          -5 + rand(),
          0.15 + rand() * 0.65,
          0.12 + rand() * 0.31,
          0.4,
          [0x6a2038, 0xb72831, 0xe64324, 0xff742b, 0xffad38][
            Math.floor(rand() * 3 + (yy - y))
          ] ?? brim,
        );
      }
    }
  }
  for (let i = -6; i <= 6; i++) {
    const y = (view === "hall" ? 3.12 : 3.96) + 0.06 * i * i;
    box(i * 0.7, y, -4, 0.75, 0.042, 0.05, beam, i * 0.16);
    if (i % 2 === 0 && (view === "hall" || i !== 0))
      lantern(i * 0.7, y - 0.32, -4, 0.42);
  }
  const hall = view === "hall";
  const cats = [
    cat(0xffc24c, 0x9e4224, 0x236472),
    cat(0xffedcb, 0x38263b, 0xd52b23),
    cat(0x68728c, 0x272037, 0xf39635),
  ];
  cats.forEach((c, i) => {
    const x = (i - 1) * (hall ? 4.38 : 3.65);
    c.position.set(x, -0.53, hall ? -1.22 : -2.65);
    c.rotation.y = (1 - i) * 0.29;
    c.scale.setScalar(hall ? 0.097 : i === 1 ? 0.083 : 0.092);
    if (view === "ice" && i !== 1) {
      box(x, 0.19, -2.65, 1.15, 1.32, 1.2, beam);
      box(x, 0.8, -2.65, 1.63, 0.21, 1.45, ink);
      box(x, 0.92, -2.65, 1.55, 0.14, 1.4, brim);
      box(x, 0.63, -2.65, 1.27, 0.05, 1.25, gilt);
    }
    scene.add(c);
  });
  const petals = joinery();
  for (let i = 0; i < 100; i++)
    petals.box(
      rand() * 17 - 8.5,
      rand() * 7,
      -3.2 + rand() * 4,
      0.065,
      0.033,
      0.046,
      rand() > 0.45 ? 0xffbc53 : 0xff6246,
      rand() * 3,
    );
  const fall = petals.finish();
  const more = fall.clone();
  scene.add(more);
  scene.add(fall, finish());
  return { scene, cats, fall, more, sky, shade };
}

export function Inn({ view }: { view: View }) {
  const motion = useMemo(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );
  const { scene, invalidate } = useThree();
  const inn = useMemo(() => terrace(view), [view]);
  const buffer = useMemo(
    () =>
      new T.WebGLRenderTarget(480, 300, {
        minFilter: T.NearestFilter,
        magFilter: T.NearestFilter,
        colorSpace: T.SRGBColorSpace,
      }),
    [],
  );
  const eye = useMemo(() => new T.PerspectiveCamera(36, 1.6, 0.05, 130), []);
  useEffect(() => {
    scene.background = buffer.texture;
    const timer = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : window.setInterval(invalidate, 100);
    return () => {
      clearInterval(timer);
      scene.background = null;
      buffer.dispose();
      inn.scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          o.material.dispose();
          if (o instanceof T.InstancedMesh) o.dispose();
        }
      });
    };
  }, [buffer, inn, scene, invalidate]);
  const last = useMemo(() => ({ stamp: -1, framing: "" }), []);
  useFrame(({ gl, size, camera, clock }) => {
    const aspect = size.width / size.height;
    buffer.setSize(Math.round(size.width / 3), Math.round(size.height / 3));
    eye.aspect = aspect;
    eye.fov =
      (2 * Math.atan((1.6 * Math.tan(Math.PI / 10)) / aspect) * 180) / Math.PI;
    eye.position.set(0, 3.4, 11);
    eye.lookAt(0, 1.2, 0);
    if (view !== "hall") {
      const pitch = Math.asin(
        T.MathUtils.clamp(-camera.getWorldDirection(new T.Vector3()).y, 0, 1),
      );
      const overhead = T.MathUtils.smoothstep(pitch, 0.55, 1.56);
      inn.shade.material.opacity = overhead * 0.8;
      eye.position.set(
        0,
        view === "pool" ? 1.6 + overhead * 6 : 2.52 + overhead * 5,
        view === "pool" ? 6 : 8,
      );
      // Compress the perspective of the stage like a side-scrolling arcade.
      // Slight parallax is enough behind the follow camera. Snap the pan to
      // the same screen grid as the lamps, especially when fine aiming.
      const dir = camera.getWorldDirection(new T.Vector3());
      const pan =
        view === "pool" ? dir.z * 1.5 : view === "cards" ? dir.x * 1.8 : 0;
      eye.position.x = Math.round(pan * 24) / 24;
      eye.rotation.x = -(view === "pool" ? 0.059 : 0.145) - overhead * 1.36;
      eye.fov = 42;
    }
    eye.updateProjectionMatrix();
    inn.sky.position.copy(eye.position);
    const t = motion ? Math.floor(clock.elapsedTime * 10) / 10 : 0;
    const framing = [
      eye.fov,
      aspect,
      eye.rotation.x,
      eye.position.x,
      size.width,
      size.height,
    ].join(",");
    if (last.stamp === t && framing === last.framing) return;
    last.stamp = t;
    last.framing = framing;
    inn.cats.forEach((c, i) => {
      c.position.y =
        (view === "pool"
          ? 1.63
          : view === "hall"
            ? -0.4
            : view === "ice"
              ? 0.93
              : 2.14) +
        Math.round(2 * Math.sin(t * 2 + i)) * 0.017;
      c.blink(motion && (t + i * 1.35) % 4.3 < 0.18);
      c.visible = view === "hall" || (view === "ice" ? i !== 1 : i === 1);
      if (view === "pool")
        c.position.y -=
          3 * T.MathUtils.smoothstep(-eye.rotation.x, 0.059, 0.33);
    });
    inn.shade.visible = inn.shade.material.opacity > 0;
    inn.fall.position.set(0.48 * Math.sin(t), (-t * 0.34) % 7, 0);
    inn.more.position.copy(inn.fall.position);
    inn.more.position.y += 7;
    gl.setRenderTarget(buffer);
    gl.render(inn.scene, eye);
    gl.setRenderTarget(null);
  });
  return null;
}
