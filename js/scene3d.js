/* =========================================================
   ADVANCED 3D PORTFOLIO ENGINE
   - WebGL Three.js Ambient 3D Space (with Canvas 3D fallback)
   - Interactive Hero 3D Wireframe Core (drag-to-rotate)
   - Interactive 3D Fibonacci Skill Sphere
   - Hardware-accelerated 3D Card Tilt & Specular Glare
   - 3D Depth Carousel Mode for Featured Projects
========================================================= */

(function () {
    "use strict";

    const reducedMotionQuery =
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointerQuery =
        window.matchMedia && window.matchMedia("(pointer: fine)");

    function isReducedMotion() {
        return Boolean(reducedMotionQuery && reducedMotionQuery.matches);
    }

    function isDarkTheme() {
        return document.documentElement.classList.contains("dark-mode");
    }

    function getThemePalette() {
        if (isDarkTheme()) {
            return {
                primary: 0xa855f7,
                accent: 0x22d3ee,
                secondary: 0x6366f1,
                primaryCss: "rgba(168, 85, 247, 0.72)",
                accentCss: "rgba(34, 211, 238, 0.78)",
                particleCss: "rgba(226, 232, 240, 0.55)"
            };
        }
        return {
            primary: 0x6d28d9,
            accent: 0x0891b2,
            secondary: 0x4f46e5,
            primaryCss: "rgba(109, 40, 217, 0.45)",
            accentCss: "rgba(8, 145, 178, 0.55)",
            particleCss: "rgba(71, 85, 105, 0.45)"
        };
    }

    /* =====================================================
       1. AMBIENT 3D BACKGROUND (Three.js + Canvas3D Fallback)
    ===================================================== */

    function initThreeBackground(canvas) {
        const THREE = window.THREE;
        if (!THREE) return false;

        let renderer;
        try {
            renderer = new THREE.WebGLRenderer({
                canvas,
                alpha: true,
                antialias: true,
                powerPreference: "high-performance"
            });
        } catch {
            return false;
        }

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(
            58,
            window.innerWidth / window.innerHeight,
            0.1,
            1000
        );
        camera.position.z = 30;

        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(window.innerWidth, window.innerHeight);

        // Starfield particles in 3D space
        const particleCount = window.innerWidth < 768 ? 420 : 880;
        const positions = new Float32Array(particleCount * 3);
        const colors = new Float32Array(particleCount * 3);
        const palette = getThemePalette();
        const c1 = new THREE.Color(palette.primary);
        const c2 = new THREE.Color(palette.accent);

        for (let i = 0; i < particleCount; i++) {
            const i3 = i * 3;
            positions[i3] = (Math.random() - 0.5) * 90;
            positions[i3 + 1] = (Math.random() - 0.5) * 75;
            positions[i3 + 2] = (Math.random() - 0.5) * 65;

            const mixed = c1.clone().lerp(c2, Math.random());
            colors[i3] = mixed.r;
            colors[i3 + 1] = mixed.g;
            colors[i3 + 2] = mixed.b;
        }

        const particleGeom = new THREE.BufferGeometry();
        particleGeom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        particleGeom.setAttribute("color", new THREE.BufferAttribute(colors, 3));

        const particleMat = new THREE.PointsMaterial({
            size: 0.22,
            vertexColors: true,
            transparent: true,
            opacity: isDarkTheme() ? 0.78 : 0.52,
            depthWrite: false
        });
        const stars = new THREE.Points(particleGeom, particleMat);
        scene.add(stars);

        // Floating sculpted wireframe centerpiece in background
        const group = new THREE.Group();
        group.position.set(9.5, 1.5, -6);

        const icoGeom = new THREE.IcosahedronGeometry(6.8, 1);
        const icoMat = new THREE.MeshBasicMaterial({
            color: palette.primary,
            wireframe: true,
            transparent: true,
            opacity: isDarkTheme() ? 0.17 : 0.12
        });
        const icoMesh = new THREE.Mesh(icoGeom, icoMat);
        group.add(icoMesh);

        const torusGeom = new THREE.TorusGeometry(9.2, 0.045, 12, 96);
        const torusMat = new THREE.MeshBasicMaterial({
            color: palette.accent,
            transparent: true,
            opacity: isDarkTheme() ? 0.26 : 0.18
        });
        const ring1 = new THREE.Mesh(torusGeom, torusMat);
        ring1.rotation.x = Math.PI * 0.36;
        group.add(ring1);

        const ring2 = new THREE.Mesh(torusGeom, torusMat);
        ring2.rotation.y = Math.PI * 0.42;
        ring2.scale.setScalar(1.16);
        group.add(ring2);

        scene.add(group);

        let targetMouseX = 0;
        let targetMouseY = 0;
        let currentMouseX = 0;
        let currentMouseY = 0;

        window.addEventListener(
            "pointermove",
            (e) => {
                targetMouseX = (e.clientX / window.innerWidth - 0.5) * 2;
                targetMouseY = (e.clientY / window.innerHeight - 0.5) * 2;
            },
            { passive: true }
        );

        function syncThemeColors() {
            const p = getThemePalette();
            icoMat.color.setHex(p.primary);
            icoMat.opacity = isDarkTheme() ? 0.17 : 0.12;
            torusMat.color.setHex(p.accent);
            torusMat.opacity = isDarkTheme() ? 0.26 : 0.18;
            particleMat.opacity = isDarkTheme() ? 0.78 : 0.52;
        }

        window.addEventListener("themechange", syncThemeColors);

        function handleResize() {
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
            group.position.x = window.innerWidth < 900 ? 0 : 9.5;
        }

        window.addEventListener("resize", handleResize);
        handleResize();

        let rafId = null;
        const clock = new THREE.Clock();

        function animate() {
            if (document.hidden) {
                rafId = null;
                return;
            }
            const elapsed = clock.getElapsedTime();
            const scrollFactor =
                window.scrollY /
                Math.max(
                    1,
                    document.documentElement.scrollHeight - window.innerHeight
                );

            currentMouseX += (targetMouseX - currentMouseX) * 0.04;
            currentMouseY += (targetMouseY - currentMouseY) * 0.04;

            if (!isReducedMotion()) {
                stars.rotation.y = elapsed * 0.025 + currentMouseX * 0.16;
                stars.rotation.x = currentMouseY * 0.1 + scrollFactor * 0.35;

                icoMesh.rotation.x = elapsed * 0.14 + scrollFactor * 1.4;
                icoMesh.rotation.y = elapsed * 0.2;
                ring1.rotation.z = elapsed * 0.18;
                ring2.rotation.z = -elapsed * 0.14;

                group.position.y = 1.5 - scrollFactor * 8;
            }

            camera.position.x = currentMouseX * 1.8;
            camera.position.y = -currentMouseY * 1.2;
            camera.lookAt(0, 0, 0);

            renderer.render(scene, camera);
            if (!isReducedMotion()) {
                rafId = requestAnimationFrame(animate);
            }
        }

        document.addEventListener("visibilitychange", () => {
            if (!document.hidden && !rafId && !isReducedMotion()) {
                rafId = requestAnimationFrame(animate);
            }
        });

        animate();
        return true;
    }

    function initFallback3DBackground(canvas) {
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        let width = (canvas.width = window.innerWidth);
        let height = (canvas.height = window.innerHeight);

        const count = width < 768 ? 110 : 210;
        const points = Array.from({ length: count }, () => ({
            x: (Math.random() - 0.5) * 1600,
            y: (Math.random() - 0.5) * 1100,
            z: Math.random() * 900 + 100,
            r: Math.random() * 1.8 + 0.7
        }));

        let mx = 0;
        let my = 0;

        window.addEventListener(
            "pointermove",
            (e) => {
                mx = (e.clientX / width - 0.5) * 60;
                my = (e.clientY / height - 0.5) * 60;
            },
            { passive: true }
        );

        window.addEventListener("resize", () => {
            width = canvas.width = window.innerWidth;
            height = canvas.height = window.innerHeight;
        });

        function draw() {
            if (document.hidden) return;
            ctx.clearRect(0, 0, width, height);
            const p = getThemePalette();
            const focal = 420;

            for (let i = 0; i < points.length; i++) {
                const pt = points[i];
                if (!isReducedMotion()) {
                    pt.z -= 0.7;
                    if (pt.z <= 40) pt.z = 950;
                }
                const scale = focal / pt.z;
                const sx = width / 2 + (pt.x - mx) * scale;
                const sy = height / 2 + (pt.y - my) * scale;
                if (sx < -20 || sx > width + 20 || sy < -20 || sy > height + 20)
                    continue;
                const alpha = Math.min(0.85, (1 - pt.z / 1000) * 0.9);
                ctx.fillStyle = i % 3 === 0 ? p.accentCss : p.primaryCss;
                ctx.globalAlpha = alpha;
                ctx.beginPath();
                ctx.arc(sx, sy, Math.max(0.7, pt.r * scale), 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 1;
            if (!isReducedMotion()) {
                requestAnimationFrame(draw);
            }
        }

        draw();
    }

    function initBackground3D() {
        const canvas = document.getElementById("bg-3d-canvas");
        if (!canvas) return;
        const ok = initThreeBackground(canvas);
        if (!ok) {
            initFallback3DBackground(canvas);
        }
    }

    /* =====================================================
       2. INTERACTIVE HERO 3D POLYHEDRON CORE (Drag-to-Spin)
    ===================================================== */

    function initHero3DCore() {
        const canvas = document.getElementById("hero-core-canvas");
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const size = 220;
        canvas.width = size * dpr;
        canvas.height = size * dpr;
        ctx.scale(dpr, dpr);

        // Regular icosahedron vertices & edges
        const t = (1 + Math.sqrt(5)) / 2;
        const rawVerts = [
            [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
            [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
            [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]
        ];
        const verts = rawVerts.map(([x, y, z]) => {
            const len = Math.hypot(x, y, z);
            return [x / len, y / len, z / len];
        });

        const edges = [];
        for (let i = 0; i < verts.length; i++) {
            for (let j = i + 1; j < verts.length; j++) {
                const d = Math.hypot(
                    verts[i][0] - verts[j][0],
                    verts[i][1] - verts[j][1],
                    verts[i][2] - verts[j][2]
                );
                if (d < 1.15) edges.push([i, j]);
            }
        }

        let rotX = 0.45;
        let rotY = 0.6;
        let velX = 0.005;
        let velY = 0.009;
        let dragging = false;
        let lastX = 0;
        let lastY = 0;

        canvas.addEventListener("pointerdown", (e) => {
            dragging = true;
            lastX = e.clientX;
            lastY = e.clientY;
            canvas.setPointerCapture(e.pointerId);
        });

        canvas.addEventListener("pointermove", (e) => {
            if (!dragging) return;
            const dx = e.clientX - lastX;
            const dy = e.clientY - lastY;
            lastX = e.clientX;
            lastY = e.clientY;
            velY = dx * 0.012;
            velX = dy * 0.012;
            rotY += velY;
            rotX += velX;
        });

        const stopDrag = () => {
            dragging = false;
        };
        canvas.addEventListener("pointerup", stopDrag);
        canvas.addEventListener("pointercancel", stopDrag);

        function project([x, y, z]) {
            const cosX = Math.cos(rotX);
            const sinX = Math.sin(rotX);
            const cosY = Math.cos(rotY);
            const sinY = Math.sin(rotY);

            // Rotate Y then X
            const x1 = x * cosY - z * sinY;
            const z1 = x * sinY + z * cosY;
            const y2 = y * cosX - z1 * sinX;
            const z2 = y * sinX + z1 * cosX;

            const dist = 3.2;
            const scale = (size * 0.72) / (dist - z2);
            return {
                x: size / 2 + x1 * scale,
                y: size / 2 + y2 * scale,
                z: z2
            };
        }

        function render() {
            ctx.clearRect(0, 0, size, size);
            const palette = getThemePalette();

            if (!dragging && !isReducedMotion()) {
                rotX += velX;
                rotY += velY;
                velX += (0.004 - velX) * 0.02;
                velY += (0.008 - velY) * 0.02;
            }

            const projected = verts.map(project);

            // Outer orbital halo
            ctx.save();
            ctx.strokeStyle = palette.accentCss;
            ctx.lineWidth = 1;
            ctx.globalAlpha = 0.35;
            ctx.beginPath();
            ctx.ellipse(size / 2, size / 2, 86, 26, rotY * 0.25, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();

            // Edges sorted by depth
            const sortedEdges = edges
                .map(([a, b]) => ({
                    a: projected[a],
                    b: projected[b],
                    depth: (projected[a].z + projected[b].z) * 0.5
                }))
                .sort((m, n) => m.depth - n.depth);

            sortedEdges.forEach(({ a, b, depth }) => {
                const alpha = Math.max(0.2, Math.min(0.95, (depth + 1.2) / 2.2));
                ctx.strokeStyle = depth > 0 ? palette.accentCss : palette.primaryCss;
                ctx.globalAlpha = alpha;
                ctx.lineWidth = depth > 0.2 ? 1.8 : 1.1;
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.stroke();
            });

            // Glowing vertices
            projected.forEach((p) => {
                const alpha = Math.max(0.25, Math.min(1, (p.z + 1.2) / 2.2));
                ctx.globalAlpha = alpha;
                ctx.fillStyle = p.z > 0 ? "#22d3ee" : "#a855f7";
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.z > 0 ? 3.2 : 2, 0, Math.PI * 2);
                ctx.fill();
            });

            ctx.globalAlpha = 1;
            if (!isReducedMotion()) {
                requestAnimationFrame(render);
            }
        }

        render();
    }

    /* =====================================================
       3. INTERACTIVE 3D FIBONACCI SKILL SPHERE
    ===================================================== */

    function initSkillSphere3D() {
        const container = document.getElementById("skills-3d-sphere");
        if (!container) return;

        const tags = [
            { label: "React.js", accent: true },
            { label: "Next.js", accent: true },
            { label: "Node.js", accent: true },
            { label: "Express.js", accent: false },
            { label: "MongoDB", accent: true },
            { label: "Mongoose", accent: false },
            { label: "Socket.IO", accent: true },
            { label: "WebSockets", accent: false },
            { label: "REST APIs", accent: false },
            { label: "JWT Auth", accent: true },
            { label: "Firebase", accent: false },
            { label: "AWS EC2/S3", accent: true },
            { label: "AWS Lambda", accent: false },
            { label: "Docker", accent: true },
            { label: "Linux / Ubuntu", accent: false },
            { label: "GitHub Actions", accent: false },
            { label: "Tailwind CSS", accent: false },
            { label: "Redux/Context", accent: false },
            { label: "JavaScript", accent: false },
            { label: "Python", accent: false },
            { label: "Java", accent: false }
        ];

        const nodes = [];
        const goldenAngle = Math.PI * (3 - Math.sqrt(5));

        tags.forEach((item, index) => {
            const y = 1 - (index / (tags.length - 1)) * 2;
            const radiusAtY = Math.sqrt(1 - y * y);
            const theta = goldenAngle * index;
            const x = Math.cos(theta) * radiusAtY;
            const z = Math.sin(theta) * radiusAtY;

            const el = document.createElement("span");
            el.className = `sphere-tag ${item.accent ? "sphere-tag--accent" : ""}`;
            el.textContent = item.label;
            container.appendChild(el);
            nodes.push({ x, y, z, el });
        });

        let angleX = 0.18;
        let angleY = 0.25;
        let speedX = 0.0025;
        let speedY = 0.0045;
        let isHovering = false;
        let isDragging = false;
        let prevX = 0;
        let prevY = 0;

        container.addEventListener("pointerenter", () => {
            isHovering = true;
        });
        container.addEventListener("pointerleave", () => {
            isHovering = false;
            isDragging = false;
        });
        container.addEventListener("pointerdown", (e) => {
            isDragging = true;
            prevX = e.clientX;
            prevY = e.clientY;
        });
        window.addEventListener("pointermove", (e) => {
            if (!isDragging) return;
            const dx = e.clientX - prevX;
            const dy = e.clientY - prevY;
            prevX = e.clientX;
            prevY = e.clientY;
            speedY = dx * 0.0025;
            speedX = -dy * 0.0025;
            angleY += speedY * 2;
            angleX += speedX * 2;
        });
        window.addEventListener("pointerup", () => {
            isDragging = false;
        });

        function updateSphere() {
            const rect = container.getBoundingClientRect();
            const radius = Math.min(rect.width, rect.height) * 0.37 || 130;

            if (!isDragging && !isReducedMotion()) {
                const damp = isHovering ? 0.35 : 1;
                angleX += speedX * damp;
                angleY += speedY * damp;
                speedX += (0.0022 - speedX) * 0.02;
                speedY += (0.0045 - speedY) * 0.02;
            }

            const cosX = Math.cos(angleX);
            const sinX = Math.sin(angleX);
            const cosY = Math.cos(angleY);
            const sinY = Math.sin(angleY);

            nodes.forEach((node) => {
                // Rotate around Y
                const x1 = node.x * cosY - node.z * sinY;
                const z1 = node.x * sinY + node.z * cosY;
                // Rotate around X
                const y2 = node.y * cosX - z1 * sinX;
                const z2 = node.y * sinX + z1 * cosX;

                const depth = (z2 + 1.4) / 2.4;
                const scale = 0.72 + depth * 0.45;
                const px = x1 * radius;
                const py = y2 * radius;

                node.el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
                node.el.style.opacity = String(Math.max(0.28, Math.min(1, depth)));
                node.el.style.zIndex = String(Math.round(depth * 100));
            });

            if (!isReducedMotion()) {
                requestAnimationFrame(updateSphere);
            }
        }

        updateSphere();
    }

    /* =====================================================
       4. 3D MAGNETIC CARD TILT & SPECULAR GLARE
    ===================================================== */

    function init3DTiltCards() {
        if (isReducedMotion() || !(finePointerQuery && finePointerQuery.matches)) {
            return;
        }

        const cards = document.querySelectorAll(".tilt-3d");
        cards.forEach((card) => {
            const maxTilt = Number(card.getAttribute("data-tilt-max")) || 9;

            card.addEventListener("pointermove", (e) => {
                // Skip tilt when carousel 3D mode overrides transforms
                if (card.closest(".projects-container.is-carousel-3d")) return;

                const rect = card.getBoundingClientRect();
                const px = (e.clientX - rect.left) / rect.width;
                const py = (e.clientY - rect.top) / rect.height;

                const rotateY = (px - 0.5) * maxTilt * 2;
                const rotateX = (0.5 - py) * maxTilt * 2;

                card.style.setProperty("--tilt-rx", `${rotateX.toFixed(2)}deg`);
                card.style.setProperty("--tilt-ry", `${rotateY.toFixed(2)}deg`);
                card.style.setProperty("--glare-x", `${(px * 100).toFixed(1)}%`);
                card.style.setProperty("--glare-y", `${(py * 100).toFixed(1)}%`);
                card.classList.add("is-tilting");
            });

            card.addEventListener("pointerleave", () => {
                card.style.setProperty("--tilt-rx", "0deg");
                card.style.setProperty("--tilt-ry", "0deg");
                card.classList.remove("is-tilting");
            });
        });
    }

    /* =====================================================
       5. 3D PROJECT STAGE CAROUSEL MODE
    ===================================================== */

    function initProject3DMode() {
        const container = document.getElementById("projects-container");
        const viewButtons = document.querySelectorAll("[data-view-mode]");
        const carouselControls = document.getElementById("carousel-3d-controls");
        const prevBtn = document.getElementById("carousel-prev");
        const nextBtn = document.getElementById("carousel-next");
        const indicator = document.getElementById("carousel-indicator");

        if (!container || viewButtons.length === 0) return;

        let activeMode = "grid";
        let activeIndex = 0;

        function getVisibleCards() {
            return Array.from(
                container.querySelectorAll(".project-card:not(.is-hidden)")
            );
        }

        function layoutCarousel() {
            const visible = getVisibleCards();
            if (activeMode !== "carousel" || visible.length === 0) {
                container.querySelectorAll(".project-card").forEach((card) => {
                    card.style.removeProperty("--c3d-transform");
                    card.style.removeProperty("--c3d-opacity");
                    card.style.removeProperty("--c3d-z");
                    card.classList.remove("is-carousel-active");
                });
                return;
            }

            if (activeIndex >= visible.length) activeIndex = 0;
            if (activeIndex < 0) activeIndex = visible.length - 1;

            const isNarrow = window.innerWidth < 768;
            const spread = isNarrow ? 210 : 320;

            visible.forEach((card, i) => {
                let offset = i - activeIndex;
                // Shortest wrap-around distance
                if (offset > visible.length / 2) offset -= visible.length;
                if (offset < -visible.length / 2) offset += visible.length;

                const abs = Math.abs(offset);
                const translateX = offset * spread;
                const translateZ = -abs * 150;
                const rotateY = Math.max(-42, Math.min(42, -offset * 22));
                const scale = Math.max(0.68, 1 - abs * 0.13);
                const opacity = abs > 2 ? 0 : Math.max(0.32, 1 - abs * 0.28);

                card.style.setProperty(
                    "--c3d-transform",
                    `translate(-50%, -50%) translate3d(${translateX}px, 0, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`
                );
                card.style.setProperty("--c3d-opacity", String(opacity));
                card.style.setProperty("--c3d-z", String(50 - abs));
                card.style.pointerEvents = abs > 2 ? "none" : "auto";
                card.classList.toggle("is-carousel-active", offset === 0);
            });

            if (indicator) {
                indicator.textContent = `${String(activeIndex + 1).padStart(2, "0")} / ${String(visible.length).padStart(2, "0")}`;
            }
        }

        function setViewMode(mode) {
            activeMode = mode;
            const isCarousel = mode === "carousel";
            container.classList.toggle("is-carousel-3d", isCarousel);
            if (carouselControls) carouselControls.hidden = !isCarousel;

            viewButtons.forEach((btn) => {
                const match = btn.getAttribute("data-view-mode") === mode;
                btn.classList.toggle("is-active", match);
                btn.setAttribute("aria-pressed", String(match));
            });

            if (!isCarousel) {
                container.querySelectorAll(".project-card").forEach((card) => {
                    card.style.pointerEvents = "";
                });
            }
            layoutCarousel();
        }

        viewButtons.forEach((btn) => {
            btn.addEventListener("click", () => {
                const mode = btn.getAttribute("data-view-mode") || "grid";
                setViewMode(mode);
            });
        });

        if (prevBtn) {
            prevBtn.addEventListener("click", () => {
                activeIndex -= 1;
                layoutCarousel();
            });
        }

        if (nextBtn) {
            nextBtn.addEventListener("click", () => {
                activeIndex += 1;
                layoutCarousel();
            });
        }

        // Click side card in 3D carousel to focus it
        container.addEventListener("click", (e) => {
            if (activeMode !== "carousel") return;
            const card = e.target.closest(".project-card");
            if (!card || card.classList.contains("is-carousel-active")) return;
            const visible = getVisibleCards();
            const idx = visible.indexOf(card);
            if (idx >= 0) {
                e.preventDefault();
                activeIndex = idx;
                layoutCarousel();
            }
        });

        window.addEventListener("resize", layoutCarousel);
        window.addEventListener("projectsfiltered", () => {
            activeIndex = 0;
            layoutCarousel();
        });
    }

    document.addEventListener("DOMContentLoaded", () => {
        initBackground3D();
        initHero3DCore();
        initSkillSphere3D();
        init3DTiltCards();
        initProject3DMode();
    });
})();
