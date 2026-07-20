/* File Path: ui/VortexShaderCore.ts
   Role: WebGL Fluid Core Shader Program & Particle Advection Visualizer (FLL Native)
   System Standard: Law IV (Fractal Torsion Rendering) & Law V (Spectral Flow Array)
   Core Math: GLSL Matrix Projections, Vertex Velocity Mapping, Fragment Thermal Color Shifting
*/

export const VORTEX_VERTEX_SHADER = `
    attribute vec3 aPosition;
    attribute float aStagnation;
    
    uniform mat4 uProjectionMatrix;
    uniform float uTime;
    uniform float uDalethEntropy;
    
    varying float vStagnation;
    varying vec3 vPosition;

    void main() {
        vStagnation = aStagnation;
        vPosition = aPosition;
        
        // Inject 10.6% Daleth Stochastic Turbulence directly into the rendering vertices
        float jitter = sin(uTime * 39.420 + aPosition.y * 10.0) * uDalethEntropy * 0.05;
        vec3 perturbedPosition = vec3(aPosition.x + jitter, aPosition.y + jitter, aPosition.z);
        
        gl_Position = uProjectionMatrix * vec4(perturbedPosition, 1.0);
        gl_PointSize = 4.0 * (1.0 - aStagnation) + 1.0; // Deadlocked instructions shrink visually
    }
`;

export const VORTEX_FRAGMENT_SHADER = `
    precision mediump float;
    
    varying float vStagnation;
    varying vec3 vPosition;
    
    uniform vec3 uBaseColor; // Cyan theme (@topologyflux signature)
    
    void main() {
        // Linear code slop glows a harsh Laser Magenta if stagnated, else flows bright Cyan
        vec3 activeColor = mix(uBaseColor, vec3(1.0, 0.0, 0.5), vStagnation);
        
        // Radial alpha fade to render smooth particle circles
        float dist = distance(gl_PointCoord, vec2(0.5));
        if (dist > 0.5) discard;
        
        float alpha = smoothstep(0.5, 0.1, dist) * (1.0 - vStagnation * 0.4);
        gl_FragColor = vec4(activeColor, alpha);
    }
`;

export class VortexShaderCore {
    private gl: WebGLRenderingContext | null = null;
    private program: WebGLProgram | null = null;

    constructor(glContext: WebGLRenderingContext) {
        this.gl = glContext;
        this.initShaderProgram();
    }

    private compileShader(source: string, type: number): WebGLShader {
        const gl = this.gl!;
        const shader = gl.createShader(type)!;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            const info = gl.getShaderInfoLog(shader);
            gl.deleteShader(shader);
            throw new Error(`[GL_COMPILER_ERROR] Failed to compile shader: ${info}`);
        }
        return shader;
    }

    private initShaderProgram(): void {
        const gl = this.gl!;
        const vs = this.compileShader(VORTEX_VERTEX_SHADER, gl.VERTEX_SHADER);
        const fs = this.compileShader(VORTEX_FRAGMENT_SHADER, gl.FRAGMENT_SHADER);
        
        this.program = gl.createProgram()!;
        gl.attachShader(this.program, vs);
        gl.attachShader(this.program, fs);
        gl.linkProgram(this.program);

        if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
            throw new Error("[GL_LINK_ERROR] Failed to link WebGL fluid program pipeline.");
        }
    }

    public drawFrame(particleBuffer: Float32Array, stagnationBuffer: Float32Array, time: number): void {
        const gl = this.gl!;
        if (!this.program) return;

        gl.useProgram(this.program);

        // Bind raw physical buffers directly to GPU execution pipeline
        const positionLocation = gl.getAttribLocation(this.program, "aPosition");
        const posBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, particleBuffer, gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(positionLocation);
        gl.vertexAttribPointer(positionLocation, 3, gl.FLOAT, false, 0, 0);

        // Pass uniform matrix inputs
        const timeLocation = gl.getUniformLocation(this.program, "uTime");
        gl.uniform1f(timeLocation, time);

        const entropyLocation = gl.getUniformLocation(this.program, "uDalethEntropy");
        gl.uniform1f(entropyLocation, 0.106); // 10.6% Daleth anchor

        const colorLocation = gl.getUniformLocation(this.program, "uBaseColor");
        gl.uniform3f(colorLocation, 0.0, 0.9, 1.0); // Pure Cyan glow

        // Draw points vector directly on the canvas surface
        gl.drawArrays(gl.POINTS, 0, particleBuffer.length / 3);
    }
}
