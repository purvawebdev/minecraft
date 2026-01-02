import './style.css'
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';

// --- 1. SCENE SETUP ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87CEEB); // Sky Blue
scene.fog = new THREE.Fog(0x87CEEB, 10, 60);  // Distance Fog

// --- 2. CAMERA ---
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 2, 0); // Start at head height (y=2)

// --- 3. RENDERER ---
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

// --- 4. LIGHTING ---
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);

const sunLight = new THREE.DirectionalLight(0xffffff, 1);
sunLight.position.set(50, 80, 50);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
sunLight.shadow.camera.near = 0.1;
sunLight.shadow.camera.far = 200;
// Increase shadow coverage for the larger world
sunLight.shadow.camera.left = -50;
sunLight.shadow.camera.right = 50;
sunLight.shadow.camera.top = 50;
sunLight.shadow.camera.bottom = -50;
scene.add(sunLight);

// --- 5. WORLD GENERATION (VOXELS) ---
// Using InstancedMesh for performance (Drawing 1000+ blocks efficiently)

const blockGeometry = new THREE.BoxGeometry(1, 1, 1);
const blockMaterial = new THREE.MeshStandardMaterial({ 
    color: 0x567D46, // Grass Green
    roughness: 0.9
});

// Settings
const worldSize = 32; // 32x32 area
const totalBlocks = worldSize * worldSize;

const instancedChunk = new THREE.InstancedMesh(blockGeometry, blockMaterial, totalBlocks);
instancedChunk.castShadow = true;
instancedChunk.receiveShadow = true;
scene.add(instancedChunk);

// Position the blocks
const dummy = new THREE.Object3D();
const offset = (worldSize - 1) / 2;
let index = 0;

for (let x = 0; x < worldSize; x++) {
    for (let z = 0; z < worldSize; z++) {
        // Place block at (x, 0, z) - centered around 0,0
        // AFTER: Lower it by 0.5 so the TOP of the block is at Y=0
dummy.position.set(x - offset, -0.5, z - offset);
        dummy.updateMatrix();
        instancedChunk.setMatrixAt(index++, dummy.matrix);
    }
}
instancedChunk.instanceMatrix.needsUpdate = true;


// --- 6. LOAD STEVE ---
const loader = new GLTFLoader();
loader.load('/steve.glb', (gltf) => {
    const steve = gltf.scene;
    steve.scale.set(1, 1, 1);
    steve.position.set(0, 0, -5); // Place him standing ON the blocks (y=1)
    
    steve.traverse((node) => {
        if (node.isMesh) {
            node.castShadow = true;
            node.receiveShadow = true;
        }
    });
    scene.add(steve);
}, undefined, (error) => {
    console.error('Error loading Steve:', error);
});


// --- 7. CONTROLS (POINTER LOCK) ---
const controls = new PointerLockControls(camera, document.body);
const instructions = document.getElementById('instructions');
const uiLayer = document.getElementById('ui-layer');

// Click logic
instructions.addEventListener('click', () => {
    controls.lock();
});

controls.addEventListener('lock', () => {
    // Hide UI when playing
    instructions.style.display = 'none';
    uiLayer.style.pointerEvents = 'none';
});

controls.addEventListener('unlock', () => {
    // Show UI when paused
    instructions.style.display = 'block';
    uiLayer.style.pointerEvents = 'auto';
});

// Note: We DO NOT do scene.add(controls.getObject()) anymore.


// --- 8. MOVEMENT PHYSICS ---
let moveForward = false;
let moveBackward = false;
let moveLeft = false;
let moveRight = false;
let canJump = false;

const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();
let prevTime = performance.now();

// Key Listeners
const onKeyDown = (event) => {
    switch (event.code) {
        case 'ArrowUp': case 'KeyW': moveForward = true; break;
        case 'ArrowLeft': case 'KeyA': moveLeft = true; break;
        case 'ArrowDown': case 'KeyS': moveBackward = true; break;
        case 'ArrowRight': case 'KeyD': moveRight = true; break;
        case 'Space': 
            if (canJump) {
                velocity.y += 15; // Adjusted jump force
                canJump = false;
            }
            break;
    }
};

const onKeyUp = (event) => {
    switch (event.code) {
        case 'ArrowUp': case 'KeyW': moveForward = false; break;
        case 'ArrowLeft': case 'KeyA': moveLeft = false; break;
        case 'ArrowDown': case 'KeyS': moveBackward = false; break;
        case 'ArrowRight': case 'KeyD': moveRight = false; break;
    }
};

document.addEventListener('keydown', onKeyDown);
document.addEventListener('keyup', onKeyUp);


// --- 9. ANIMATION LOOP ---
function animate() {
    requestAnimationFrame(animate);

    const time = performance.now();
    const delta = (time - prevTime) / 1000;

    if (controls.isLocked) {
        // Friction
        velocity.x -= velocity.x * 10.0 * delta;
        velocity.z -= velocity.z * 10.0 * delta;

        // Gravity
        velocity.y -= 30.0 * delta; // Adjusted gravity

        // Direction
        direction.z = Number(moveForward) - Number(moveBackward);
        direction.x = Number(moveRight) - Number(moveLeft);
        direction.normalize();

        if (moveForward || moveBackward) velocity.z -= direction.z * 100.0 * delta; // Speed
        if (moveLeft || moveRight) velocity.x -= direction.x * 100.0 * delta;

        // Apply Movement
        controls.moveRight(-velocity.x * delta);
        controls.moveForward(-velocity.z * delta);

        // Simple Collision (Floor is at Y=0.5 because blocks are 1 unit tall centered at 0)
        // Camera height is 1.6 (Steve's eye level) + 0.5 (Ground top) = ~2.1
        if (camera.position.y < 2) {
            velocity.y = 0;
            camera.position.y = 2;
            canJump = true;
        }
    }

    prevTime = time;
    renderer.render(scene, camera);
}

// Window Resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();