// The light behind the app at the top: a blue and an amber beam through haze,
// crossing as in the logo. WebGL; without it the page keeps its CSS gradient.
{
  const cv = document.getElementById('light');
  const gl = cv.getContext('webgl', {alpha: false, antialias: false});
  const FRAG = `precision highp float;
uniform vec2 size; uniform float t;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float haze(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+17.; a*=.5; } return s; }
// light at p from a lamp at o, aimed along angle a, w wide
float beam(vec2 p, vec2 o, float a, float w){
  vec2 d=p-o; float r=length(d), x=atan(d.x,-d.y)-a;
  float body=exp(-x*x/(w*w)), core=exp(-x*x/(w*w*.12));
  return (body*.55+core*.45)/(1.+r*r*1.1);
}
void main(){
  vec2 p=gl_FragCoord.xy/size.y; float W=size.x/size.y; p.x-=W*.5;
  float side=min(W*.46,1.05), sway=sin(t*.16)*.05;
  float aim=atan(side,.95);
  float drift=haze(p*vec2(2.2,3.)+vec2(t*.035,-t*.02));
  float fog=.35+1.15*smoothstep(.2,.8,haze(p*3.2+drift*1.6+vec2(-t*.03,t*.015)));
  float b=beam(p,vec2(-side,1.1), aim+sway,.17)*fog;
  float a=beam(p,vec2( side,1.1),-aim+sway,.17)*fog;
  vec3 c=vec3(.028,.034,.046);
  c+=vec3(.07,.46,.80)*b*1.15+vec3(.95,.48,.07)*a*1.0;
  c+=vec3(.9,.95,1.)*a*b*1.1;
  c*=mix(.45,1.,smoothstep(0.,.55,p.y));
  c=1.-exp(-c*1.25);
  c+=(hash(gl_FragCoord.xy+fract(t))-.5)/160.;
  gl_FragColor=vec4(c,1.);
}`;
  if (gl) {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) cv.remove();
    else {
      gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr); gl.useProgram(pr);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const uSize = gl.getUniformLocation(pr, 'size'), uT = gl.getUniformLocation(pr, 't');
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const draw = ms => { gl.uniform2f(uSize, cv.width, cv.height); gl.uniform1f(uT, 20 + ms / 1000); gl.drawArrays(gl.TRIANGLES, 0, 3); };
      let seen = true, last = 0;
      // haze is soft: half the pixels and 30 frames a second are enough
      const loop = ms => { if (!seen) return; if (ms - last > 30) { last = ms; draw(ms); } requestAnimationFrame(loop); };
      const ro = new ResizeObserver(() => {
        cv.width = Math.max(1, cv.clientWidth >> 1); cv.height = Math.max(1, cv.clientHeight >> 1);
        gl.viewport(0, 0, cv.width, cv.height); draw(calm ? 0 : performance.now());
      });
      ro.observe(cv);
      if (!calm) {
        const io = new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was) requestAnimationFrame(loop); });
        io.observe(cv);
        requestAnimationFrame(loop);
      }
    }
  } else cv.remove();
}
