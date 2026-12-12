import { useEffect, useRef } from 'react';
import { FLOW_KINDS, type FlowKind, type SlideFlow } from '../../engine/types';

/** How many colours each style uses, and its starting colours. */
export const FLOW_COLORS: Record<FlowKind, string[]> = {
  waves: ['#2f5fae'],
  silk: ['#e0352b', '#f0a23a', '#c94bd8'],
  aurora: ['#19d3b0'],
  mesh: ['#ff5e62', '#ffb347', '#6a82fb', '#38d9a9'],
  dunes: ['#f28c38', '#3b1c4a'],
  lava: ['#ff4d6d', '#2b0a3d'],
  ripple: ['#4f7cff'],
  nebula: ['#7b5cff', '#ff5fa2'],
  ribbons: ['#ff6b6b', '#ffd93d', '#4dd4ff'],
  sunset: ['#2a1250', '#ff5e3a', '#ffc46b'],
};

const VERTEX = 'attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}';

// One shader, ten styles (k = index in FLOW_KINDS). All motion is a slow drift driven by t.
const FRAGMENT = `precision highp float;
uniform vec2 r;uniform float t;uniform float k;uniform vec3 c[4];varying vec2 v;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p*=2.03;a*=.5;}return s;}
float stars(vec2 q){vec2 g=floor(q*55.);vec2 f=fract(q*55.)-.5;float s=h(g);return step(.986,s)*smoothstep(.15,0.,length(f))*(.55+.45*sin(t*1.5+s*50.));}
void main(){
  vec2 p=v;float a=r.x/r.y;vec2 q=vec2(p.x*a,p.y);vec3 col;
  if(k<.5){ // waves: translucent layered shapes with light rims
    col=mix(vec3(0.),c[0]*.5,clamp(p.y*.8+(1.-p.x)*.3,0.,1.));
    for(int i=0;i<3;i++){float fi=float(i);
      float e=.18+.24*fi+.3*(p.x-.5)+.09*sin(q.x*2.2+t*.25+fi*1.9)+.04*sin(q.x*5.-t*.2+fi);
      float m=smoothstep(e+.004,e-.004,p.y);
      col=mix(col,c[0]*(.45+.25*fi)+vec3(.03),m*.45);
      col+=mix(c[0],vec3(1.),.5)*exp(-abs(p.y-e)*260.)*.22;}
  } else if(k<1.5){ // silk: smooth multicolour bands
    float w=p.y+.16*sin(q.x*2.4+t*.22)+.12*fbm(q*1.4+t*.04);
    col=mix(c[0],c[1],smoothstep(.22,.48,w));col=mix(col,c[2],smoothstep(.55,.8,w));
    col*=.82+.18*cos(w*11.);col=mix(col*.35,col,smoothstep(-.1,.25,w));
  } else if(k<2.5){ // aurora: glowing ribbon, haze and stars
    float y=.52+.17*sin(q.x*2.1+t*.18)+.05*sin(q.x*4.3-t*.13);float d=abs(p.y-y);
    col=c[0]*.06+c[0]*(exp(-d*11.)*.85+.3*fbm(q*2.5+vec2(t*.04,0.))*exp(-d*3.));
    col+=mix(c[0],vec3(1.),.6)*stars(q);
  } else if(k<3.5){ // mesh: four colours drifting around
    vec3 s=vec3(0.);float ws=0.;
    for(int i=0;i<4;i++){float fi=float(i);
      vec2 o=vec2(.5*a,.5)+vec2(.42*a*sin(t*.17+fi*1.7),.38*cos(t*.13+fi*2.3));
      float w=1./(pow(distance(q,o),2.)+.03);s+=c[i]*w;ws+=w;}
    col=s/ws;
  } else if(k<4.5){ // dunes: stacked hills
    col=mix(c[1],mix(c[0],vec3(1.),.25),p.y);
    for(int i=0;i<4;i++){float fi=float(i);
      float y=.62-.15*fi+.05*sin(q.x*(1.4+fi*.45)+t*.18+fi*2.);
      col=mix(col,mix(c[0],c[1],fi/3.)*(1.-.1*fi),smoothstep(y+.003,y-.003,p.y));}
  } else if(k<5.5){ // lava: slow merging blobs
    float f=0.;
    for(int i=0;i<5;i++){float fi=float(i);
      vec2 o=vec2(.5*a+.35*a*sin(t*.15+fi*2.1),.5+.4*sin(t*.11+fi*1.3));
      f+=.011/max(pow(distance(q,o),2.),.0004);}
    float m=smoothstep(.9,1.1,f);col=mix(c[1],c[0],m)+c[0]*.25*smoothstep(.4,1.,f)*(1.-m);
  } else if(k<6.5){ // ripple: soft rings from the centre
    float d=distance(q,vec2(.5*a,.45));
    col=mix(c[0]*.12,c[0],.5+.5*sin(d*11.-t*.5))*(1.1-d*.9);
  } else if(k<7.5){ // nebula: two-colour clouds and stars
    float f=fbm(q*2.+vec2(t*.03,-t*.02));float g=fbm(q*3.+f*2.-t*.02);
    col=c[0]*pow(f,2.)*1.5+c[1]*pow(g,3.)*1.6+mix(c[0],vec3(1.),.6)*stars(q);
  } else if(k<8.5){ // ribbons: thin lines of colour on dark
    col=mix(c[0],c[2],p.y)*.06;
    for(int i=0;i<3;i++){float fi=float(i);
      float y=.3+.2*fi+.09*sin(q.x*2.8+t*.3+fi*2.1);float d=abs(p.y-y);
      col+=c[i]*(smoothstep(.01,0.,d)*.7+exp(-d*22.)*.35);}
  } else { // sunset: sky gradient with a drifting horizon and sun glow
    col=mix(c[1],c[0],smoothstep(.35,1.,p.y+.05*sin(q.x*2.+t*.15)));
    col=mix(c[1]*.55,col,smoothstep(.2,.32,p.y+.03*sin(q.x*3.-t*.2)));
    float s=distance(q,vec2(.5*a,.42+.02*sin(t*.3)));
    col+=mix(c[2],vec3(1.),.3)*(smoothstep(.11,.07,s)*.35+exp(-s*6.)*.4);
  }
  gl_FragColor=vec4(col+(h(gl_FragCoord.xy)-.5)/255.,1.);
}`;

function rgb(hex: string): [number, number, number] {
  const value = /^#[0-9a-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : 0x808080;
  return [(value >> 16 & 255) / 255, (value >> 8 & 255) / 255, (value & 255) / 255];
}

/** The colours a style really uses: the slide's own, filled up from the style's defaults. */
export function flowColors(flow: SlideFlow): string[] {
  const defaults = FLOW_COLORS[flow.kind];
  return defaults.map((fallback, index) => flow.colors?.[index] ?? fallback);
}

/** Animated generated background (WebGL). Without WebGL it shows a plain gradient of the same colours. */
export function FlowBackground({ flow }: { flow: SlideFlow }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const colors = flowColors(flow);
  const key = `${flow.kind}|${colors.join(',')}|${flow.speed ?? 1}`;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    // preserveDrawingBuffer lets the share image (html-to-image) copy the current frame.
    const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: false });
    if (!gl) return;
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const attribute = gl.getAttribLocation(program, 'a');
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(gl.getUniformLocation(program, 'k'), FLOW_KINDS.indexOf(flow.kind));
    const palette = [0, 1, 2, 3].flatMap((index) => rgb(colors[index] ?? colors[0]));
    gl.uniform3fv(gl.getUniformLocation(program, 'c'), new Float32Array(palette));
    const time = gl.getUniformLocation(program, 't');
    const size = gl.getUniformLocation(program, 'r');
    const speed = flow.speed ?? 1;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches || speed === 0;
    const offset = 7 + Math.random() * 20; // start mid-motion, not at the same frame every time
    let frame = 0;
    const draw = (now: number) => {
      const scale = Math.min(window.devicePixelRatio || 1, 1.5);
      const width = Math.max(1, Math.round(canvas.clientWidth * scale));
      const height = Math.max(1, Math.round(canvas.clientHeight * scale));
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
      gl.viewport(0, 0, width, height);
      gl.uniform2f(size, width, height);
      gl.uniform1f(time, still ? offset : offset + now / 1000 * speed);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!still) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    // ponytail: the context is freed with the canvas; no loseContext() here, StrictMode re-runs effects on the same canvas.
    return () => cancelAnimationFrame(frame);
    // key holds every input that changes the picture
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return (
    <canvas
      key={key} // new picture, fresh canvas
      ref={ref}
      className="story-block-slide__bg story-block-slide__flow"
      aria-hidden="true"
      style={{ background: `linear-gradient(160deg, ${colors.join(', ')})` }}
    />
  );
}
