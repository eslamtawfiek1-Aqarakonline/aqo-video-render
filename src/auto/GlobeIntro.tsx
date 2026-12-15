// "Globe" opening: space -> Earth turns to Egypt -> Egypt lights up -> dive to Sadat City -> fade into the city map.
// Earth texture is a stylised map drawn from Natural Earth (scripts/intro/build_globe.py), not satellite imagery.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import {AbsoluteFill, useCurrentFrame, staticFile, delayRender, continueRender, Easing} from 'remotion';
import {clamp} from './timelineAuto';
import {radialTexture} from '../textures';

const SADAT = {lat: 30.42, lon: 30.52}, EGYPT = {lat: 26.6, lon: 30.2};
// same mapping as THREE.SphereGeometry + an equirectangular texture
const onGlobe = (lat: number, lon: number, r = 1) => {
  const phi = THREE.MathUtils.degToRad(lon + 180), th = THREE.MathUtils.degToRad(90 - lat);
  return new THREE.Vector3(-r * Math.cos(phi) * Math.sin(th), r * Math.cos(th), r * Math.sin(phi) * Math.sin(th));
};
function tex(name: string) {
  const h = delayRender('globe ' + name);
  const t = new THREE.TextureLoader().load(staticFile(name), () => continueRender(h), undefined, () => continueRender(h));
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const earth = tex('globe/earth.jpg'), egypt = tex('globe/egypt.png');

const Globe: React.FC = () => {
  const f = useCurrentFrame();
  const {camera} = useThree();
  const stars = useMemo(() => {
    const p = new Float32Array(3000 * 3);
    for (let i = 0; i < 3000; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(40 + Math.random() * 20); p.set([v.x, v.y, v.z], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); return g;
  }, []);
  const glow = useMemo(() => radialTexture('rgba(255,210,90,1)', 'rgba(255,150,0,0)'), []);
  const atm = useMemo(() => new THREE.ShaderMaterial({transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN; void main(){vN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'varying vec3 vN; void main(){ float k=pow(0.75-dot(vN,vec3(0.0,0.0,1.0)),3.0); gl_FragColor=vec4(0.35,0.6,1.0,1.0)*k*1.4;}'}), []);
  // camera: far view slowly turning toward Egypt, then a smooth dive onto Sadat City
  const e = onGlobe(EGYPT.lat, EGYPT.lon).normalize(), s = onGlobe(SADAT.lat, SADAT.lon).normalize();
  const turn = clamp(f, 0, 60, Easing.inOut(Easing.cubic));
  const start = e.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -1.1).add(new THREE.Vector3(0, -0.25, 0)).normalize();
  const dir0 = start.clone().lerp(e, turn).normalize();
  const dive = clamp(f, 70, 150, Easing.in(Easing.cubic));
  const dir = dir0.clone().lerp(s, clamp(f, 60, 120, Easing.inOut(Easing.cubic))).normalize();
  const dist = THREE.MathUtils.lerp(THREE.MathUtils.lerp(4.2, 2.0, turn), 1.03, dive);
  camera.position.copy(dir.clone().multiplyScalar(dist));
  camera.up.set(0, 1, 0); camera.lookAt(0, 0, 0);
  const cam = camera as THREE.PerspectiveCamera; cam.near = 0.005; cam.far = 200; cam.updateProjectionMatrix();
  const eg = clamp(f, 45, 70);
  const pin = clamp(f, 85, 100, Easing.out(Easing.back(2)));
  const pulse = (f % 24) / 24;
  const sp = onGlobe(SADAT.lat, SADAT.lon, 1.004);
  return <>
    <ambientLight intensity={0.25}/>
    <directionalLight position={[dir.x * 5 + 2, dir.y * 5 + 3, dir.z * 5]} intensity={2.2}/>
    <points geometry={stars}><pointsMaterial size={0.08} color="#cfe0ff" transparent opacity={0.8}/></points>
    <mesh><sphereGeometry args={[1, 128, 64]}/><meshStandardMaterial map={earth} roughness={0.9} emissive="#0b1a33" emissiveIntensity={0.35}/></mesh>
    <mesh scale={1.0015}><sphereGeometry args={[1, 128, 64]}/><meshBasicMaterial map={egypt} transparent opacity={eg} depthWrite={false} toneMapped={false}/></mesh>
    <mesh scale={1.12}><sphereGeometry args={[1, 64, 32]}/><primitive object={atm} attach="material"/></mesh>
    {pin > 0.001 && <group position={sp}>
      <sprite scale={[0.05 * pin, 0.05 * pin, 1]}><spriteMaterial map={glow} transparent depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending}/></sprite>
      <sprite scale={[0.012 + 0.05 * pulse, 0.012 + 0.05 * pulse, 1]}><spriteMaterial map={glow} transparent opacity={1 - pulse} depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending}/></sprite>
    </group>}
  </>;
};

const Label: React.FC<{a: number; b: number; text: string; sub?: string}> = ({a, b, text, sub}) => {
  const f = useCurrentFrame(); if (f < a || f > b) return null;
  const i = clamp(f, a, a + 14, Easing.out(Easing.cubic)), o = 1 - clamp(f, b - 12, b);
  return <div style={{position: 'absolute', top: 260, width: '100%', textAlign: 'center', direction: 'rtl', fontFamily: 'Cairo', opacity: Math.min(i, o), transform: `translateY(${(1 - i) * 40}px)`}}>
    <div style={{fontWeight: 900, fontSize: 120, color: '#fff', textShadow: '0 6px 40px rgba(0,0,0,0.7)', filter: `blur(${(1 - i) * 8}px)`}}>{text}</div>
    {sub && <div style={{fontWeight: 700, fontSize: 46, color: '#ffc83d', textShadow: '0 3px 14px rgba(0,0,0,0.7)'}}>{sub}</div>}
  </div>;
};

export const GlobeIntro: React.FC = () => {
  const f = useCurrentFrame();
  const out = clamp(f, 128, 156);
  const flash = f >= 128 && f < 150 ? Math.sin(((f - 128) / 22) * Math.PI) : 0;
  return <AbsoluteFill style={{opacity: 1 - out}}>
    <AbsoluteFill style={{background: '#02050d'}}/>
    <ThreeCanvas width={1080} height={1920} camera={{fov: 45, position: [0, 0, 4]}} gl={{antialias: true, preserveDrawingBuffer: true}}><Globe/></ThreeCanvas>
    <Label a={48} b={92} text="مصر"/>
    <Label a={92} b={150} text="مدينة السادات" sub="المنوفية"/>
    <AbsoluteFill style={{background: '#fff', opacity: flash * 0.6}}/>
  </AbsoluteFill>;
};
