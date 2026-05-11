import { Geometry, Mesh, Program, Renderer } from 'https://cdn.jsdelivr.net/npm/ogl@1.0.11/src/index.js';

const VERTEX_SHADER = `
precision highp float;

attribute vec2 position;
attribute vec2 uv;
attribute vec2 aCurrent;
attribute vec2 aTarget;
attribute vec2 aControl;
attribute float aKind;
attribute float aSize;
attribute float aRandom;
attribute float aAlpha;

uniform vec2 uResolution;
uniform vec2 uMouse;
uniform float uTime;
uniform float uMode;
uniform float uMouseActive;
uniform float uMouseRadius;
uniform float uReducedMotion;
uniform float uGlobalAlpha;

varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;
varying float vGlow;
varying float vMode;

const float PI = 3.141592653589793;

vec2 toClip(vec2 pixel) {
    return vec2((pixel.x / uResolution.x) * 2.0, -(pixel.y / uResolution.y) * 2.0);
}

vec2 wave2(float seed, float timeScale) {
    return vec2(
        sin(uTime * timeScale + seed * 6.28318530718),
        cos(uTime * (timeScale * 0.81) + seed * 9.713)
    );
}

float proximity(float radius, float dist) {
    return 1.0 - smoothstep(0.0, radius, dist);
}

void main() {
    vec3 wolfRed = vec3(1.0, 0.168627, 0.168627);
    vec3 graphite = vec3(0.066667, 0.066667, 0.066667);
    vMode = uMode;

    if (uMode < 0.5) {
        float isGrid = step(0.5, aKind);
        float isLogo = step(1.5, aKind);
        float dist = length(aCurrent - uMouse);
        float influence = uMouseActive * proximity(uMouseRadius, dist);
        float pulse = 0.5 + 0.5 * sin(uTime * 1.55 + aRandom * 6.28318530718);

        float driftScale = mix(3.2, 1.05, isGrid);
        driftScale = mix(driftScale, 0.38, isLogo);
        vec2 drift = wave2(aRandom, mix(0.34, 0.18, isGrid)) * driftScale * (1.0 - uReducedMotion);

        vec2 pixel = aCurrent + drift;
        float size = aSize * (1.0 + influence * 1.35 + isLogo * (0.12 + pulse * 0.1));
        vec2 clip = toClip(pixel);
        clip += vec2(position.x * size / uResolution.x * 2.0, -position.y * size / uResolution.y * 2.0);

        float redMix = mix(0.2, 0.44, isGrid);
        redMix = mix(redMix, 1.0, isLogo);
        redMix = clamp(redMix + influence * 0.44 + pulse * isLogo * 0.1, 0.0, 1.0);

        float baseAlpha = mix(0.34, 0.5, isGrid);
        baseAlpha = mix(baseAlpha, 0.93, isLogo);

        vUv = uv;
        vColor = mix(graphite, wolfRed, redMix);
        vAlpha = aAlpha * baseAlpha * (0.84 + pulse * 0.16 + influence * 0.92) * uGlobalAlpha;
        vGlow = clamp(influence + isLogo * (0.42 + pulse * 0.18), 0.0, 1.6);
        gl_Position = vec4(clip, 0.0, 1.0);
        return;
    }

    float t = position.x;
    float side = position.y;
    float arc = sin(t * PI);
    vec2 p0 = aCurrent;
    vec2 p1 = aControl;
    vec2 p2 = aTarget;

    vec2 a = mix(p0, p1, t);
    vec2 b = mix(p1, p2, t);
    vec2 curve = mix(a, b, t);

    vec2 tangent = normalize((2.0 * (1.0 - t) * (p1 - p0)) + (2.0 * t * (p2 - p1)) + vec2(0.0001));
    vec2 normal = vec2(-tangent.y, tangent.x);

    float dist = length(curve - uMouse);
    float influence = uMouseActive * proximity(uMouseRadius * 1.22, dist) * arc;
    float flow = sin(uTime * 0.74 + aRandom * 8.113 + t * 6.28318530718);

    curve += (uMouse - curve) * influence * 0.11;
    curve += normal * flow * arc * 5.0 * (1.0 - uReducedMotion);

    float thickness = aSize * (1.0 + influence * 0.75);
    vec2 clip = toClip(curve + normal * side * thickness);

    float pulse = 0.5 + 0.5 * sin(uTime * 1.18 + aRandom * 6.28318530718);

    vUv = vec2(t, side);
    vColor = mix(graphite, wolfRed, 0.48 + influence * 0.38 + pulse * 0.1);
    vAlpha = aAlpha * pow(max(arc, 0.0), 0.72) * (0.28 + pulse * 0.14 + influence * 0.62) * uGlobalAlpha;
    vGlow = clamp(0.2 + influence + pulse * 0.08, 0.0, 1.3);
    gl_Position = vec4(clip, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision highp float;

varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;
varying float vGlow;
varying float vMode;

void main() {
    if (vMode < 0.5) {
        vec2 centered = abs(vUv - 0.5) * 2.0;
        float squareDistance = max(centered.x, centered.y);
        float core = 1.0 - smoothstep(0.7, 0.98, squareDistance);
        float halo = 1.0 - smoothstep(0.08, 1.0, squareDistance);
        float alpha = vAlpha * (core * 0.92 + halo * vGlow * 0.36);
        vec3 color = vColor * (0.82 + vGlow * 0.46);

        gl_FragColor = vec4(color, alpha);
        return;
    }

    float edge = 1.0 - smoothstep(0.64, 1.0, abs(vUv.y));
    float tipFade = smoothstep(0.0, 0.06, vUv.x) * (1.0 - smoothstep(0.94, 1.0, vUv.x));
    float alpha = vAlpha * edge * tipFade;
    vec3 color = vColor * (0.72 + vGlow * 0.42);

    gl_FragColor = vec4(color, alpha);
}
`;

const LOGO_PATH =
    'M22.4869 10.3595C22.5983 9.46653 22.6561 8.5575 22.6561 7.63508V1.52588e-05H0V12.6261C1.27664 12.5752 2.42442 12.3958 3.45674 12.1227C7.04369 11.1721 9.22513 9.08096 10.4991 7.26959C11.7086 5.54926 12.1006 4.08062 12.1006 4.08062C12.1395 5.2467 12.0832 6.30701 11.9462 7.27361C11.0441 13.6489 6.65439 15.8619 3.45674 16.6223C1.5062 17.0869 0 17.0106 0 17.0106V29.48H2.2942C2.68485 29.4519 3.07281 29.413 3.45808 29.3648C12.9933 28.172 20.625 20.881 22.3084 11.5309V29.4786H36.2414V10.3595H22.4869Z';

const SVG_VIEWBOX = { width: 37, height: 30 };
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (edge0, edge1, value) => {
    const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
};

function mulberry32(seed) {
    return () => {
        let t = (seed += 0x6d2b79f5);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function createLogoSampler() {
    const scale = 16;
    const canvas = document.createElement('canvas');
    const width = SVG_VIEWBOX.width * scale;
    const height = SVG_VIEWBOX.height * scale;
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d', { willReadFrequently: true });
    const path = new Path2D(LOGO_PATH);

    context.scale(scale, scale);
    context.fillStyle = '#ffffff';
    context.fill(path);

    const pixels = context.getImageData(0, 0, width, height).data;

    return (x, y) => {
        if (x < 0 || x > SVG_VIEWBOX.width || y < 0 || y > SVG_VIEWBOX.height) {
            return false;
        }

        const px = clamp(Math.floor(x * scale), 0, width - 1);
        const py = clamp(Math.floor(y * scale), 0, height - 1);
        return pixels[(py * width + px) * 4 + 3] > 32;
    };
}

function screenToCentered(x, y, width, height) {
    return [x - width * 0.5, y - height * 0.5];
}

function createParticle(homeX, homeY, kind, size, alpha, random) {
    return {
        homeX,
        homeY,
        x: homeX,
        y: homeY,
        vx: 0,
        vy: 0,
        kind,
        size,
        alpha,
        random,
    };
}

function generateScene(width, height, sampler) {
    const mobile = width < 720;
    const maxParticles = mobile ? 1200 : 4000;
    const desiredParticles = Math.min(maxParticles, Math.round((width * height) / (mobile ? 275 : 360)));
    const random = mulberry32(Math.round(width * 13 + height * 29 + (mobile ? 7 : 19)));

    const logoCenter = {
        x: width * (mobile ? 0.62 : 0.65),
        y: height * (mobile ? 0.69 : 0.5),
    };
    const logoWidth = clamp(width * (mobile ? 0.52 : 0.2), mobile ? 150 : 190, mobile ? 232 : 306);
    const logoHeight = logoWidth * (SVG_VIEWBOX.height / SVG_VIEWBOX.width);
    const logoBox = {
        left: logoCenter.x - logoWidth * 0.5,
        top: logoCenter.y - logoHeight * 0.5,
        width: logoWidth,
        height: logoHeight,
    };

    const rightBounds = mobile
        ? { left: width * 0.1, right: width * 0.94, top: height * 0.39, bottom: height * 0.93 }
        : { left: width * 0.48, right: width * 0.94, top: height * 0.14, bottom: height * 0.86 };
    const structuredTarget = desiredParticles * (mobile ? 0.52 : 0.56);
    const structuredArea = (rightBounds.right - rightBounds.left) * (rightBounds.bottom - rightBounds.top);
    const gridStep = clamp(Math.sqrt(structuredArea / structuredTarget), mobile ? 12 : 11, mobile ? 18 : 17);
    const logoStep = clamp(gridStep * 0.72, mobile ? 7 : 7.5, mobile ? 11 : 10.5);

    const particles = [];
    const logoIndices = [];
    const gridIndices = [];
    const chaosIndices = [];

    const isInsideLogo = (screenX, screenY) => {
        const x = ((screenX - logoBox.left) / logoBox.width) * SVG_VIEWBOX.width;
        const y = ((screenY - logoBox.top) / logoBox.height) * SVG_VIEWBOX.height;
        return sampler(x, y);
    };

    for (let y = logoBox.top; y <= logoBox.top + logoBox.height; y += logoStep) {
        for (let x = logoBox.left; x <= logoBox.left + logoBox.width; x += logoStep) {
            if (!isInsideLogo(x, y)) continue;
            const [homeX, homeY] = screenToCentered(x, y, width, height);
            const index = particles.length;
            const size = mobile ? lerp(2.8, 4.2, random()) : lerp(3.0, 4.9, random());
            particles.push(createParticle(homeX, homeY, 2, size, lerp(0.82, 1.0, random()), random()));
            logoIndices.push(index);
        }
    }

    const startX = rightBounds.left + ((logoCenter.x - rightBounds.left) % gridStep) * 0.35;
    for (let y = rightBounds.top; y <= rightBounds.bottom; y += gridStep) {
        for (let x = startX; x <= rightBounds.right; x += gridStep) {
            if (isInsideLogo(x, y)) continue;
            const [homeX, homeY] = screenToCentered(x, y, width, height);
            const index = particles.length;
            particles.push(createParticle(homeX, homeY, 1, lerp(1.8, mobile ? 3.1 : 3.4, random()), lerp(0.28, 0.62, random()), random()));
            gridIndices.push(index);
        }
    }

    const chaosTarget = clamp(desiredParticles - particles.length, Math.round(desiredParticles * 0.22), Math.round(desiredParticles * 0.42));
    const chaosBounds = mobile
        ? { left: width * 0.05, right: width * 0.54, top: height * 0.46, bottom: height * 0.92 }
        : { left: width * 0.04, right: width * 0.43, top: height * 0.13, bottom: height * 0.88 };

    for (let i = 0; i < chaosTarget; i += 1) {
        const bias = Math.pow(random(), 1.22);
        const x = lerp(chaosBounds.left, chaosBounds.right, bias) + (random() - 0.5) * gridStep * 1.8;
        const y = lerp(chaosBounds.top, chaosBounds.bottom, random()) + Math.sin(i * 1.71) * gridStep * random();
        const [homeX, homeY] = screenToCentered(x, y, width, height);
        const index = particles.length;
        particles.push(createParticle(homeX, homeY, 0, lerp(1.5, mobile ? 3.5 : 4.1, random()), lerp(0.18, 0.52, random()), random()));
        chaosIndices.push(index);
    }

    const capped = capParticles(particles, { logoIndices, gridIndices, chaosIndices }, maxParticles, random);
    const lines = generateLines(capped.particles, capped.indices, mobile, random);

    return {
        ...capped,
        lines,
        radius: mobile ? 150 : 220,
        reducedAlpha: mobile ? 0.86 : 1,
    };
}

function capParticles(particles, indices, maxParticles, random) {
    if (particles.length <= maxParticles) {
        return { particles, indices };
    }

    const keep = new Set(indices.logoIndices);
    const budget = maxParticles - keep.size;
    const gridBudget = Math.max(0, Math.round(budget * 0.64));
    const chaosBudget = Math.max(0, budget - gridBudget);

    sampleInto(indices.gridIndices, gridBudget, random).forEach((index) => keep.add(index));
    sampleInto(indices.chaosIndices, chaosBudget, random).forEach((index) => keep.add(index));

    const nextParticles = [];
    const remap = new Map();

    particles.forEach((particle, index) => {
        if (!keep.has(index)) return;
        remap.set(index, nextParticles.length);
        nextParticles.push(particle);
    });

    const remapList = (list) => list.map((index) => remap.get(index)).filter((index) => index !== undefined);

    return {
        particles: nextParticles,
        indices: {
            logoIndices: remapList(indices.logoIndices),
            gridIndices: remapList(indices.gridIndices),
            chaosIndices: remapList(indices.chaosIndices),
        },
    };
}

function sampleInto(indices, target, random) {
    if (indices.length <= target) return indices.slice();

    const decorated = indices.map((index) => ({ index, sort: random() }));
    decorated.sort((a, b) => a.sort - b.sort);
    return decorated.slice(0, target).map((item) => item.index);
}

function generateLines(particles, indices, mobile, random) {
    const sources = indices.chaosIndices.length ? indices.chaosIndices : indices.gridIndices;
    const targets = indices.logoIndices.length ? indices.logoIndices : indices.gridIndices;
    const lineCount = Math.min(mobile ? 72 : 176, sources.length, targets.length);
    const lines = [];

    for (let i = 0; i < lineCount; i += 1) {
        const sourceIndex = sources[Math.floor(random() * sources.length)];
        const targetIndex = targets[Math.floor(random() * targets.length)];
        const source = particles[sourceIndex];
        const target = particles[targetIndex];
        const controlT = lerp(0.38, 0.66, random());
        const lift = (random() - 0.5) * (mobile ? 90 : 150);

        lines.push({
            sourceIndex,
            startX: source.homeX,
            startY: source.homeY,
            targetX: target.homeX,
            targetY: target.homeY,
            controlX: lerp(source.homeX, target.homeX, controlT) + (random() - 0.5) * (mobile ? 56 : 108),
            controlY: lerp(source.homeY, target.homeY, 0.5) + lift,
            size: lerp(0.42, mobile ? 0.78 : 0.92, random()),
            alpha: lerp(0.22, mobile ? 0.42 : 0.5, random()),
            random: random(),
        });
    }

    return lines;
}

function buildParticleGeometry(gl, particles) {
    const count = particles.length;
    const current = new Float32Array(count * 2);
    const target = new Float32Array(count * 2);
    const control = new Float32Array(count * 2);
    const kind = new Float32Array(count);
    const size = new Float32Array(count);
    const random = new Float32Array(count);
    const alpha = new Float32Array(count);

    particles.forEach((particle, index) => {
        const offset = index * 2;
        current[offset] = particle.x;
        current[offset + 1] = particle.y;
        target[offset] = particle.homeX;
        target[offset + 1] = particle.homeY;
        control[offset] = particle.homeX;
        control[offset + 1] = particle.homeY;
        kind[index] = particle.kind;
        size[index] = particle.size;
        random[index] = particle.random;
        alpha[index] = particle.alpha;
    });

    const geometry = new Geometry(gl, {
        position: { size: 2, data: new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]) },
        uv: { size: 2, data: new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]) },
        index: { data: new Uint16Array([0, 1, 2, 2, 1, 3]) },
        aCurrent: { size: 2, data: current, instanced: 1, usage: gl.DYNAMIC_DRAW },
        aTarget: { size: 2, data: target, instanced: 1 },
        aControl: { size: 2, data: control, instanced: 1 },
        aKind: { data: kind, instanced: 1 },
        aSize: { data: size, instanced: 1 },
        aRandom: { data: random, instanced: 1 },
        aAlpha: { data: alpha, instanced: 1 },
    });

    return { geometry, current };
}

function buildLineGeometry(gl, lines) {
    const segments = 18;
    const strip = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= segments; i += 1) {
        const t = i / segments;
        strip.push(t, -1, t, 1);
        uvs.push(t, 0, t, 1);
    }

    for (let i = 0; i < segments; i += 1) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }

    const count = lines.length;
    const current = new Float32Array(count * 2);
    const target = new Float32Array(count * 2);
    const control = new Float32Array(count * 2);
    const kind = new Float32Array(count);
    const size = new Float32Array(count);
    const random = new Float32Array(count);
    const alpha = new Float32Array(count);

    lines.forEach((line, index) => {
        const offset = index * 2;
        current[offset] = line.startX;
        current[offset + 1] = line.startY;
        target[offset] = line.targetX;
        target[offset + 1] = line.targetY;
        control[offset] = line.controlX;
        control[offset + 1] = line.controlY;
        kind[index] = 0;
        size[index] = line.size;
        random[index] = line.random;
        alpha[index] = line.alpha;
    });

    const geometry = new Geometry(gl, {
        position: { size: 2, data: new Float32Array(strip) },
        uv: { size: 2, data: new Float32Array(uvs) },
        index: { data: new Uint16Array(indices) },
        aCurrent: { size: 2, data: current, instanced: 1, usage: gl.DYNAMIC_DRAW },
        aTarget: { size: 2, data: target, instanced: 1 },
        aControl: { size: 2, data: control, instanced: 1 },
        aKind: { data: kind, instanced: 1 },
        aSize: { data: size, instanced: 1 },
        aRandom: { data: random, instanced: 1 },
        aAlpha: { data: alpha, instanced: 1 },
    });

    return { geometry, current };
}

export class WolfpixelShader {
    constructor(container) {
        this.container = container;
        this.mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
        this.reducedMotion = this.mediaQuery.matches;
        this.logoSampler = createLogoSampler();
        this.pointer = { x: 0, y: 0, active: 0, eased: 0 };
        this.time = 0;
        this.lastTime = performance.now();
        this.raf = 0;
        this.resizeRaf = 0;
        this.particles = [];
        this.lines = [];
        this.disposers = [];
    }

    init() {
        this.renderer = new Renderer({
            dpr: this.getDpr(),
            alpha: false,
            depth: false,
            antialias: true,
            powerPreference: 'high-performance',
        });

        this.gl = this.renderer.gl;
        this.gl.clearColor(0, 0, 0, 1);
        this.container.appendChild(this.gl.canvas);

        this.uniforms = {
            uResolution: { value: [1, 1] },
            uMouse: { value: [0, 0] },
            uTime: { value: 0 },
            uMode: { value: 0 },
            uMouseActive: { value: 0 },
            uMouseRadius: { value: 220 },
            uReducedMotion: { value: this.reducedMotion ? 1 : 0 },
            uGlobalAlpha: { value: 1 },
        };

        this.particleProgram = this.createProgram(VERTEX_SHADER, FRAGMENT_SHADER, 0);
        this.lineProgram = this.createProgram(VERTEX_SHADER, FRAGMENT_SHADER, 1);

        this.bindEvents();
        this.resize();
        this.start();
        return this;
    }

    createProgram(vertex, fragment, mode) {
        const uniforms = {
            ...this.uniforms,
            uMode: { value: mode },
        };
        const program = new Program(this.gl, {
            vertex,
            fragment,
            uniforms,
            transparent: true,
            depthTest: false,
            depthWrite: false,
            cullFace: null,
        });

        program.setBlendFunc(this.gl.SRC_ALPHA, this.gl.ONE);
        return program;
    }

    bindEvents() {
        this.onResize = () => this.queueResize();
        this.onPointerMoveBound = (event) => this.onPointerMove(event);
        this.onPointerLeaveBound = () => this.onPointerLeave();
        this.onVisibilityChangeBound = () => this.onVisibilityChange();

        window.addEventListener('resize', this.onResize, { passive: true });
        window.addEventListener('pointermove', this.onPointerMoveBound, { passive: true });
        window.addEventListener('blur', this.onPointerLeaveBound, { passive: true });
        this.container.addEventListener('pointerleave', this.onPointerLeaveBound, { passive: true });
        document.addEventListener('visibilitychange', this.onVisibilityChangeBound);

        this.disposers.push(
            () => window.removeEventListener('resize', this.onResize),
            () => window.removeEventListener('pointermove', this.onPointerMoveBound),
            () => window.removeEventListener('blur', this.onPointerLeaveBound),
            () => this.container.removeEventListener('pointerleave', this.onPointerLeaveBound),
            () => document.removeEventListener('visibilitychange', this.onVisibilityChangeBound)
        );

        if ('ResizeObserver' in window) {
            this.resizeObserver = new ResizeObserver(() => this.queueResize());
            this.resizeObserver.observe(this.container);
            this.disposers.push(() => this.resizeObserver.disconnect());
        }

        if (typeof this.mediaQuery.addEventListener === 'function') {
            this.onMotionPreferenceBound = (event) => this.onMotionPreference(event.matches);
            this.mediaQuery.addEventListener('change', this.onMotionPreferenceBound);
            this.disposers.push(() => this.mediaQuery.removeEventListener('change', this.onMotionPreferenceBound));
        } else if (typeof this.mediaQuery.addListener === 'function') {
            this.onMotionPreferenceBound = (event) => this.onMotionPreference(event.matches);
            this.mediaQuery.addListener(this.onMotionPreferenceBound);
            this.disposers.push(() => this.mediaQuery.removeListener(this.onMotionPreferenceBound));
        }
    }

    getDpr() {
        return Math.min(window.devicePixelRatio || 1, 2);
    }

    queueResize() {
        cancelAnimationFrame(this.resizeRaf);
        this.resizeRaf = requestAnimationFrame(() => this.resize());
    }

    resize() {
        const width = Math.max(1, this.container.clientWidth);
        const height = Math.max(1, this.container.clientHeight);

        if (width < 2 || height < 2) return;

        this.renderer.dpr = this.getDpr();
        this.renderer.setSize(width, height);
        this.uniforms.uResolution.value = [width, height];

        const scene = generateScene(width, height, this.logoSampler);
        this.particles = scene.particles;
        this.lines = scene.lines;
        this.uniforms.uMouseRadius.value = scene.radius;
        this.uniforms.uGlobalAlpha.value = scene.reducedAlpha;

        const particleGeometry = buildParticleGeometry(this.gl, this.particles);
        const lineGeometry = buildLineGeometry(this.gl, this.lines);

        this.particleCurrent = particleGeometry.current;
        this.lineCurrent = lineGeometry.current;
        this.particleMesh = new Mesh(this.gl, {
            geometry: particleGeometry.geometry,
            program: this.particleProgram,
            frustumCulled: false,
            renderOrder: 2,
        });
        this.lineMesh = new Mesh(this.gl, {
            geometry: lineGeometry.geometry,
            program: this.lineProgram,
            frustumCulled: false,
            renderOrder: 1,
        });

        this.pointer.x = 0;
        this.pointer.y = 0;
        this.renderFrame(0);
    }

    onPointerMove(event) {
        const rect = this.container.getBoundingClientRect();
        const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
        this.pointer.x = event.clientX - rect.left - rect.width * 0.5;
        this.pointer.y = event.clientY - rect.top - rect.height * 0.5;
        this.pointer.active = inside ? 1 : 0;
    }

    onPointerLeave() {
        this.pointer.active = 0;
    }

    onVisibilityChange() {
        if (document.hidden) {
            cancelAnimationFrame(this.raf);
            this.raf = 0;
            return;
        }

        this.lastTime = performance.now();
        this.start();
    }

    onMotionPreference(matches) {
        this.reducedMotion = matches;
        this.uniforms.uReducedMotion.value = matches ? 1 : 0;
        this.pointer.active = 0;
        if (matches) {
            this.resetParticles();
            this.renderFrame(0);
        } else {
            this.start();
        }
    }

    start() {
        if (this.reducedMotion || this.raf || document.hidden) {
            if (this.reducedMotion) this.renderFrame(0);
            return;
        }

        this.raf = requestAnimationFrame((now) => this.tick(now));
    }

    tick(now) {
        this.raf = 0;
        const dt = Math.min(0.033, (now - this.lastTime) / 1000 || 0.016);
        this.lastTime = now;
        this.time += dt;

        this.updateParticles(dt);
        this.renderFrame(this.time);
        this.start();
    }

    resetParticles() {
        this.particles.forEach((particle, index) => {
            particle.x = particle.homeX;
            particle.y = particle.homeY;
            particle.vx = 0;
            particle.vy = 0;
            const offset = index * 2;
            this.particleCurrent[offset] = particle.x;
            this.particleCurrent[offset + 1] = particle.y;
        });

        this.syncLineStarts();
        this.markDynamicBuffers();
    }

    updateParticles(dt) {
        const radius = this.uniforms.uMouseRadius.value;
        const radiusSq = radius * radius;
        const spring = 1 - Math.pow(0.00038, dt);
        const damping = Math.pow(0.045, dt);

        this.pointer.eased += (this.pointer.active - this.pointer.eased) * (1 - Math.pow(0.001, dt));

        this.particles.forEach((particle, index) => {
            const offset = index * 2;
            const dx = this.pointer.x - particle.x;
            const dy = this.pointer.y - particle.y;
            const distSq = dx * dx + dy * dy;
            const magnetic = this.pointer.eased > 0.001 && distSq < radiusSq ? smoothstep(radius, 0, Math.sqrt(distSq)) : 0;
            const pull = particle.kind === 2 ? 0.08 : particle.kind === 1 ? 0.12 : 0.18;
            const targetX = particle.homeX + dx * magnetic * pull;
            const targetY = particle.homeY + dy * magnetic * pull;

            particle.vx += (targetX - particle.x) * spring;
            particle.vy += (targetY - particle.y) * spring;
            particle.vx *= damping;
            particle.vy *= damping;
            particle.x += particle.vx;
            particle.y += particle.vy;

            this.particleCurrent[offset] = particle.x;
            this.particleCurrent[offset + 1] = particle.y;
        });

        this.syncLineStarts();
        this.markDynamicBuffers();
    }

    syncLineStarts() {
        this.lines.forEach((line, index) => {
            const source = this.particles[line.sourceIndex];
            if (!source) return;
            const offset = index * 2;
            this.lineCurrent[offset] = source.x;
            this.lineCurrent[offset + 1] = source.y;
        });
    }

    markDynamicBuffers() {
        if (this.particleMesh) {
            this.particleMesh.geometry.attributes.aCurrent.needsUpdate = true;
        }
        if (this.lineMesh) {
            this.lineMesh.geometry.attributes.aCurrent.needsUpdate = true;
        }
    }

    renderFrame(time) {
        if (!this.lineMesh || !this.particleMesh) return;

        this.uniforms.uTime.value = time;
        this.uniforms.uMouse.value = [this.pointer.x, this.pointer.y];
        this.uniforms.uMouseActive.value = this.pointer.eased;

        this.renderer.render({ scene: this.lineMesh, clear: true, sort: false, frustumCull: false });
        this.renderer.render({ scene: this.particleMesh, clear: false, sort: false, frustumCull: false });
    }

    destroy() {
        cancelAnimationFrame(this.raf);
        cancelAnimationFrame(this.resizeRaf);
        this.disposers.forEach((dispose) => dispose());
        this.disposers = [];

        if (this.gl) {
            const loseContext = this.gl.getExtension('WEBGL_lose_context');
            if (loseContext) loseContext.loseContext();
        }

        if (this.gl?.canvas?.parentNode) {
            this.gl.canvas.parentNode.removeChild(this.gl.canvas);
        }
    }
}

export function createWolfpixelShader(target = '#wolfpixel-shader') {
    const container = typeof target === 'string' ? document.querySelector(target) : target;
    if (!container) return null;
    if (container.__wolfpixelShader) return container.__wolfpixelShader;

    const instance = new WolfpixelShader(container);
    container.__wolfpixelShader = instance;

    try {
        instance.init();
    } catch (error) {
        console.error(error);
        container.classList.add('wolfpixel-shader--fallback');
    }

    return instance;
}

function autoInit() {
    createWolfpixelShader('#wolfpixel-shader');
}

if (typeof window !== 'undefined') {
    window.WolfpixelShader = WolfpixelShader;
    window.createWolfpixelShader = createWolfpixelShader;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', autoInit, { once: true });
    } else {
        autoInit();
    }
}
