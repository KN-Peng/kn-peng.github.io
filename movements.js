// The first two movements use matching sets of projected surface samples.
// Each sample carries a position, light, tangent, parallax band and atlas key.
const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec2 lateral;
layout(location=1) in vec4 side;
layout(location=2) in vec2 superior;
layout(location=3) in vec4 topview;
uniform vec2 viewport;
uniform float t, progression, dpr, magnification, origin, destination;
out float energy;
out float softness;
const float tau=6.283185307;
float hash(float n) {
  vec3 p=fract(vec3(n)*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float sq(float a){return a*a;}
float bell(float a){return exp(-a*a);}
float wave(float u){return sin(tau*u);}
vec2 turn(float a){return vec2(cos(a),sin(a));}
vec2 rot(vec2 v,float a) {vec2 c=turn(a);return vec2(dot(v,vec2(c.x,-c.y)),dot(v,c.yx));}
struct Grain {vec2 q; float light; float size; float blur;};
vec4 r;
vec3 s;
float ratio, mobile, z;
Grain surface(bool atlas) {
  vec4 f=atlas?topview:side;
  vec2 q=((atlas?superior:lateral)-.5)*1.17026786;
  float depth=f.x-.53;
  float alpha=f.y;
  vec2 tangent=turn(tau*(f.z-.5));
  float breath=sin(.57*t+q.y*4.+q.x*2.);
  float drift=sin(.37*t+q.x*6.-q.y*2.);
  float amp=.00105+.0034*pow(r.y,3.);
  float pulse=wave(.154*t+q.x*.9+q.y*.62+f.x*.23);
  // Traveling crests, glints, and a slow change of viewpoint
  q+=depth*vec2(.032*sin(.285*t),.015*cos(.317*t));
  q+=.0021*vec2(drift,breath)+tangent*amp*(sin(t*(.68+r.z)+tau*r.w)+pulse*.70);
  q+=turn(t*(.55+r.y)+r.x*tau)*(.00058+.0010*r.y);
  q=rot(q,.012*sin(t*.29));
  float i=.80+.48*r.x+.13*pulse+.14*wave(t*(.21+.19*r.w)+r.y)+.2*pow(max(pulse,0.),5.);
  float blur=0.;
  float size=(.91+.60*s.z+.35*r.y*r.y);
  if(atlas) {
    q+=vec2(.0045,.004)*sin(t*.65+f.w*tau);
    i*=.88+.29*cos(f.w*22.+t*.43)+.16*wave(.82*q.y+.094*t);
    float a=mix(min(.91,1.58/ratio),1.17,mobile);
    q=q*vec2(a,a*ratio)+mix(vec2(.781,.81),vec2(.622,.881),mobile);
    size*=mix(1.86,1.29,mobile);
    i*=.94-.16*mobile;
    blur=.75*smoothstep(.8,1.,q.y)+.42*smoothstep(.80,1.,q.x);
    i*=1.-.66*blur;
  } else {
    q.y*=.94;
    float w=min(.91,.782/ratio);
    q=q*vec2(w,w*ratio)+vec2(.50,mix(.403,.406,mobile));
    size*=.99;
  }
  float shine=pow(max(0.,wave(.32*t+r.y)),9.);
  if(r.w>.986){i+=shine*2.05; size*=1.2+shine*.4;}
  return Grain(q,(.029+.725*pow(alpha,1.45))*i,size,blur);
}
Grain detached(bool atlas) {
  // Stray particles leave the folds in loose, changing eddies.
  vec4 f=atlas?topview:side;
  vec2 q=((atlas?superior:lateral)-.5)*1.17026786;
  float a=r.x*tau;
  float k=pow(r.z,2.65);
  float d=.014+.31*k;
  float time=t*(.24+.18*r.w);
  float b=sin(q.x*12.+t*.42+r.w)+.16*cos(q.y*18.+t*.38);
  float scatter=s.y;
  vec2 wind=vec2(.68+.4*b+.20*sin(time),.36*b+.16*cos(time+s.x*4.));
  float e=1.;
  if(r.y<.64)q+=d*vec2(1.,.84)*turn(a+.77*sin(time));
  else{
    q+=d*wind*1.87;
    q.y-=.030*sin(19.*q.x+time);
    e=1.38;
  }
  float w=atlas?mix(min(.91,1.58/ratio),1.17,mobile):min(.91,.782/ratio);
  if(!atlas && r.y>.80) {
    float m=fract(r.x+.048*t);
    float phase=floor(s.y*3.);
    float a=1.2+phase*.62+time;
    q.x=.05+.89*m;
    q.y=-.063+.064*sin(m*6.-a*.97)+.029*cos(m*13.+a)+.087*(s.z-.5)*(.2+m)+.06*phase-.092*m;
    q.y+=.045*sin(4.*m+time)*m;
    e=1.87*(1.-smoothstep(.51,.96,m));
  }
  vec2 p=atlas?mix(vec2(.781,.81),vec2(.622,.881),mobile):vec2(.50,mix(.403,.406,mobile));
  q=p+q*vec2(w,w*ratio*(atlas?1.:.94));
  float light=(.15+.51*f.y)*(.8+.45*wave(t*.25+r.x))*(1.-k*.74)*e;
  if(!atlas)light*=1.-smoothstep(.59,.765,q.y);
  float blur=s.y>.974?.87:0.;
  return Grain(q,light*(.5+.7*s.x),1.15+s.x+(blur*3.),blur);
}
// Infer directed influence. A small focus sends pulses along several paths.
vec2 focus(){return mix(vec2(.257,.703),vec2(.225,.76),mobile);}
vec3 field(float x,float p){
  float y=.672+.151*p+.074*sin(x*6.9+1.6*p+1.2)+.063*sin(x*10.0-p*2.-.7);
  y+=.047*cos(p*5.0+x*7.0+.20*t)+.019*sin(x*14.-p*8.+.32*t);
  y+=.012*sin(x*18.+t*.54)*sin(p*12.);
  y+=.013*sin(x*28.+.46*t+p*4.);
  float e=smoothstep(.0,.12,abs(x-focus().x)+abs(p-.52)*.61);
  y=mix(focus().y,mix(y,.38+.59*y,mobile),e);
  return vec3(x,y,p);
}
vec2 terminal(float n){
  float k=mod(n,4.);
  vec2 end=k<.5?vec2(.865,.262):k<1.5?vec2(.699,.434):k<2.5?vec2(.83,.704):vec2(.559,.57);
  end+=vec2(.012*sin(.38*t+1.7*n),.018*cos(.42*t+n));
  end.y=mix(end.y,.32+.61*end.y,mobile);
  return end;
}
Grain inference() {
  float n=floor(s.x*4.);
  float x=r.x*1.16-.08;
  float p=r.y;
  float sz=.91+.95*s.y;
  vec2 q;float light;float blur;
  if(r.z<.63) {
    // A folded sheet with caustics where the surface turns away.
    p=mix(p,sqrt(p),.28);
    x+=sin(t*.47+p*7.)*.012;
    vec3 xyz=field(x,p);
    float slope=(field(x,p+.001).y-xyz.y)*1000.;
    float facing=1./(1.+abs(slope)*6.);
    float ridge=pow(.5+.5*cos(p*31.+x*3.+.39*t),6.);
    float v=length((xyz.xy-focus())*vec2(ratio,1.));
    float pulse=bell((v-.58*fract(.275*t))/.016)*exp(-v*4.5);
    light=(.029+.215*facing+.076*ridge+.21*pulse)*(.60+.97*r.w);
    light*=.56+.42*p;
    blur=smoothstep(.78,1.,p)+.60*(1.-smoothstep(.04,.22,p));
    q=xyz.xy;
    q.y+=(r.w-.5)*.0068+(s.z-.5)*(.007+.055*blur+.12*pow(s.y,9.));
    sz*=.80+.45*p+blur*1.2;
    light*=(1.0-.79*blur)*(.94-.26*mobile);
  }else if(r.z<.833) {
    float u=fract(r.x+t*(.075+.045*s.y));
    vec2 a=focus();vec2 b=terminal(n);
    float high=n<.5?.185:n<1.5?.155:n<2.5?.153:.085;
    float shape=sin(3.141593*pow(u,.72));
    float separation=(r.w-.5)*.087;
    float spread=pow(s.z,4.)*.042;
    q=mix(a,b,u);
    q.y-=shape*(high+.016*sin(t*.47+n));
    q.y+=shape*(separation*separation*9.+(s.y-.5)*spread);
    if(r.y<.21)q.y+=shape*(.011*floor(s.z*3.)-.012);
    q.x+=shape*(r.y-.5)*spread*.52;
    float phase=fract(t*.229-.128*n);
    float lit=bell((u-phase)/.054);
    light=(.125+.154*r.y+.60*lit)*(.86-.62*s.z);
    blur=.06;
    sz*=.81;
  }else {
    vec2 b=terminal(n);
    bool src=r.z>.941;
    vec2 pos=src?focus():b;
    float rad=pow(r.y,2.2)*(.092+.42*r.x*r.x);
    float a=tau*r.w+t*.35;
    float phase=fract(t*.229-.128*n);
    vec2 u=rot(turn(a)*vec2(rad,rad*(src?.40:.30)),src?-.16:-.49);
    q=pos+u*vec2(1./ratio,1.);
    light=(.24+.57*s.y)*exp(-rad*10.)*(src?1.:.72)*(.78+.6*bell((phase-.96)/.12));
    blur=.12+.51*rad;
  }
  return Grain(q,light,sz,blur);
}
// Each voice keeps its own phase and contour when paths meet.
Grain counterpoint() {
  float voice=floor(s.x*4.);
  float x=fract(r.x+t*(.021+.022*s.y)*(voice==2.?-1.:1.))*1.17-.085;
  float a=t*.314+voice*1.31;
  float p=r.y-.5;
  float bend=x*8.8+sin(x*11.+a)*.31+a*.62+p*3.;
  float fold=sin(bend)*(.46+.32*cos(x*12.1+voice*.91+a));
  float offset=.78*p+.41*sin(p*6.+x*8.1+a);
  float slope=abs(.78+2.46*cos(p*6.+x*8.1+a));
  float size=.94+1.0*r.w;
  float y;
  if(voice<.5){
    y=.539-.219*x+.075*sin(x*11.-.91+.52*sin(a))+.031*cos(x*16.+a);
  }else if(voice<1.5){
    y=.713-.363*x+.118*sin(x*9.9-.8+.38*sin(a))+.032*cos(x*19.4+.45*cos(a));
  }else if(voice<2.5) {
    y=.423+.197*x+.103*sin(x*9.3+.13+.63*sin(a))+.049*sin(x*12.6+.17+.63*sin(a));
  }else{
    y=.895+.048*sin(x*12.4+sin(a))+.021*sin(x*24.4+a);
  }
  float spread=.036+.107*sq(sin(x*7.73+voice*2.+.44*sin(a)));
  if(voice>2.5)spread*=.61;
  y+=spread*(offset+.49*fold+.25*p);
  y+=.007*sin(7.*a+21.*x+3.*p)+spread*.33*sin(7.*x+a+p*3.);
  float haze=pow(r.z,5.);
  y+=spread*haze*(s.z-.5)*1.82;
  float glint=bell((x-1.25*fract(t*.118+voice*.24)+.14)/.076);
  float light=.045+.145/(.24+slope)+.094*sq(cos(p*18.0+a))+.22*glint;
  light*=(.56+.72*r.w)*(1.-.78*haze);
  float blur=haze*.69;
  if(voice>2.5){light*=.59;blur+=.22;}
  if(s.y>.90){
    y-=(s.z-.5)*.28;
    light*=.55;
  }
  if(s.z<.12 && voice<3.){
    y+=.008*sin(18.*x+a);
    size*=.66;light*=2.35;
  }
  y+=.096*(1.-smoothstep(.27,.61,x))*(1.-smoothstep(.25,.6,y));
  y=mix(y,.34+.62*y,mobile);
  return Grain(vec2(x,y),light,size,blur);
}
Grain portrait(Grain g) {
  // Keep each cortical sample and its trajectory from the opening portrait.
  bool stacked=ratio<1.05;
  float span=stacked?min(.74,.365/ratio):min(.441,.745/ratio);
  vec2 center=stacked?vec2(.5,.255):vec2(.738,.50);
  vec2 q=(g.q-vec2(.5,mix(.403,.406,mobile)))/vec2(1.,ratio)/min(.91,.782/ratio);
  q.x+=.091*(side.x-.52);
  q=rot(q,-.087+.017*sin(t*.29));
  g.q=center+q*vec2(span,span*ratio);
  float density=span/min(.91,.782/ratio);
  g.size*=clamp(density,.63,1.05);
  g.light*=.97*min(1.,density*1.26);
  if(stacked)g.light*=1.-smoothstep(.39,.46,g.q.y);
  else g.light*=smoothstep(.444,.54,g.q.x);
  return g;
}
Grain movement(int chapter,bool free) {
  if(chapter<=2) {
    Grain g;
    if(free)g=detached(chapter==2);
    else g=surface(chapter==2);
    if(chapter==1)return portrait(g);
    return g;
  }
  if(chapter==3)return inference();
  return counterpoint();
}
void main(){
  float id=float(gl_VertexID);
  r=vec4(hash(id+.15),hash(id+392.33),hash(id+138.41),hash(id+224.58));
  s=vec3(hash(id+748.95),hash(id+578.62),hash(id+252.77));
  ratio=viewport.x/viewport.y;
  mobile=1.-smoothstep(.75,1.18,ratio);
  bool free=s.x<.123;
  int ch=int(origin);
  float k=progression;
  float delay=(r.w-.5)*.16;
  float u=smoothstep(.0,1.,clamp(k+k*(1.-k)*delay*4.,0.,1.));
  Grain grain=movement(ch,free);
  if(u>0. && origin!=destination){
    Grain g=movement(int(destination),free);
    float distance=sin(3.14159265*u);
    vec2 q=mix(grain.q,g.q,u);
    float dispersion=max(origin,destination)<1.5?.19:1.;
    q+=dispersion*distance*(vec2(.074*sin(8.*q.y+t*.34+.83*r.y),.058*cos(q.x*8.+.61*t+r.x))+.072*(r.xy-.5));
    grain=Grain(q,mix(grain.light,g.light,u)*(1.-.44*distance*dispersion),mix(grain.size,g.size,u),mix(grain.blur,g.blur,u)+.14*distance);
  }
  vec2 q=grain.q;
  float ft=clamp(magnification,.70,1.48);
  float d=grain.size*ft*(1.+grain.blur*1.35);
  float caption=1.-.87*(1.-smoothstep(.17,.49,q.x))*(1.-smoothstep(.33,.57,q.y));
  if(mobile>.5)caption=1.-.83*(1.-smoothstep(.31,.49,q.y));
  float attenuation=mix(1.,caption,mix(step(1.5,origin),step(1.5,destination),u));
  energy=grain.light*attenuation*min(1.,magnification*magnification/(ft*ft))*1.07;
  softness=grain.blur;
  gl_PointSize=max(1.,d*dpr);
  gl_Position=vec4(q*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
}`;

const fragment=`#version 300 es
precision highp float;
in float energy;
in float softness;
out vec4 pixel;
void main(){
  vec2 d=gl_PointCoord*2.-1.;
  float r=dot(d,d);
  if (r>=1.)discard;
  float l=mix(1.-smoothstep(.06,1.,r),exp(-4.7*r),min(softness,1.));
  pixel=vec4(vec3(energy*l),1.);
}`;
const sheet=`#version 300 es
out vec2 uv;
void main(){
 vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 uv=p;gl_Position=vec4(p*2.-1.,0.,1.);
}`;
const silver=`#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D scene;
uniform float focusLight,portraitLight,ratio;
out vec4 color;
void main(){
 float l=textureLod(scene,uv,0.).r;
 float soft=textureLod(scene,uv,1.36).r;
 float mist=textureLod(scene,uv,3.6).r;
 float glow=textureLod(scene,uv,5.4).r;
 vec2 p=uv-vec2(.5,.58);
 p.x*=ratio;
 float fog=exp(-dot(p,p)*6.);
 vec3 night=vec3(.004,.011,.024)+vec3(.009,.023,.041)*fog;
 // Let a soft pool of reflected light fade out beyond the folds.
 if(portraitLight>0.){
   bool narrow=ratio<1.05;
   vec2 center=narrow?vec2(.5,.745):vec2(.738,.5);
   float span=narrow?min(.74*ratio,.365):min(.441*ratio,.745);
   vec2 delta=(uv-center)*vec2(ratio,1.)/span;
   float haze=exp(-3.9*dot(delta,delta*vec2(1.,1.44)));
   float rim=textureLod(scene,uv,6.45).r;
   float indirect=1.-exp(-6.*rim);
   float edge=narrow?smoothstep(.54,.68,uv.y):smoothstep(.405,.56,uv.x);
   night+=portraitLight*edge*(vec3(.019,.044,.079)*haze+vec3(.029,.054,.095)*indirect);
 }
 float b=(.80*l+.56*soft+.46*mist+.34*glow);
 vec3 hue=mix(vec3(.53,.695,.89),vec3(.93,.97,1.),smoothstep(.29,1.48,b));
 vec3 light=hue*(b/(1.+.23*b*b));
 light+=.05*glow;
 vec2 f=vec2(.257,.297);
 float mb=1.-smoothstep(.75,1.18,ratio);
 f=mix(f,vec2(.225,.24),mb);
 float radius=length((uv-f)*vec2(ratio,1.));
 light+=vec3(.6,.78,1.)*(.49*exp(-radius*42.)+.32*exp(-radius*140.))*focusLight;
 light+=vec3(.022,.066,.102)*(mist+glow);
 color=vec4(night+light,1.);
}`;
export function startGPU(canvas, data) {
 const gl=canvas.getContext('webgl2',{alpha:false,depth:false,antialias:false,powerPreference:'low-power'});
 if(!gl)return null;
 function compile(type,src){
   const shader=gl.createShader(type);
   gl.shaderSource(shader,src);
   gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
   return shader;
 }
 function program(vs,fs){
   const prog=gl.createProgram();
   gl.attachShader(prog,compile(gl.VERTEX_SHADER,vs));
   gl.attachShader(prog,compile(gl.FRAGMENT_SHADER,fs));
   gl.linkProgram(prog);
   if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
   const uni={};
   for(const u of ['viewport','t','progression','origin','destination','focusLight','portraitLight','dpr','magnification','ratio']) uni[u]=gl.getUniformLocation(prog,u);
   return {prog,uni};
 }
 const draw=program(vertex,fragment),post=program(sheet,silver);
 const vao=gl.createVertexArray();
 gl.bindVertexArray(vao);
 data.forEach((buffer,i)=>{
   const b=gl.createBuffer();
   gl.bindBuffer(gl.ARRAY_BUFFER,b);
   gl.bufferData(gl.ARRAY_BUFFER,buffer,gl.STATIC_DRAW);
   gl.vertexAttribPointer(i*2,2,gl.UNSIGNED_SHORT,true,8,0);
   gl.vertexAttribPointer(i*2+1,4,gl.UNSIGNED_BYTE,true,8,4);
   gl.enableVertexAttribArray(i*2);gl.enableVertexAttribArray(i*2+1);
 });
 gl.bindVertexArray(null);
 const tex=gl.createTexture(),frame=gl.createFramebuffer();
 gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 let width,height,n,zoom,scale;
 function resize(w,h){
   scale=Math.min(devicePixelRatio*1.32,2.25,Math.sqrt(3890000/(w*h)));
   width=w;height=h;
   canvas.width=Math.round(w*scale);
   canvas.height=Math.round(h*scale);
   n=Math.min(data[0].byteLength/8,Math.floor(Math.max(77000,Math.min(w*1.10,h)*248)));
   zoom=Math.min(w*1.27,h)/845*Math.sqrt(208000/n);
   gl.viewport(0,0,canvas.width,canvas.height);
   gl.bindTexture(gl.TEXTURE_2D,tex);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,canvas.width,canvas.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
   gl.clearColor(0,0,0,1);
 }
 function render(time,from,to,progress){
   gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
   gl.clear(gl.COLOR_BUFFER_BIT);
   gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
   gl.useProgram(draw.prog);gl.bindVertexArray(vao);
   const u=draw.uni;
   gl.uniform2f(u.viewport,width,height);
   gl.uniform1f(u.t,time);gl.uniform1f(u.progression,progress);
   gl.uniform1f(u.origin,from);gl.uniform1f(u.destination,to);
   gl.uniform1f(u.dpr,scale);gl.uniform1f(u.magnification,zoom);
   gl.drawArrays(gl.POINTS,0,n);
   gl.bindVertexArray(null);
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.BLEND);
   gl.bindTexture(gl.TEXTURE_2D,tex);gl.generateMipmap(gl.TEXTURE_2D);
   gl.useProgram(post.prog);
   const focusLight=from===to ? Number(to===3) : from===3 ? 1-progress : to===3 ? progress : 0;
   gl.uniform1f(post.uni.focusLight,focusLight**2);
   const ramp=progress*progress*(3-2*progress);
   const portraitLight=from===to?Number(to===1):from===1?1-ramp:to===1?ramp:0;
   gl.uniform1f(post.uni.portraitLight,portraitLight);
   gl.uniform1f(post.uni.ratio,width/height);
   gl.uniform1f(post.uni.t,time);
   gl.drawArrays(gl.TRIANGLES,0,3);
 }
 return {resize,render};
}
