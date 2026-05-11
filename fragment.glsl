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
