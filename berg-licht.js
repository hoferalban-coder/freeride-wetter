// Skitag in 3D, Teil 1: Zeichenprogramme für die Grafikkarte (WebGL 2) und kleine Rechenhelfer
const BERG = {};
{
BERG.LUFT = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D;
uniform vec3 uAug,uSonne,uLichtR,uLichtF,uZenit,uHorizont,uGlut,uAmbient;
uniform float uNebel,uBel,uNacht,uZeit,uNebelH;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float rau(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*rau(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float r3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 himmel(vec3 d){
  float y=clamp(d.y,0.,1.),h=pow(1.-y,4.5); vec3 c=mix(uZenit,uHorizont,h);
  float s=max(dot(d,uSonne),0.),f=max(dot(normalize(d.xz+1e-5),normalize(uSonne.xz+1e-5)),0.);
  c+=uGlut*(pow(s,6.)*.28*(1.-y*.6)+pow(s,40.)*.35+pow(s,400.)*.9);
  c+=uGlut*f*f*pow(1.-y,14.)*.35;                                  // heller Streifen auf der Sonnenseite
  c+=vec3(.32,.13,.2)*uGlut.r*(1.-f)*smoothstep(0.,.08,y)*smoothstep(.3,.08,y)*smoothstep(.12,-.06,uSonne.y)*.5; // Venusgürtel
  return c;}
vec3 dunst(vec3 c,vec3 p){
  vec3 v=p-uAug;float D=length(v);vec3 d=v/max(D,1e-3);
  float hm=exp(-max((uAug.y+p.y)*.5-uNebelH,0.)/1100.),f=1.-exp(-D*uNebel*hm);
  vec3 n=himmel(normalize(vec3(d.x,max(d.y,0.)*.4+.045,d.z)));return mix(c,n,f);}
vec3 aus(vec3 c){c*=uBel;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
`;
// Höhe aus Feinraster (1024) und Fernraster (512)
BERG.HOEHE = `
uniform highp sampler2D uHoehe,uFern;uniform vec2 uFernV;
float hNah(vec2 p){vec2 u=(p+3584.)/7.-.5;u=clamp(u,vec2(0.),vec2(1022.999));ivec2 i=ivec2(u);vec2 f=u-vec2(i);
  return mix(mix(texelFetch(uHoehe,i,0).r,texelFetch(uHoehe,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uHoehe,i+ivec2(0,1),0).r,texelFetch(uHoehe,i+ivec2(1,1),0).r,f.x),f.y);}
float hFern(vec2 p){vec2 u=(p-uFernV+32000.)/125.-.5;u=clamp(u,vec2(0.),vec2(510.999));ivec2 i=ivec2(u);vec2 f=u-vec2(i);
  return mix(mix(texelFetch(uFern,i,0).r,texelFetch(uFern,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uFern,i+ivec2(0,1),0).r,texelFetch(uFern,i+ivec2(1,1),0).r,f.x),f.y);}
float hAll(vec2 p){return max(abs(p.x),abs(p.y))<3576.?hNah(p):hFern(p);}
`;
BERG.WOLKE = `
uniform sampler3D uRausch;uniform float uWolken,uBasis,uDicke,uDicht;uniform vec3 uDrift;
float wolke(vec3 p,bool fein){
  float h=(p.y-uBasis)/uDicke;if(h<=0.||h>=1.)return 0.;
  vec3 q=p+uDrift;float n=texture(uRausch,vec3(q.x,q.y*.55,q.z)/9500.).r;
  float prof=smoothstep(0.,.14,h)*smoothstep(1.,.35,h);
  float d=n-(1.-uWolken)*1.02+(prof-1.)*(.34-.14*uWolken);if(d<=0.)return 0.;
  if(fein){float e=texture(uRausch,q/1500.+.3).g*.65+texture(uRausch,q/520.).g*.35;d-=(1.-e)*.2*(1.-smoothstep(.0,.5,d));}
  return clamp(d*5.,0.,1.)*prof*uDicht;}
float wolkenschatten(vec3 p){if(uWolken<.03||uLichtR.y<.03)return 1.;
  float t=(uBasis+uDicke*.35-p.y)/uLichtR.y;if(t<0.)return 1.;vec3 q=p+uLichtR*min(t,14000.);
  return mix(1.,.16,smoothstep(0.,.55,wolke(vec3(q.x,uBasis+uDicke*.35,q.z),false)));}
`;
const kopf = BERG.LUFT, hoch = BERG.HOEHE, wolk = BERG.WOLKE, vs = k => "#version 300 es\nprecision highp float;precision highp int;precision highp sampler3D;\n" + k;
BERG.P = {};
// Gelände ---------------------------------------------------------------------
BERG.P.boden = [vs(`${hoch}
layout(location=0) in vec3 aG;layout(location=1) in vec3 aK;uniform mat4 uVP;uniform float uTeil;out vec3 vP;
void main(){vec2 p=aK.xy+aG.xy*aK.z;p=clamp(p,vec2(-3580.),vec2(3580.));float h=uTeil<.5?hNah(p):0.;vP=vec3(p.x,h,p.y);
  gl_Position=uVP*vec4(p.x,h-aG.z*60.,p.y,1.);}`), kopf + hoch + wolk + `
in vec3 vP;out vec4 o;
uniform sampler2D uNorm,uFein,uFels,uMaske,uSchatten,uEreignis,uPiste;uniform vec3 uFelsF;uniform float uNeu,uGrenze,uSpur,uBaumS,uEZeit,uFrisch;uniform vec4 uEBox;uniform vec4 uLampe[6];uniform vec4 uFig[8];uniform vec4 uZug[28];uniform vec4 uHeikel[4];uniform float uRot,uRotAb;uniform vec3 uLampeF;
void main(){
  vec2 u=(vP.xz+3584.)/7168.;float D=distance(vP,uAug);
  vec3 n0=texture(uNorm,u).xyz*2.-1.;n0.y=sqrt(max(1.-dot(n0.xz,n0.xz),.0));n0=normalize(n0);
  float e=1./2048.,f0=texture(uFein,u).r,fx=texture(uFein,u+vec2(e,0)).r-texture(uFein,u-vec2(e,0)).r,fz=texture(uFein,u+vec2(0,e)).r-texture(uFein,u-vec2(0,e)).r;
  vec3 pk=texture(uPiste,u).rgb;float glatt=smoothstep(-2.,3.,(pk.g*255.-128.)/3.);vec3 n=normalize(n0+vec3(-fx,0,-fz)*mix(1.55,.35,smoothstep(260.,40.,D))*(1.-.93*glatt));
  vec3 m=texture(uMaske,u).rgb;float fels=texture(uFels,u).r,sd=0.,la=0.,ao=m.b*m.b*.75+.25*m.b;
  float nah=smoothstep(900.,60.,D),nn=smoothstep(170.,15.,D);
  // Kleinstruktur, damit der Schnee auch aus der Nähe lebt
  vec2 q=vP.xz;float w1=0.;
  // Piste: Abstand zum Rand (sd) und zur Mittellinie (la) in Metern
  sd=(pk.g*255.-128.)/3.;la=(pk.b*255.-128.)/3.;float piste=smoothstep(-1.,1.,sd+(rau(q*.45)-.5)*1.6);
  if(D<1400.){float a=fbm(q*.045),b=fbm(q*.045+vec2(.07,0)),c=fbm(q*.045+vec2(0,.07));n=normalize(n+vec3(a-b,0,a-c)*nah*1.5*(1.-piste*.95));
    if(D<200.){float s=.35;vec2 g=q*.55;a=rau(g)+.4*rau(g*3.1);b=rau(g+vec2(s,0))+.4*rau(g*3.1+vec2(s,0));c=rau(g+vec2(0,s))+.4*rau(g*3.1+vec2(0,s));n=normalize(n+vec3(a-b,0,a-c)*nn*mix(.2,.035+uSpur*.07,piste));}}
  float fw=smoothstep(.9,.62,n0.y)*smoothstep(5200.,1500.,D),kl=0.,kf=0.;
  if(fw>.01){vec3 g=vec3(vP.x*.035,vP.y*.02,vP.z*.035);kl=r3(g)*.55+r3(g*2.7)*.3+r3(g*7.)*.15*smoothstep(1800.,400.,D);vec3 b=vec3(r3(g*2.7+vec3(.35,0,0))-r3(g*2.7-vec3(.35,0,0)),0.,r3(g*2.7+vec3(0,0,.35))-r3(g*2.7-vec3(0,0,.35)));n=normalize(n-b*fw*.75);
    if(D<900.){vec3 t=vP*vec3(.22,.12,.22);kf=r3(t)*.6+r3(t*3.)*.4;b=vec3(r3(t+vec3(.4,0,0))-r3(t-vec3(.4,0,0)),0.,r3(t+vec3(0,0,.4))-r3(t-vec3(0,0,.4)));n=normalize(n-b*fw*.6*smoothstep(900.,200.,D));}}
  float steil=n0.y+(f0-.5)*.45+(kl-.5)*.34*fw+(kf-.5)*.12*fw*smoothstep(900.,300.,D);
  float s=smoothstep(.50-.07*uNeu,.72-.08*uNeu,steil+(fels-.5)*-.16+(fbm(q*.02)-.5)*.13);
  float grenze=smoothstep(uGrenze-160.,uGrenze+220.,vP.y+(fbm(q*.008)-.5)*260.);s*=grenze;s=max(s,piste*smoothstep(uGrenze-500.,uGrenze-250.,vP.y));
  vec3 schnee=vec3(.86,.9,.95);
  vec3 stein=uFelsF*(.35+1.25*fels)*(.72+.45*rau(vec2(vP.y*.055+fbm(q*.012)*3.,q.x*.004)))*mix(1.,.55+.9*kl,fw);
  vec3 wiese=mix(vec3(.095,.085,.055),vec3(.06,.07,.035),rau(q*.02))*(.6+.8*fels);stein=mix(wiese,stein,smoothstep(.0,.35,1.-steil-.28+smoothstep(1700.,2300.,vP.y)*.4));
  stein=mix(stein,stein*.5+vec3(.4),(.12+.34*uNeu)*smoothstep(.2,.8,rau(q*.05))*grenze);
  vec3 alb=mix(stein,schnee,s);
  m.r*=1.-piste;float wald=m.r*smoothstep(500.,2600.,D)*.9+m.r*.25;vec3 wf=mix(vec3(.022,.04,.028),vec3(.42,.47,.5),uBaumS*(.35+.4*rau(q*.09)));alb=mix(alb,wf,wald);s*=1.-wald;
  // zerfahrene Piste, Raupenrillen
  if(piste>.01&&D<3200.){float g=1./1024.;vec2 L=vec2(texture(uPiste,u+vec2(g,0)).b-texture(uPiste,u-vec2(g,0)).b,texture(uPiste,u+vec2(0,g)).b-texture(uPiste,u-vec2(0,g)).b)*255./42.;float gut=smoothstep(34.,20.,abs(la))*smoothstep(.45,.8,length(L))*smoothstep(1.6,1.2,length(L))*piste;L/=max(length(L),.01);
    float b=la/5.4+.5,fb=fract(b)-.5,bahn=mod(floor(b),2.)*2.-1.,frisch=1.-uSpur*.75,fern=smoothstep(3200.,900.,D);
    alb*=1.+bahn*.03*frisch*gut*fern;                                                     // Bahnen der Pistenraupe, wie gemähter Rasen
    float na=(.5-abs(fb))*5.4,nw=.1+D*.0012;alb*=1.-.1*smoothstep(nw*2.,0.,na)*gut*frisch*smoothstep(1300.,200.,D);n=normalize(n+vec3(L.x,0,L.y)*sign(fb)*smoothstep(nw*3.,0.,na)*.28*gut*frisch*smoothstep(700.,80.,D));
    float ri=cos(la*18.)*smoothstep(75.,14.,D)*(1.-uSpur*.85);n=normalize(n+vec3(L.x,0,L.y)*ri*.17*gut);alb*=1.-.045*(.5+.5*sin(la*18.))*smoothstep(75.,14.,D)*(1.-uSpur*.85)*gut;   // Rillen
    float sp=rau(vec2(la*1.5+fbm(q*.03)*3.5,la*.05+fbm(q*.013)*4.)),sf=rau(vec2(la*6.+fbm(q*.05)*9.,3.));alb*=1.-piste*uSpur*(.1*sp*smoothstep(1500.,200.,D)+.07*sf*smoothstep(160.,20.,D));n=normalize(n+vec3(L.x,0,L.y)*((sp-.5)*.09*smoothstep(500.,60.,D)+(sf-.5)*.08*smoothstep(110.,15.,D))*uSpur*piste);
    float kn=smoothstep(2.4,.2,abs(sd));n=normalize(n+vec3(L.x,0,L.y)*sign(la)*kn*.3*smoothstep(900.,60.,D));}
  alb*=1.-.05*smoothstep(-3.5,-1.,sd)*smoothstep(.6,-1.,sd)*smoothstep(2200.,300.,D);
  // Lawinenspur
  float l0=1.;vec2 eu=(vP.xz-uEBox.xy)/uEBox.zw;float ab=0.;if(uEZeit>0.&&eu.x>0.&&eu.y>0.&&eu.x<1.&&eu.y<1.){vec4 ev=texture(uEreignis,eu);float da=smoothstep(.0,.03,uEZeit-ev.r)*smoothstep(.04,.3,ev.g);
    float an=ev.b*step(.004,uEZeit);float kn=fbm(q*.16);ab=max(da,an*.8);alb=mix(alb,vec3(.6,.64,.69)*(.72+.5*kn),ab*.85*max(s,.4));n=normalize(n+vec3(kn-.5,0,fbm(q*.16+9.)-.5)*ab*1.1);
    float kb=ev.b+(kn-.5)*.16,kante=smoothstep(.3,.42,kb)*(1.-smoothstep(.42,.58,kb))*(1.-smoothstep(.1,.45,ev.g));alb*=1.-kante*.62*step(.004,uEZeit);l0=1.-.5*smoothstep(.0,.05,uEZeit-ev.r)*(1.-smoothstep(.1,.35,uEZeit-ev.r))*smoothstep(.05,.3,ev.g);}
  vec4 sh=texture(uSchatten,u);float sch=sh.r*wolkenschatten(vP);
  float nl=dot(n,uLichtR),diff=max(mix(nl,dot(n0,uLichtR),.25),0.)*smoothstep(-.02,.1,dot(n0,uLichtR));
  float fs=1.;if(D<900.)for(int i=0;i<8;i++){vec3 g=uFig[i].xyz-vP;float k=uFig[i].w;if(k<=0.||dot(g,g)>3600.*k)continue;vec3 a=cross(uLichtR,vec3(0,1,0));a/=max(length(a),1e-3);float s1=abs(dot(g,a));vec3 e=cross(a,uLichtR);float hh=-dot(g,e);
      fs*=1.-.85*smoothstep(.42*k,.2*k,s1)*smoothstep(-.1*k,.1*k,hh)*smoothstep(1.85*k,1.6*k,hh)*step(-.5,dot(g,uLichtR)+1.);}
  sch*=fs*l0;
  if(D<160.){float t=0.;for(int i=0;i<27;i++){vec2 a=uZug[i].xy,b=uZug[i+1].xy,e=b-a;float L=dot(e,e);if(L<.01||L>900.)continue;float k=dot(q-a,e)/L;if(k<-.04||k>1.04)continue;float d=abs(length(q-a-e*k)-.17);t=max(t,smoothstep(.11,.03,d)*uZug[i].z);}alb*=1.-t*.3*s;diff*=1.-t*.35;}
  vec3 l=uLichtF*diff*sch+uAmbient*ao*(.62+.38*n.y)*1.05;
  l+=(uLichtF*.055+uAmbient*.12)*s*max(uLichtR.y+.1,0.);                         // Licht von Schnee zu Schnee
  vec3 c=alb*l;
  vec3 v=normalize(uAug-vP),hv=normalize(v+uLichtR);
  c+=uLichtF*sch*s*pow(max(dot(n,hv),0.),24.)*.05;
  if(D<70.&&s>.4){vec2 g=floor(q*16.);float k=hash(g),t=pow(max(dot(normalize(n+(vec3(hash(g+3.),hash(g+7.),hash(g+13.))-.5)*1.1),hv),0.),90.);c+=uLichtF*sch*step(.95,k)*t*5.*smoothstep(70.,12.,D)*(.5+uFrisch)*smoothstep(.5,.1,length(fract(q*16.)-.5));}
  for(int i=0;i<6;i++){vec3 d=uLampe[i].xyz-vP;float r=dot(d,d);c+=alb*uLampeF*uLampe[i].w*max(dot(n,normalize(d+vec3(0,4,0))),0.)*900./(r+500.)*exp(-r/90000.);}
  // Vorab berechnete Hänge nahe am Skigebiet (Rot-Kanal: ab welcher Stufe), Richtung und Höhe müssen zum Lagebericht passen
  if(uRot>0.){float an=mod(atan(n0.x,-n0.z)/.7853982+8.5,8.),tr=0.;int sk=int(an);for(int i=0;i<4;i++){vec4 g=uHeikel[i];if(g.z<.5)continue;if((int(g.z+.5)>>sk&1)==1)tr=max(tr,smoothstep(g.x-40.,g.x+40.,vP.y)*smoothstep(g.y+40.,g.y-40.,vP.y));}
    tr=max(tr,smoothstep(.8,.9,pk.r));float f=smoothstep(uRotAb-.05,uRotAb+.05,pk.r)*tr*uRot;f*=.46+.16*step(.5,fract((q.x+q.y+vP.y)*.022))+.3*smoothstep(uRotAb+.17,uRotAb+.05,pk.r);c=mix(c,vec3(1.25,.09,.05)*(dot(c,vec3(.34))*.75+.13),f);}
  o=vec4(aus(dunst(c,vP)),1.);}`];
BERG.P.ferne = [vs(`${hoch}
layout(location=0) in vec2 aG;uniform mat4 uVP;out vec3 vP;
void main(){vec2 p=aG*64000.-32000.+uFernV;float h=hFern(p);float r=max(abs(p.x),abs(p.y));float innen=smoothstep(3650.,3380.,r);
  h-=innen*700.;float er=dot(p,p)/12742000.;vP=vec3(p.x,h-er,p.y);gl_Position=uVP*vec4(vP,1.);}`), kopf + hoch + wolk + `
in vec3 vP;out vec4 o;uniform float uGrenze,uNeu,uBaumS;uniform vec3 uFelsF;
void main(){vec2 q=vP.xz;float E=90.;vec3 n=normalize(vec3(hFern(q-vec2(E,0))-hFern(q+vec2(E,0)),1.5*E,hFern(q-vec2(0,E))-hFern(q+vec2(0,E))));float r=fbm(q*.004),r2=fbm(q*.0011);
  float a=fbm(q*.0032),b=fbm(q*.0032+vec2(.2,0)),c0=fbm(q*.0032+vec2(0,.2));n=normalize(n+vec3(a-b,0,a-c0)*.8);
  float s=smoothstep(.5,.7,n.y+(r-.5)*.22+.06*uNeu),wald=smoothstep(2050.,1750.,vP.y+(r2-.5)*500.)*smoothstep(900.,1150.,vP.y+(r-.5)*300.);
  s*=smoothstep(uGrenze-200.,uGrenze+250.,vP.y+(r-.5)*300.);
  vec3 alb=mix(mix(vec3(.06,.062,.04),uFelsF*.6,smoothstep(1500.,2100.,vP.y)),vec3(.86,.9,.95),s);
  alb=mix(alb,mix(vec3(.025,.042,.03),vec3(.36,.41,.44),uBaumS*.6),wald*.85);
  float sch=wolkenschatten(vP);vec3 c=alb*(uLichtF*max(dot(n,uLichtR),0.)*sch+uAmbient*(.6+.35*n.y));
  o=vec4(aus(dunst(c,vP)),1.);}`];
// Schatten der Berge: Strahl zur Sonne durch das Höhenfeld -----------------------
const voll = vs(`out vec2 vU;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vU=p*.5+.5;gl_Position=vec4(p,.99999,1.);}`);
BERG.P.schatten = [voll, `#version 300 es
precision highp float;precision highp int;in vec2 vU;out vec4 o;uniform vec3 uLichtR;${hoch}
void main(){vec2 p=vU*7168.-3584.;float h=hNah(p)+1.5,s=1.,t=10.;if(uLichtR.y<.004){o=vec4(0,0,0,1);return;}
  for(int i=0;i<72;i++){vec3 q=vec3(p.x,h,p.y)+uLichtR*t;if(q.y>3800.)break;float d=q.y-hAll(q.xz);s=min(s,.5+d*34./t);if(s<0.)break;t+=clamp(abs(d)*.7,9.+t*.02,420.);}
  o=vec4(smoothstep(0.,1.,clamp(s,0.,1.)),0,0,1);}`];
// Himmel -----------------------------------------------------------------------
BERG.P.himmel = [voll, kopf + `in vec2 vU;out vec4 o;uniform vec3 uR,uU,uV,uMond;uniform vec2 uTan;uniform float uMondL,uCirrus;uniform vec2 uCDrift;
void main(){vec2 p=vU*2.-1.;vec3 d=normalize(uV+uR*p.x*uTan.x+uU*p.y*uTan.y);vec3 c=himmel(d);
  float s=dot(d,uSonne);c+=uLichtF*smoothstep(.99994,.99998,s)*9.*step(-.02,uSonne.y);
  if(d.y>.02){vec2 q=d.xz/(d.y+.12)*1.2+uCDrift;float a=fbm(q*vec2(1.,2.6)+fbm(q*1.7)*1.3),k=smoothstep(.52,.86,a)*uCirrus*smoothstep(.02,.25,d.y);c=mix(c,uHorizont*.55+uLichtF*.2+uGlut*.25*pow(max(s,0.),3.),k*.6);}
  if(uNacht>.02&&d.y>0.){vec3 a=abs(d);vec2 g=a.y>a.x&&a.y>a.z?d.xz/d.y:a.x>a.z?d.yz/d.x+7.:d.xy/d.z+13.;g*=95.;vec2 i=floor(g),f=fract(g)-.5;float h=hash(i);
    vec2 v=vec2(hash(i+5.),hash(i+9.))-.5;float st=smoothstep(.09,.0,length(f-v*.7))*step(.955,h)*(.35+.65*fract(h*217.));st*=.75+.25*sin(uZeit*(2.+h*5.)+h*90.);
    float mi=pow(max(0.,1.-abs(dot(d,normalize(vec3(.5,.45,.74))))*2.6),2.)*fbm(d.xz*7.+d.y*4.);c+=(vec3(.85,.92,1.)*st*1.1+vec3(.05,.055,.075)*mi*.7)*uNacht*smoothstep(0.,.18,d.y);
    float m=dot(d,uMond);c+=vec3(1.,.97,.88)*uMondL*(smoothstep(.99985,.99991,m)*(1.1-.35*fbm(d.xz*260.))+pow(max(m,0.),900.)*.22+pow(max(m,0.),60.)*.035)*uNacht;}
  o=vec4(aus(c),1.);}`];
// Bäume --------------------------------------------------------------------------
// Jeder Baum ist ein Bild aus Blender (vier Fichten), das sich zur Kamera dreht. Rot: Licht, Grün: Schnee, Blau: Rundung
BERG.P.baum = [vs(`${hoch}
layout(location=0) in vec4 aG;layout(location=1) in vec3 aB;uniform mat4 uVP;uniform vec3 uAug,uU,uLichtR;uniform sampler2D uSchatten;uniform float uBaumS,uZeit,uSturm,uGrenze;out vec3 vP,vR,vZ;out vec2 vU;out float vS,vN,vF;
void main(){float h=aB.z,z=fract(aB.x*.137+aB.y*.291);vec2 b=aB.xy;float y=hNah(b);vec3 zu=uAug-vec3(b.x,y+h*.5,b.y);vec3 f=normalize(vec3(zu.x,0.,zu.z)+1e-4),r=vec3(f.z,0.,-f.x);float hoch=clamp(normalize(zu).y,0.,1.);
  vec3 o=normalize(mix(vec3(0,1,0),uU,hoch*.75));float w=h*(.5+.1*fract(z*17.));vec3 p=vec3(b.x,y-h*.02,b.y)+r*aG.x*w*.5+o*aG.y*h*1.04;p.x+=sin(uZeit*2.+z*20.)*uSturm*aG.y*aG.y*h*.03;
  float k=floor(fract(z*7.31)*4.);vU=vec2((k+.5+aG.x*.492*(z>.5?1.:-1.))*.25,1.-aG.y);vS=texture(uSchatten,(b+3584.)/7168.).r;vN=clamp(uBaumS*.92-.3*z,0.,1.)*smoothstep(uGrenze-250.,uGrenze+100.,y);vF=z;vR=r;vZ=f;vP=p;gl_Position=uVP*vec4(p,1.);}`), kopf + wolk + `in vec3 vP,vR,vZ;in vec2 vU;in float vS,vN,vF;out vec4 o;uniform sampler2D uFichte;
void main(){vec2 g=vU*vec2(512.,256.);float l=max(0.,.5*log2(max(dot(dFdx(g),dFdx(g)),dot(dFdy(g),dFdy(g)))));vec4 t=texture(uFichte,vU);if(t.a*(1.+l*.32)<.45)discard;
  float nx=(t.b-.5)*1.5*sign(.5-step(.5,1.-vF)+.0001);vec3 n=normalize(vR*nx+vZ*.55+vec3(0,.5,0));float li=smoothstep(.02,.75,t.r),s=t.g*smoothstep(1.-vN*1.05,1.25-vN*.95,li+.18*l*.3);
  vec3 a=mix(mix(vec3(.022,.042,.026),vec3(.05,.068,.034),vF)*(.25+1.5*li),vec3(.84,.87,.9),s);float d=max(dot(n,uLichtR)*.8+.2,0.);
  vec3 c=a*(uLichtF*d*vS*(.35+.8*li)*mix(.55,1.,wolkenschatten(vP))+mix(vec3(dot(uAmbient,vec3(.3,.45,.25))),uAmbient,.45)*(.24+.8*li));c*=mix(1.,.62,smoothstep(1200.,4200.,distance(vP,uAug)));o=vec4(aus(dunst(c,vP)),1.);}`];
// Dinge: Skifahrer, Gondeln, Häuser, Raupen, Schirme ---------------------------------
BERG.P.ding = [vs(`
layout(location=0) in vec4 aG;layout(location=1) in vec3 aN;layout(location=2) in vec4 aP;layout(location=3) in vec4 aQ;uniform mat4 uVP;uniform vec3 uLichtR,uLichtF,uAmbient;uniform sampler2D uSchatten;uniform float uNacht;uniform vec3 uFarbe[6];out vec3 vC;out vec3 vP;out vec3 vG;out vec3 vN;out float vL;flat out int vM;
vec3 f(float x){return pow(vec3(mod(floor(x/65536.),256.),mod(floor(x/256.),256.),mod(x,256.))/255.,vec3(2.2));}
void main(){float c=cos(aP.w),s=sin(aP.w),k=cos(aQ.x),l=sin(aQ.x);vec3 p=aG.xyz,n=aN;p=vec3(p.x*k-p.y*l,p.x*l+p.y*k,p.z);n=vec3(n.x*k-n.y*l,n.x*l+n.y*k,n.z);
  p*=aQ.y;p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);n=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c);p+=aP.xyz;int i=int(aG.w+.5);vec3 a=i==0?f(aQ.z):i==1?f(aQ.w):uFarbe[i-2];
  float sh=max(abs(aP.x),abs(aP.z))<3584.?texture(uSchatten,(aP.xz+3584.)/7168.).r:1.;vL=i==7?1.:0.;vG=aG.xyz;vN=n;vM=i+(aG.w>-1.&&aN.y>.8?100:0)+(abs(aN.x)>abs(aN.z)?200:0);
  vC=a*(uLichtF*max(dot(n,uLichtR)*.8+.2,0.)*sh+uAmbient*(.65+.35*n.y));vP=p;gl_Position=uVP*vec4(p,1.);}`), kopf + wolk + `in vec3 vC;in vec3 vP;in vec3 vG;in vec3 vN;in float vL;flat in int vM;out vec4 o;
void main(){vec3 c=vC*mix(.5,1.,wolkenschatten(vP));int m=vM%100;float D=distance(vP,uAug);
  // Holzbretter, Glas mit Spiegelung, weicher Schnee
  if(m==5&&D<260.){float x=vM>=200?vG.z:vG.x,b=vG.y*4.2,f=abs(fract(b)-.5),w=fwidth(b);c*=mix(1.,.5+.5*smoothstep(.5,.5-max(.07,w*1.5),f),smoothstep(.7,.2,w));c*=.82+.36*rau(vec2(x*.6+floor(b)*7.3,floor(b)*3.1))*smoothstep(260.,60.,D)+.12*rau(vec2(x*2.,vG.y*38.))*smoothstep(40.,8.,D);}
  if(m==7){vec3 r=reflect(normalize(vP-uAug),normalize(vN));float fr=.25+.6*pow(1.-abs(dot(normalize(vP-uAug),normalize(vN))),3.);c=mix(c*.35,uAmbient*(r.y>0.?mix(1.15,.75,r.y):.95)+uLichtF*pow(max(dot(r,uLichtR),0.),180.)*2.,fr);}
c+=vL*vec3(1.,.62,.24)*uNacht*.55;o=vec4(aus(dunst(c,vP)),1.);}`];
// Seile und Stützen: Striche mit Mindestbreite ------------------------------------
BERG.P.strich = [vs(`layout(location=0) in vec2 aG;layout(location=1) in vec4 aA;layout(location=2) in vec4 aB;uniform mat4 uVP;uniform vec2 uBild;out vec3 vP;out float vH;out float vA;out float vS;out vec3 vR;uniform vec3 uAug;
void main(){vS=aG.x;vec3 ri=cross(aB.xyz-aA.xyz,aA.xyz-uAug);vR=ri/max(length(ri),1e-3);vec4 a=uVP*vec4(aA.xyz,1.),b=uVP*vec4(aB.xyz,1.);vec4 p=aG.y<.5?a:b;vec2 d=normalize((b.xy/max(b.w,.1)-a.xy/max(a.w,.1))*uBild+1e-4);float px=aA.w*uBild.y*1.2/max(p.w,1.),w=max(px,1.15);vA=min(1.,max(px,.45)/1.15+.25);
  p.xy+=vec2(-d.y,d.x)*aG.x*w/uBild*p.w;vP=aG.y<.5?aA.xyz:aB.xyz;vH=aB.w;gl_Position=a.w<.5||b.w<.5?vec4(2,2,2,1):p;}`), kopf + `in vec3 vP;in float vH;in float vA;in float vS;in vec3 vR;out vec4 o;void main(){vec3 a=vec3(vH),z=normalize(uAug-vP),n=normalize(vR*vS*.96+normalize(z-vR*dot(z,vR))*sqrt(max(1.-vS*vS*.92,0.)));o=vec4(aus(dunst(a*(uLichtF*(max(dot(n,uLichtR),0.)*.8+.12)+uAmbient*(.8+.2*n.y)),vP)),vA);}`];
// Weiche Wölkchen: Staublawine, Schneefahnen, Rauch, Lichter ----------------------------
BERG.P.staub = [vs(`layout(location=0) in vec2 aG;layout(location=1) in vec4 aP;layout(location=2) in vec4 aQ;uniform mat4 uVP;uniform vec3 uR,uU;out vec2 vU;out vec4 vQ;out vec3 vP;
void main(){vec3 p=aP.xyz+(uR*aG.x+uU*aG.y)*aP.w;if(aQ.y>6.5)p=aP.xyz+vec3(aG.x,aG.x*aQ.z+aG.y*aQ.w,aG.y)*aP.w;vU=aG;vQ=aQ;vP=p;gl_Position=uVP*vec4(p,1.);}`), kopf + `in vec2 vU;in vec4 vQ;in vec3 vP;out vec4 o;uniform vec3 uR,uU,uV;uniform float uWolken;
// vQ: Deckkraft, Art (0 Schneestaub, 1 Rauch, 2 Licht warm, 3 Licht weiß, 4 Funke, 5 bunt nach Zufall), Zufall, Eigenlicht
void main(){float r=length(vU);if(r>1.)discard;
  // 6: gespritzter Schnee, körnig mit feinem Nebel dazwischen
  if(vQ.y>6.5){o=vec4(vec3(0.),vQ.x*smoothstep(1.,.1,r));return;} // weicher Schatten am Boden
  if(vQ.y>5.5){float a=vQ.z*6.283;vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*vU;float g=smoothstep(.55,.68,fbm(q*13.+vQ.z*91.)),m=smoothstep(.95,.1,r+(fbm(q*2.3+vQ.z*53.)-.5)*1.1);float d=clamp(m*(.34+g*1.1),0.,1.)*vQ.x*smoothstep(-1.,-.25,vU.y);if(d<.004)discard;float l=max(dot(-uV,uLichtR)*.3+.6,.25)+pow(max(dot(uV,uLichtR),0.),6.)*.9;o=vec4(aus(dunst(vec3(.93,.955,.99)*(uLichtF*l*(1.-vQ.w)+uAmbient*1.05),vP))*d,d);return;}
  if(vQ.y>1.5){float g=pow(1.-r,3.)+smoothstep(.16,.0,r)*1.5;vec3 c=vQ.y<2.5?vec3(1.,.66,.3):vQ.y<3.5?vec3(.85,.92,1.):vQ.y<4.5?vec3(1.,.5,.15):.25+.95*clamp(abs(mod(vQ.z*6.+vec3(0,4,2),6.)-3.)-1.,0.,1.);o=vec4(c*g*vQ.x,0.);return;}
  float n=fbm(vU*1.9+vQ.z*37.),d=smoothstep(1.,.15,r+(n-.5)*.9);d*=vQ.x;if(d<.004)discard;
  vec3 k=normalize(uR*vU.x+uU*vU.y-uV*sqrt(max(1.-r*r,0.))*.9+vec3(n-.5)*.7);float l=max(dot(k,uLichtR)*.62+.3,0.)*(.55+.45*clamp(vU.y+.6,0.,1.));
  vec3 a=vQ.y<.5?vec3(.9,.93,.97):vec3(.55,.56,.6);vec3 lf=mix(uLichtF,vec3(.94,.98,1.05)*dot(uLichtF,vec3(.3,.45,.25))*.7,uWolken*uWolken);vec3 c=a*(lf*l*.95+uAmbient*(.6+.35*vU.y))*(1.-vQ.w);c=aus(dunst(c,vP));o=vec4(c*d,d);}`];
// Wolken im Raum --------------------------------------------------------------------
BERG.P.wolken = [voll, kopf + wolk + `in vec2 vU;out vec4 o;uniform highp sampler2D uTiefe;uniform vec3 uR,uU,uV;uniform vec2 uTan,uNF;uniform int uSchritte;
float phase(float c){float g=.62,h=-.2;return mix((1.-g*g)/pow(1.+g*g-2.*g*c,1.5),(1.-h*h)/pow(1.+h*h-2.*h*c,1.5),.42)*.32;}
void main(){vec2 p=vU*2.-1.;vec3 r=uV+uR*p.x*uTan.x+uU*p.y*uTan.y;float lr=length(r);vec3 d=r/lr;
  float z=texture(uTiefe,vU).r,w=z>.99999?1e9:2.*uNF.x*uNF.y/(uNF.y+uNF.x-(z*2.-1.)*(uNF.y-uNF.x))*lr;
  float a=(uBasis-uAug.y)/d.y,b=(uBasis+uDicke-uAug.y)/d.y,t0=min(a,b),t1=max(a,b);if(uAug.y>uBasis&&uAug.y<uBasis+uDicke){t0=0.;t1=d.y>0.?b:a;}
  t0=max(t0,0.);t1=min(min(t1,w),26000.);if(t1<=t0||t0>25000.){o=vec4(0);return;}
  float n=float(uSchritte),L=min(t1-t0,9000.+t0*.6),st=L/n,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float T=1.;vec3 S=vec3(0);float ph=phase(dot(d,uLichtR)),tm=0.,tw=0.;
  for(int i=0;i<uSchritte;i++){float t=t0+(float(i)+j)*st;vec3 q=uAug+d*t;float k=wolke(q,true);if(k>.002){
      float s=0.,x=70.;for(int m=0;m<4;m++){s+=wolke(q+uLichtR*x,m<2)*x*.9;x*=2.1;}
      float be=exp(-s*.0085)+.28*exp(-s*.0018),h=clamp((q.y-uBasis)/uDicke,0.,1.);
      vec3 c=uLichtF*be*ph*1.35*(1.-.55*exp(-k*9.))+uAmbient*(.55+.75*h);float e=exp(-k*st*.0105);S+=T*(1.-e)*c;tm+=T*(1.-e)*t;tw+=T*(1.-e);T*=e;if(T<.02)break;}}
  float A=1.-T;if(A<.003){o=vec4(0);return;}vec3 c=S/A;c=dunst(c,uAug+d*(tm/max(tw,1e-4)));A*=smoothstep(25000.,14000.,t0);o=vec4(aus(c)*A,A);}`];
BERG.bau = {vs, kopf, hoch, wolk};
// Zusammensetzen: Kantenglättung, Wolken, Blendlicht, Bildstimmung ----------------------
BERG.P.fertig = [voll, `#version 300 es
precision highp float;in vec2 vU;out vec4 o;uniform sampler2D uBild1,uWolk;uniform highp sampler2D uTiefe;uniform vec2 uPix,uWPix,uSonneB;uniform float uSonneS,uAuf,uZeit,uSeite,uBlitz;uniform vec3 uGlutF;
float lu(vec3 c){return dot(c,vec3(.3,.59,.11));}
void main(){vec2 u=vU;vec3 c=texture(uBild1,u).rgb;float a=lu(texture(uBild1,u+uPix*vec2(-1,-1)).rgb),b=lu(texture(uBild1,u+uPix*vec2(1,-1)).rgb),e=lu(texture(uBild1,u+uPix*vec2(-1,1)).rgb),f=lu(texture(uBild1,u+uPix*vec2(1,1)).rgb),m=lu(c);
  float mi=min(m,min(min(a,b),min(e,f))),ma=max(m,max(max(a,b),max(e,f)));if(ma-mi>.06){vec2 d=vec2(-((a+b)-(e+f)),(a+e)-(b+f));float r=1./(min(abs(d.x),abs(d.y))+max((a+b+e+f)*.03,.008));d=clamp(d*r,-6.,6.)*uPix;
    vec3 g=.5*(texture(uBild1,u+d*(-.1667)).rgb+texture(uBild1,u+d*.1667).rgb);float lg=lu(g);if(lg>=mi&&lg<=ma)c=g;}
  vec4 w=vec4(0);for(int i=0;i<9;i++){vec2 k=vec2(float(i%3)-1.,float(i/3)-1.);w+=texture(uWolk,u+k*uWPix*1.35)*(k.x==0.?2.:1.)*(k.y==0.?2.:1.);}w/=16.;c=c*(1.-w.a)+w.rgb;
  if(uSonneS>0.){float fr=0.;for(int i=0;i<9;i++){vec2 k=uSonneB+vec2(float(i%3)-1.,float(i/3)-1.)*vec2(.006*uSeite,.006);if(k.x>0.&&k.x<1.&&k.y>0.&&k.y<1.)fr+=step(.99999,texture(uTiefe,k).r)*(1.-texture(uWolk,k).a);}
    fr/=9.;vec2 d=(u-uSonneB)*vec2(1./uSeite,1.);float r=length(d),an=atan(d.y,d.x);float st=.6+.4*sin(an*7.+.6)*sin(an*11.-1.);c+=uGlutF*uSonneS*fr*(.32*exp(-r*5.)+.22*exp(-r*18.)*(1.+st)+.05*exp(-r*1.6));
    for(int i=1;i<4;i++){vec2 g=uSonneB+(vec2(.5)-uSonneB)*(float(i)*.62);float q=length((u-g)*vec2(1./uSeite,1.));c+=uGlutF*uSonneS*fr*.035*smoothstep(.03+.025*float(i),.02+.02*float(i),q);}}
  c+=uBlitz*vec3(1.,.7,.4);c=mix(vec3(lu(c)),c,1.08);c=mix(c,c*c*(3.-2.*c),.18);
  float v=length((vU-.5)*vec2(.9,1.));c*=1.-.28*smoothstep(.35,.85,v);c+=(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)/255.;o=vec4(c*uAuf,1.);}`];
BERG.P.flocke = [vs(`uniform mat4 uVP;uniform vec3 uAug,uFall;uniform float uGross,uMenge;out float vA;
float h(float n){return fract(sin(n)*43758.5453);}
void main(){float i=float(gl_VertexID);vec3 r=vec3(h(i*1.13+.7),h(i*2.71+3.1),h(i*3.97+7.7));float k=i<500.?14.:i<1900.?46.:150.;vec3 w=vec3(sin(r.x*40.+uFall.y*.12),0,cos(r.z*40.+uFall.y*.1))*.6;
  vec3 p=mod(r*k+uFall*(.8+.4*r.y)+w-uAug+k*.5,k)-k*.5;vec4 q=uVP*vec4(uAug+p,1.);gl_Position=i>uMenge?vec4(2,2,2,1):q;float d=length(p);vA=smoothstep(k*.5,k*.3,d)*smoothstep(1.,4.,d)*(.55+.45*r.z);gl_PointSize=clamp(uGross*(.03+.06*r.x*r.x)/max(q.w,.4)*(k<20.?1.:k<60.?2.6:7.),1.2,uGross*.03);}`),
  `#version 300 es
precision highp float;in float vA;out vec4 o;uniform float uHell;void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.15,r)*vA*.8;o=vec4(vec3(uHell)*a,a);}`];

// Rechenhelfer ------------------------------------------------------------------
BERG.mal = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) o[j * 4 + i] = a[i] * b[j * 4] + a[4 + i] * b[j * 4 + 1] + a[8 + i] * b[j * 4 + 2] + a[12 + i] * b[j * 4 + 3]; return o; };
BERG.sicht = (e, v, u, r) => new Float32Array([r[0], u[0], -v[0], 0, r[1], u[1], -v[1], 0, r[2], u[2], -v[2], 0, -(r[0] * e[0] + r[1] * e[1] + r[2] * e[2]), -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2]), v[0] * e[0] + v[1] * e[1] + v[2] * e[2], 1]);
BERG.linse = (tx, ty, n, f) => new Float32Array([1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
BERG.norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
BERG.kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
BERG.misch = (a, b, t) => typeof a === "number" ? a + (b - a) * t : a.map((x, i) => x + (b[i] - x) * t);
BERG.stufe = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Kurve aus Stützwerten: [[x, wert], ...]
BERG.kurve = (k, x) => { if (x <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (x <= k[i][0]) return BERG.misch(k[i - 1][1], k[i][1], (x - k[i - 1][0]) / (k[i][0] - k[i - 1][0])); return k[k.length - 1][1]; };

// Stand von Sonne und Mond (auf etwa ein Grad genau). Ergebnis: Richtung [Ost, oben, Süd]
BERG.gestirne = (ms, la, lo) => {
  const r = Math.PI / 180, d = ms / 864e5 + 2440587.5 - 2451545, eps = 23.439 * r;
  const richtung = (l, b) => { const x = Math.cos(b) * Math.cos(l), y = Math.cos(b) * Math.sin(l) * Math.cos(eps) - Math.sin(b) * Math.sin(eps), z = Math.cos(b) * Math.sin(l) * Math.sin(eps) + Math.sin(b) * Math.cos(eps);
    const w = (280.46062 + 360.98564737 * d + lo) * r - Math.atan2(y, x), de = Math.asin(z), p = la * r;
    const h = Math.sin(p) * Math.sin(de) + Math.cos(p) * Math.cos(de) * Math.cos(w), ost = -Math.cos(de) * Math.sin(w), nord = Math.cos(p) * Math.sin(de) - Math.sin(p) * Math.cos(de) * Math.cos(w); return [ost, h, -nord]; };
  const g = (357.529 + .98560028 * d) * r, ls = (280.459 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * r;
  const lm = (218.316 + 13.176396 * d) * r, mm = (134.963 + 13.064993 * d) * r, f = (93.272 + 13.22935 * d) * r, l = lm + 6.289 * r * Math.sin(mm) + 1.274 * r * Math.sin(2 * (lm - ls) - mm) + .658 * r * Math.sin(2 * (lm - ls)), b = 5.128 * r * Math.sin(f);
  return {sonne: richtung(ls, 0), mond: richtung(l, b), voll: (1 - Math.cos(l - ls) * Math.cos(b)) / 2};
};
}
