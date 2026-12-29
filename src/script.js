import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

// Canvas
const canvas = document.querySelector('canvas.webgl')

// Scene
const scene = new THREE.Scene()

// Textures
const textureLoader = new THREE.TextureLoader()
const matcapTexture = textureLoader.load('textures/matcaps/3.png')
matcapTexture.colorSpace = THREE.SRGBColorSpace

// Font
// const fontLoader = new FontLoader()

// fontLoader.load(
//     '/fonts/helvetiker_regular.typeface.json',
//     (font) =>
//     {
//         // Material
//         const material = new THREE.MeshMatcapMaterial({ matcap: matcapTexture })

//         // Text
//         const textGeometry = new TextGeometry(
//             'Hello Three.js',
//             {
//                 font: font,
//                 size: 0.5,
//                 depth: 0.2,
//                 curveSegments: 12,
//                 bevelEnabled: true,
//                 bevelThickness: 0.03,
//                 bevelSize: 0.02,
//                 bevelOffset: 0,
//                 bevelSegments: 5
//             }
//         )
//         textGeometry.center()

//         const text = new THREE.Mesh(textGeometry, material)
//         scene.add(text)
//     }
// )

// Mesh
const geometry = new THREE.BoxGeometry(1, 1, 1)
const material = new THREE.MeshMatcapMaterial({ matcap: matcapTexture })
const mesh = new THREE.Mesh(geometry, material)
scene.add(mesh)

// Donuts
const donutGeometry = new THREE.TorusGeometry(0.3, 0.2, 32, 64)

for (let i = 0; i < 100; i++) {
  const donut = new THREE.Mesh(donutGeometry, material)
  const minRadius = 3
  const maxRadius = 5
  const radius = Math.cbrt(minRadius ** 3 + Math.random() * (maxRadius ** 3 - minRadius ** 3))
  donut.position.randomDirection().multiplyScalar(radius)
  donut.rotation.x = Math.random() * Math.PI
  donut.rotation.y = Math.random() * Math.PI
  const scale = Math.random() * 0.5 + 0.2
  donut.scale.set(scale, scale, scale)

  scene.add(donut)
}

// Camera
const sizes = {
  width: window.innerWidth,
  height: window.innerHeight
}
window.addEventListener('resize', () => {
  // Update sizes
  sizes.width = window.innerWidth
  sizes.height = window.innerHeight

  // Update camera
  camera.aspect = sizes.width / sizes.height
  camera.updateProjectionMatrix()

  // Update renderer
  renderer.setSize(sizes.width, sizes.height)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
})
const camera = new THREE.PerspectiveCamera(75, sizes.width / sizes.height, 0.1, 100)
camera.position.set(0, 0, 3)
scene.add(camera)

// Controls
const controls = new OrbitControls(camera, canvas)
controls.enableDamping = true

// Renderer
const renderer = new THREE.WebGLRenderer({
  canvas: canvas
})
renderer.setSize(sizes.width, sizes.height)
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

// Full screen
window.addEventListener('pointerup',
  () => canvas.requestFullscreen(),
  { once: true }
)

// Tick
const timer = new THREE.Timer()

const tick = () => {
  timer.update()
  const t = timer.getElapsed()

  // Update controls
  controls.update()

  // Update meshes
  mesh.position.set(Math.cos(t), Math.sin(t), 0)
  mesh.rotation.x = t
  mesh.rotation.y = t

  // Render
  renderer.render(scene, camera)

  // Call tick again on the next frame
  window.requestAnimationFrame(tick)
}

tick()