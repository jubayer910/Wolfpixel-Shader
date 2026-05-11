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
