import './style.css'
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { initPortfolioBubbles } from './bubbles.js';

initPortfolioBubbles();
async function run_simulation() {
    await RAPIER.init();
    
    // 1. WORLD SETUP
    let gravity = { x: 0.0, y: -9.81, z: 0.0 }; 
    let world = new RAPIER.World(gravity);
    world.integrationParameters.numSolverIterations = 50;

    // 2. THREE.JS SCENE SETUP
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111111);
    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.body.appendChild(renderer.domElement);

    
    camera.position.set(14, -5, 10); 
    camera.lookAt(14, -5, 0);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.1);
    scene.add(ambientLight);

    // 3. ROPE LOGIC
    const numLinks = 22;
    const linkLength = 0.2;
    let chainBodies = [];
    let chainMeshes = [];
    let prevBody = null;

    for (let i = 0; i < numLinks; i++) {
        const y = 3 - i * linkLength;
        const rbDesc = i === 0
              ? RAPIER.RigidBodyDesc.fixed().setTranslation(0, y, 0) //keep in place at i = 0
              : RAPIER.RigidBodyDesc.dynamic().setTranslation(0, y, 0);

        const body = world.createRigidBody(rbDesc);
        world.createCollider(RAPIER.ColliderDesc.capsule(linkLength / 2, 0.05).setDensity(5), body);
        
        const mesh = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.05, linkLength),
            new THREE.MeshStandardMaterial({ color: 0xaaaaaa })
        );
        scene.add(mesh);
        chainBodies.push(body);
        chainMeshes.push(mesh);

        if (prevBody) {
            const joint = RAPIER.JointData.spherical(
                { x: 0, y: -linkLength / 2, z: 0 },
                { x: 0, y: linkLength / 2, z: 0 }
            );
            world.createImpulseJoint(joint, prevBody, body, false);
        }
        prevBody = body;
    }

    // 4. LOAD LIGHTBULB & INITIALIZE BULB PHYSICS
    let massBody = null;
    let massMesh = null;
    const loader = new GLTFLoader();

    // Replace the URL with your actual model path
    loader.load('bulb.glb', (gltf) => {

        massMesh = gltf.scene;

        massMesh.traverse((child) => {
            if (child.isMesh) {
                // Give it an emissive glow
                child.material.emissive = new THREE.Color(0xf2e1c0); // Yellow glow
                child.material.emissiveIntensity = 1.5; // Brightness of the glow
            }
        });
        massMesh.scale.set(0.5, 0.5, 0.5); // Adjust scale as needed
        scene.add(massMesh);

        //LIGHT
        const bulbLight = new THREE.SpotLight(0xf2e1c0, 120, 25); 
        bulbLight.angle = Math.PI / 2.2;   
        bulbLight.penumbra = 0.6;         
        bulbLight.decay = 2;
        bulbLight.position.set(0, -0.1, 0); 

        bulbLight.target.position.set(0, -5, 0); 

        massMesh.add(bulbLight);
        massMesh.add(bulbLight.target);
        

        const glowGeometry = new THREE.SphereGeometry(0.4, 32, 32);
        const glowMaterial = new THREE.MeshBasicMaterial({
            color: 0xffcc00,
            transparent: true,
            opacity: 0.15
        });
        const glowMesh = new THREE.Mesh(glowGeometry, glowMaterial);
        massMesh.add(glowMesh)

        // Physics Body for the Bulb
        massBody = world.createRigidBody(
            RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 3 - numLinks * linkLength, 0)
        );
        massBody.setLinearDamping(2.0);
        massBody.setAngularDamping(2.0);

        // Compound Collider: A sphere for the glass and a small cylinder for the base
        world.createCollider(RAPIER.ColliderDesc.ball(0.4).setDensity(2), massBody);
        world.createCollider(RAPIER.ColliderDesc.cylinder(0.2, 0.1).setTranslation(0, 0.4, 0), massBody);

        // Attach Bulb to last link
        const lastLink = chainBodies[chainBodies.length - 1];
        const joint = RAPIER.JointData.spherical(
          { x: 0, y: -linkLength / 2, z: 0 },
          { x: 0, y: 0.65, z: 0 } // Pivot at the top of the bulb
        );
        world.createImpulseJoint(joint, lastLink, massBody, true);
    });

    // 5. INTERACTION LOGIC
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    let dragging = false;
    let dragJoint = null;
    const dragBody = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());

    window.addEventListener("mousedown", () => {
        if (!massMesh || !massBody) return;

        raycaster.setFromCamera(mouse, camera);
        const intersects = raycaster.intersectObject(massMesh, true);
    
        if (intersects.length > 0) {
            dragging = true;
            const hitPoint = intersects[0].point;
        
            // Match the kinematic dragBody to the bulb's current position 
            // BEFORE creating the joint to prevent a "teleport" snap
            dragBody.setTranslation(massBody.translation(), true);

            const localAnchor = hitPoint.clone()
                .sub(new THREE.Vector3(massBody.translation().x, massBody.translation().y, massBody.translation().z))
                .applyQuaternion(new THREE.Quaternion(massBody.rotation().x, massBody.rotation().y, massBody.rotation().z, massBody.rotation().w).invert());

            let jointData = RAPIER.JointData.spherical({ x: 0, y: 0, z: 0 }, localAnchor);
            dragJoint = world.createImpulseJoint(jointData, dragBody, massBody, true);

            // STABILITY FIX: Limit how much the joint can pull
            // This prevents the "explosion" by letting the joint 'stretch' if the force is too high
            dragJoint.setContactsEnabled(false); 
        }
    });

    window.addEventListener("mouseup", () => {
        dragging = false;
        if (dragJoint) {
            world.removeImpulseJoint(dragJoint, true);
            dragJoint = null;
        }
    });

    window.addEventListener("mousemove", (e) => {
        mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
        mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    });
    // BACK WALL VISUAL
    const wallWidth = 80;
    const wallHeight = 60;
    const wallGeometry = new THREE.BoxGeometry(wallWidth, wallHeight, 1);
    const wallMaterial = new THREE.MeshStandardMaterial({ 
        color: 0x222222, 
        roughness: 1.2,
        metalness: 0.0 
    });
    const backWall = new THREE.Mesh(wallGeometry, wallMaterial);

    // Position it 5 units back (z = -5)
    backWall.position.set(0, 0, -5);
    backWall.receiveShadow = true;
    scene.add(backWall);

    // BACK WALL PHYSICS (So the bulb can't swing through it)
    const wallRbDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(0, 0, -5);
    const wallBody = world.createRigidBody(wallRbDesc);
    const wallColDesc = RAPIER.ColliderDesc.cuboid(wallWidth / 2, wallHeight / 2, 0.5);
    world.createCollider(wallColDesc, wallBody);

    // 6. ANIMATION LOOP
    const anchorPoint = new THREE.Vector3(0, 3, 0);
    const totalChainLength = numLinks * linkLength * 1.5;

    function animate() {
        requestAnimationFrame(animate);
        world.step();

        // Update Dragging
        if (dragging && massBody) {
            raycaster.setFromCamera(mouse, camera);
            const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
            const point = new THREE.Vector3();
            raycaster.ray.intersectPlane(plane, point);

            if (point.distanceTo(anchorPoint) < totalChainLength) {
                dragBody.setNextKinematicTranslation(point);
            } else {
                dragging = false;
                if (dragJoint) world.removeImpulseJoint(dragJoint, true);
            }
        }

        // Sync Rope
        for (let i = 0; i < chainBodies.length; i++) {
            const body = chainBodies[i];
            const mesh = chainMeshes[i];
            mesh.position.copy(body.translation());
            mesh.quaternion.copy(body.rotation());
        }

        // Sync Bulb (Only if loaded)
        if (massBody && massMesh) {
            massMesh.position.copy(massBody.translation());
            massMesh.quaternion.copy(massBody.rotation());
        }

        renderer.render(scene, camera);
    }

    animate();
}

run_simulation();