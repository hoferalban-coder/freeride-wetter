// Skispiel, Teil 1b: Skifahrer als weich verformtes Netz mit Knochen, echte Schatten von Fahrer, Bäumen, Hütten und Liften
{
const {vs, kopf, wolk} = BERG.bau, {norm, kreuz, misch, stufe, Berg, drehUm, mal: matMal} = BERG, PI = Math.PI, klemm = (x, a, b) => Math.min(b, Math.max(a, x)), KN = 19;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sk = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mal = (a, k) => [a[0] * k, a[1] * k, a[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const quer = (v, a) => norm(sub(v, mal(a, sk(v, a)))), rgb = f => [16, 8, 0].map(s => Math.pow((f >> s & 255) / 255, 2.2));
// Knie oder Ellbogen: zwei Glieder zwischen a und b, Knick in Richtung pol
const gelenk = (a, b, l1, l2, pol) => { const d = sub(b, a), L = Math.min(Math.hypot(...d), l1 + l2 - .004), u = norm(d), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); return add(add(a, u, x), quer(pol, u), h); };

// Schatten der Sonne: Karte 1 nur für den eigenen Fahrer (Millimeter), Karte 2 für alles rundherum
const SCHATTEN = `
uniform highp sampler2DShadow uSt1,uSt2;uniform mat4 uSK1,uSK2;uniform vec2 uSPix;
float karte1(vec3 p){vec3 a=(uSK1*vec4(p,1.)).xyz*.5+.5;if(a.x<.01||a.y<.01||a.x>.99||a.y>.99||a.z>1.||a.z<0.)return 1.;float s=0.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)s+=texture(uSt1,vec3(a.xy+vec2(i,j)*uSPix.x*1.3,a.z));return s/9.;}
float karte2(vec3 p){vec3 a=(uSK2*vec4(p,1.)).xyz*.5+.5;vec2 r=abs(a.xy-.5)*2.;float m=max(r.x,r.y);if(m>.99||a.z>1.||a.z<0.)return 1.;float s=0.;for(int i=0;i<4;i++)s+=texture(uSt2,vec3(a.xy+(vec2(i&1,i>>1)*1.7-.85)*uSPix.y,a.z));return mix(s*.25,1.,smoothstep(.8,.98,m));}
`;
// Figur --------------------------------------------------------------------------------------------
BERG.P.figur = [vs(`layout(location=0) in vec3 aP;layout(location=1) in vec2 aM;layout(location=2) in vec3 aN;layout(location=3) in float aW;layout(location=4) in uvec2 aB;uniform mat4 uVP;uniform vec4 uKn[${KN * 3}];uniform float uBieg;out vec3 vN,vP,vR;out float vO;flat out int vM;flat out int vB;
void main(){vec3 r=aP*2.;int a=int(aB.x)*3,b=int(aB.y)*3;vec3 q=r;if(a>=45&&a<51)q.y+=uBieg*q.z*q.z;vec4 x=mix(uKn[a],uKn[b],aW),y=mix(uKn[a+1],uKn[b+1],aW),z=mix(uKn[a+2],uKn[b+2],aW),p=vec4(q,1.);vP=vec3(dot(x,p),dot(y,p),dot(z,p));vN=vec3(dot(x.xyz,aN),dot(y.xyz,aN),dot(z.xyz,aN));vR=r;vO=aM.y;vM=int(aM.x*255.+.5);vB=int(aB.x);gl_Position=uVP*vec4(vP,1.);}`), kopf + wolk + SCHATTEN + `
in vec3 vN,vP,vR;in float vO;flat in int vM;flat in int vB;out vec4 o;uniform sampler2D uSchatten;uniform vec3 uKl[8];uniform vec4 uLampe[6];uniform vec3 uLampeF;uniform float uEigen,uStaubig;
float naht(float d,float b){float w=fwidth(d)+1e-5;return 1.-smoothstep(b,b+w*1.5,abs(d));}
void main(){vec3 n=normalize(vN),v=normalize(uAug-vP);if(dot(n,v)<-.15)n=-n;float D=distance(vP,uAug),y=vR.y-1.06,ax=abs(vR.x);vec3 a;float rauh=.8,f0=.04,stoff=0.,falte=0.;
  float fern=smoothstep(14.,3.,D);
  if(vM==0){ // Jacke: Schulterpasse, Saum, Reißverschlüsse
    a=uKl[0];stoff=1.;float arm=vB>=3?1.:smoothstep(.2,.24,ax);float pas=.265+ax*.32;float k=smoothstep(.004,-.004,y-pas)*(1.-arm);
    vec2 sh=vec2(ax-.195,vR.y-1.515);float la=dot(sh,vec2(.7643,-.6448));float unt=smoothstep(-.004,.004,la-.335)*arm;a=mix(a,uKl[1],max(k,unt));
    float s=naht(y-pas,.0016)*(1.-arm)+naht(la-.335,.0016)*arm;if(vR.z>.0){float zz=naht(vR.x,.0065);a=mix(a,vec3(.012),zz*(1.-arm));s+=naht(ax-.0095,.0012)*(1.-arm);float br=naht(vR.x+.095+(y-.36)*.25,.0045)*step(.30,y)*step(y,.46);a=mix(a,uKl[4]*.9,br);float ta=naht(ax-.125-(y+.02)*.35,.004)*step(-.1,y)*step(y,.08);a=mix(a,vec3(.012),ta);}
    s+=naht(y+.152,.0012)*(1.-arm);a*=1.-.45*clamp(s,0.,1.)*fern;
    if(vB>=3&&vR.x<0.&&la>.09&&la<.16){float q=dot(sh,vec2(.6448,.7643));vec2 e=vec2((la-.125)/.026,vR.z/.03);float m=smoothstep(1.,.93,length(e))*step(0.,q);a=mix(a,vec3(.8),m*.9);float zk=abs(abs(e.y*.9)-.45+e.x*.5);a=mix(a,uKl[1]*.6,m*smoothstep(.22,.12,zk)*step(-.6,e.x)*step(e.x,.6));}
  }else if(vM==2){a=uKl[2];stoff=1.;float s=naht(vR.z+.01,.0013)*step(.13,ax);float t=vR.y;float tz=naht(vR.z-.045+(t-.75)*.1,.0042)*step(.13,ax)*step(.70,t)*step(t,.86);a=mix(a,uKl[0]*.8,tz);vec2 k=vec2(t-.585,vR.z);s+=naht(k.x-.10+ax*.3,.0012)*step(0.,vR.z)+naht(k.x+.10-ax*.2,.0012)*step(0.,vR.z);s+=naht(t-.135,.0012);a*=1.-.4*clamp(s,0.,1.)*fern;a=mix(a,a*.55,smoothstep(.121,.118,t));}
  else if(vM==3){a=uKl[3];rauh=.34;f0=.05;a=mix(a,uKl[0]*.9,naht(vR.x-.0,.0055)*step(.0,-vR.z+.02)*step(1.79,vR.y));}
  else if(vM==4){a=uKl[4]*.35;rauh=.05;f0=.5;}
  else if(vM==5){a=vec3(.50,.25,.165);float w=smoothstep(.028,.0,abs(vR.y-1.70))*smoothstep(.07,.03,abs(ax-.05));a=mix(a,vec3(.58,.17,.12),w*.45);a=mix(a,vec3(.42,.12,.1),smoothstep(.010,.004,abs(vR.y-1.685))*smoothstep(.028,.018,ax)*step(.1,vR.z));a=mix(a,vec3(.16,.11,.085),smoothstep(1.69,1.665,vR.y)*.35);rauh=.55;}
  else if(vM==6){a=vec3(.022,.023,.026);rauh=.6;a=mix(a,uKl[0]*.7,step(vR.z,-.074));a=mix(a,vec3(.2),naht(vR.z+.074,.0025));}
  else if(vM==7){a=uKl[5];rauh=.3;f0=.05;a=mix(a,uKl[0],step(.085,vR.y)*step(vR.y,.105));a=mix(a,vec3(.03),step(vR.y,-.036));}
  else if(vM==8){a=uKl[6];stoff=.8;float t=vR.y-1.325;float s=naht(t-.085,.0045);a=mix(a,vec3(.008),s);a=mix(a,uKl[0],naht(vR.x-.07,.012)*step(-.17,t)*step(t,.05)*step(vR.z,-.26));a=mix(a,vec3(.5,.52,.55),smoothstep(.030,.027,length(vec2(vR.x+.045,t+.03)))*step(vR.z,-.26));}
  else if(vM==9)a=vec3(.018,.019,.021),rauh=.55;
  else if(vM==10){ // Ski: Verlauf mit Zacken
    float z=vR.z;a=uKl[7];float g=abs(fract(z*2.2+ax*4.)-.5);a=mix(a,uKl[7]*.35,smoothstep(.12,.1,g)*step(.28,abs(z)));a=mix(a,vec3(.78,.8,.82),smoothstep(.60,.602,z+ax*1.2)+smoothstep(-.70,-.702,z-ax*1.2));a=mix(a,vec3(.03),smoothstep(.0,.0,0.)*0.+naht(ax-.0,.004)*step(.3,abs(z)));rauh=.22;f0=.05;}
  else if(vM==11)a=vec3(.05,.055,.06),rauh=.3,f0=.2;
  else if(vM==12)a=vec3(.33,.34,.36),rauh=.35,f0=.35;
  else if(vM==15)a=mix(uKl[0],vec3(.55,.57,.6),step(-.42,vR.y)),rauh=.3,f0=.25;
  else if(vM==13)a=vec3(.035,.04,.045),stoff=1.;
  else a=vec3(.03,.032,.036),rauh=.4;
  // Gewebe und feine Knitter
  if(stoff>0.&&D<12.){float k=smoothstep(12.,4.,D);vec3 g=vR*34.;float e=.35,h0=r3(g)+.5*r3(g*2.3);vec3 b=vec3(r3(g+vec3(e,0,0))+.5*r3((g+vec3(e,0,0))*2.3),r3(g+vec3(0,e,0))+.5*r3((g+vec3(0,e,0))*2.3),r3(g+vec3(0,0,e))+.5*r3((g+vec3(0,0,e))*2.3))-h0;n=normalize(n-b*.42*k*stoff);a*=.93+.12*h0*k;}
  // Schnee, der hängen bleibt
  float gz=smoothstep(.9,.25,fwidth(vR.y)*330.+fwidth(vR.x)*330.);float sk=vB>=9&&vB<17?(vM==2?(vR.y-.08)*1.5:vM==10?.15+abs(vR.z)*.45:vR.y*1.5+.12):1.,sg=mix(.5,r3(vR*330.),gz)*.3+r3(vR*70.)*.35+r3(vR*17.)*.35,sn=smoothstep(.42,.86,sg*.7+uStaubig*(.62-sk*1.1)+n.y*.12)*(vM==2?.6:.85);a=mix(a,vec3(.86,.89,.93),clamp(sn,0.,1.)*.9);rauh=mix(rauh,.9,sn);
  float ber=texture(uSchatten,(vP.xz+3584.)/7168.).r*mix(.16,1.,wolkenschatten(vP)),nl=dot(n,uLichtR),sch=ber*karte2(vP+n*.1+uLichtR*.35);if(uEigen>.5)sch*=karte1(vP+normalize(vN)*.012+uLichtR*.006);
  vec3 wrap=stoff>0.?vec3(max(nl*.92+.08,0.)):vM==5?max(vec3(nl)+vec3(.28,.12,.07),0.)/1.2:vec3(max(nl,0.));
  vec3 boden=(uLichtF*max(uLichtR.y,0.)*.62*ber+uAmbient*.62)*.8,l=uLichtF*wrap*sch+(uAmbient*(.55+.45*n.y)+boden*(.5-.5*n.y))*(.25+.75*vO)*mix(.55,1.,vO);
  for(int i=0;i<6;i++){vec3 g=uLampe[i].xyz-vP;float r=dot(g,g);l+=uLampeF*uLampe[i].w*(max(dot(n,normalize(g)),0.)*.9+.1)*900./(r+500.)*exp(-r/90000.);}
  vec3 c=a*l,hv=normalize(v+uLichtR),rf=reflect(-v,n);float nv=max(dot(n,v),.02),fr=f0+(1.-f0)*pow(1.-nv,5.)*(1.-rauh*.7),m=rauh*rauh,nh=max(dot(n,hv),0.),dd=nh*nh*(m*m-1.)+1.,sp=m*m/(3.14*dd*dd)*.25/max(.35,nv+max(nl,0.));
  vec3 um=mix(boden*.95,himmel(normalize(vec3(rf.x,abs(rf.y)*.8+.02,rf.z))),smoothstep(-.25,.2,rf.y+(rauh-.3)*.0));
  if(vM==4)um=mix(um,um*vec3(.35,1.25,.95)+uKl[4]*.25*dot(uAmbient,vec3(.33)),.7);
  c+=uLichtF*min(sp,14.)*sch*max(nl,0.)*(f0+(1.-f0)*pow(1.-max(dot(hv,v),0.),5.))*1.6+um*fr*(1.-rauh*.75)*mix(.35,1.,vO);
  c+=stoff*a*pow(1.-nv,3.)*(uAmbient*.9+uLichtF*sch*.12);
  o=vec4(aus(dunst(c,vP)),1.);}`];
const LEER = `#version 300 es
precision mediump float;void main(){}`, BLATT = `#version 300 es
precision mediump float;in vec2 vU;uniform sampler2D uFichte;void main(){if(textureLod(uFichte,vU,1.).a<.4)discard;}`;
BERG.P.figurT = [BERG.P.figur[0], LEER]; BERG.P.dingT = [BERG.P.ding[0], LEER]; BERG.P.stueckT = [BERG.P.stueck[0], LEER]; BERG.P.baumT = [BERG.P.baumS[0], BLATT];
// Schnee und Spuren bekommen die Schattenkarten
{ const tausch = (s, a, b) => { if (!s.includes(a)) throw new Error("Schatten: " + a.slice(0, 40)); return s.replace(a, b); }, [v, f] = BERG.P.bodenS, [a, b] = BERG.P.spur;
  let F = tausch(f, "in vec3 vP;in vec3 vN;", SCHATTEN + "in vec3 vP;in vec3 vN;"); F = tausch(F, "sch*=fs*l0;", "if(D<420.){vec3 pn=vP+n0*.05;fs*=karte1(pn)*karte2(pn+uLichtR*.08);}sch*=fs*l0;"); F = tausch(F, "if(D<900.)for(int i=0;i<8;i++)", "if(D<900.&&D>uSFern)for(int i=0;i<8;i++)"); F = tausch(F, "uniform vec3 uRelief;", "uniform vec3 uRelief;uniform float uSFern;"); BERG.P.bodenS = [v, F];
  BERG.P.spur = [a, tausch(tausch(b, "in vec3 vP;in vec4 vU;", SCHATTEN + "in vec3 vP;in vec4 vU;"), "*wolkenschatten(vP);", "*wolkenschatten(vP)*karte1(vP+n0*.05)*karte2(vP+n0*.05+uLichtR*.08);")]; }

// Hütten, Gondeln, Sessel, Stationen: Licht je Bildpunkt, Schnee, Putz, Holz, Blech, spiegelndes Glas
{ const t = (s, a, b) => { if (!s.includes(a)) throw new Error("Ding: " + a.slice(0, 40)); return s.replace(a, b); }, [v, f] = BERG.P.ding; let V = t(v, "out vec3 vC;", "out vec3 vC;out vec3 vA;out float vSh;flat out vec3 vRo;"); V = t(V, "  vC=a*(", "  vA=a;vSh=sh;vRo=vec3(c,s,mod(aQ.w,16.));vC=a*(");
  BERG.P.dingS = [V, kopf + wolk + SCHATTEN + `
in vec3 vC,vP,vG,vN,vA;in float vL,vSh;flat in int vM;flat in vec3 vRo;out vec4 o;uniform float uArt;uniform vec4 uLampe[6];uniform vec3 uLampeF;
void main(){int m=vM%100;float D=distance(vP,uAug);vec3 n=normalize(vN),v=normalize(uAug-vP),a=vA;float rauh=.8,f0=.04,nah=smoothstep(60.,12.,D),oben=n.y;
  if(m==6){float k=r3(vP*1.7)*.6+r3(vP*5.)*.4;vec3 b=vec3(r3(vP*1.7+vec3(.4,0,0)),r3(vP*1.7+vec3(0,.4,0)),r3(vP*1.7+vec3(0,0,.4)))-r3(vP*1.7);n=normalize(n-b*.9*smoothstep(160.,20.,D));a=vec3(.86,.9,.95)*(.93+.1*k);}
  else if(m==5){float x=vM>=200?vG.z:vG.x,b=vG.y*4.2,f=abs(fract(b)-.5),w=fwidth(b);a=pow(a,vec3(.92))*mix(1.,.45+.55*smoothstep(.5,.5-max(.07,w*1.5),f),smoothstep(.7,.2,w));a*=.72+.5*rau(vec2(x*.6+floor(b)*7.3,floor(b)*3.1))*smoothstep(260.,60.,D)+.2*rau(vec2(x*2.5,vG.y*38.))*smoothstep(40.,8.,D);n=normalize(n+vec3(0,(fract(b)-.5)*.35*smoothstep(.5,.15,w),0));}
  else if(uArt<1.5&&m==0){float x=vM>=200?vG.z:vG.x;if(uArt>.5){vec2 q=vec2(x*1.15,vG.y*1.9);q.x+=floor(q.y)*.5;vec2 g=abs(fract(q)-.5);float fu=smoothstep(.5,.43,max(g.x,g.y));a*=(.62+.5*hash(floor(q)))*(.5+.5*mix(1.,fu,nah))*(.8+.35*r3(vP*4.));a=mix(a,a*vec3(.62,.6,.6),.55);}else{a*=.88+.2*r3(vP*3.);a*=1.-.35*smoothstep(.02,.0,abs(fract(x*.4)-.5))*nah;}}
  else if(uArt>1.5&&m<2){rauh=.28;f0=.05;}
  else if(m==2){a=vec3(.05,.054,.06);rauh=.45;f0=.12;}else if(m==3){a=vec3(.30,.32,.34);rauh=.4;f0=.3;}
  // Schnee liegt auf allem, was nach oben schaut
  if(uArt<1.5&&m!=6&&m!=7){float s=smoothstep(.55,.8,oben+.25*(r3(vP*3.)-.5));a=mix(a,vec3(.86,.9,.95),s);rauh=mix(rauh,.9,s);}
  float sh=vSh*mix(.16,1.,wolkenschatten(vP))*karte2(vP+normalize(vN)*.12+uLichtR*.4),nl=max(dot(n,uLichtR),0.);vec3 bo=(uLichtF*max(uLichtR.y,0.)*.6*vSh+uAmbient*.6);
  float ao=uArt<1.5?mix(.55,1.,smoothstep(0.,1.6,vG.y)):1.;if(uArt<1.5&&oben<-.3)ao*=.5;vec3 l=uLichtF*nl*sh+(uAmbient*(.6+.4*n.y)+bo*(.5-.5*n.y))*ao;
  for(int i=0;i<6;i++){vec3 g=uLampe[i].xyz-vP;float r=dot(g,g);l+=uLampeF*uLampe[i].w*(max(dot(n,normalize(g)),0.)*.9+.1)*900./(r+500.)*exp(-r/90000.);}
  vec3 c=a*l,rf=reflect(-v,n),hv=normalize(v+uLichtR);float nv=max(dot(n,v),0.),fr=f0+(1.-f0)*pow(1.-nv,5.);vec3 um=mix(bo*.8,himmel(normalize(vec3(rf.x,abs(rf.y)+.02,rf.z))),smoothstep(-.2,.15,rf.y));
  if(m==7&&uArt>.5&&uArt<1.5){float wx=vM>=200?abs(abs(vG.z)-2.2):abs(vG.x-floor(vG.x/3.4+.5)*3.4),wy=min(abs(vG.y-3.72),abs(vG.y-1.6));if(min(wx,wy)<.035){m=5;c=vec3(.19,.10,.05)*l;}}
  if(m==7&&uArt>2.5){ // Gondelglas: Blick in die Kabine, Fahrgäste, Fenster gegenüber
    float ri=.05+.13*rau(vec2(atan(rf.x,rf.z)*2.6+7.,3.))+.05*rau(vec2(atan(rf.x,rf.z)*11.,9.));um=mix(mix(bo*.55,bo*.8,smoothstep(ri-.12,ri,rf.y)),um,smoothstep(ri-.01,ri+.01,rf.y));
    vec3 d=vec3(-v.x*vRo.x+v.z*vRo.y,-v.y,-v.x*vRo.y-v.z*vRo.x),q=vG,te=(sign(d)*vec3(.9,.9,1.05)-vec3(q.x,q.y+2.85,q.z))/(d+vec3(1e-5));float t=max(min(min(te.x,te.y),te.z),0.),ey=q.y+d.y*t;vec3 e=q+d*t;
    float fe=smoothstep(-3.3,-3.26,ey)*smoothstep(-2.18,-2.22,ey);vec3 drau=mix(bo*.75,himmel(normalize(vec3(-v.x,abs(v.y)+.02,-v.z))),smoothstep(-.02,.1,-v.y-.06*rau(vec2(atan(v.x,v.z)*4.,1.)))),in2=mix((uAmbient*.5+bo*.12)*vec3(.34,.35,.37),drau*.62,fe);
    if(D<130.)for(int i=0;i<6;i++){float h=hash(vec2(float(i)*3.7+1.,vRo.z*5.3+2.));if(h<.42)continue;float se=i<3?-1.:1.;vec3 sp=vec3((float(i%3)-1.)*.52,0.,.6*se);float kx=(hash(vec2(h,3.))-.5)*.1,gr=(hash(vec2(h,5.))-.5)*.09;vec3 ja=.5+.5*cos(6.283*(hash(vec2(h*91.,1.))+vec3(0.,.33,.67)));ja=mix(vec3(dot(ja,vec3(.33))),ja,.75)*mix(.04,.42,pow(hash(vec2(h*37.,8.)),1.6));
      for(int j=0;j<5;j++){vec3 r=j==0?vec3(.19,.36,.14):j==1?vec3(.235,.13,.125):j==2?vec3(.105,.075,.1):j==3?vec3(.122,.142,.138):vec3(.24,.1,.27),z=sp+vec3(j==3?kx:0.,(j==0?-3.02:j==1?-2.8:j==2?-2.66:j==3?-2.5:-3.32)+gr*(j==4?0.:1.),-se*(j==3?.05:j==4?.22:0.)),A=(q-z)/r,B=d/r;float aa=dot(B,B),bb=dot(A,B),cc=dot(A,A)-1.,w=bb*bb-aa*cc;if(w<0.)continue;float tt=(-bb-sqrt(w))/aa;if(tt<0.||tt>t)continue;t=tt;vec3 no=A+B*tt,nn=normalize(no/r),f=ja;
        if(j==0)f*=.55+.45*smoothstep(.0,.06,abs(no.x))*(.75+.25*smoothstep(-.6,.6,sin((q.y+d.y*tt)*38.)));else if(j==2)f=ja*.6;else if(j==4)f=vec3(.03,.035,.045);
        else if(j==3){f=mix(vec3(.025),vec3(.62,.63,.6),step(.62,hash(vec2(h,11.))));float vo=-no.z*se;if(vo>.45&&no.y<.42)f=no.y>-.12?mix(vec3(.02,.025,.04),um*.5,.4):no.y>-.62?vec3(.42,.25,.17):ja*.6;}
        in2=f*(uAmbient*(.42+.34*nn.y)+uLichtF*(.05+sh*.17*max(dot(nn,vec3(uLichtR.x*vRo.x-uLichtR.z*vRo.y,uLichtR.y,uLichtR.x*vRo.y+uLichtR.z*vRo.x)),0.)))*(.6+.4*smoothstep(-3.4,-2.7,q.y+d.y*tt));}}
    float zs=abs(vG.x)/.92>abs(vG.z)/1.08?min(abs(vG.z+.18),abs(vG.z-.36)):1.;in2=mix(vec3(.02)*uAmbient,in2,smoothstep(.022,.034,zs));
    c=mix(in2*vec3(.78,.84,.86),um,.07+.9*pow(1.-nv,4.))+uLichtF*sh*pow(max(dot(n,hv),0.),320.)*4.;}
  else if(m==7){vec2 k=vM>=200?vG.zy:vG.xy;float an=max(uNacht,smoothstep(.2,-.02,uSonne.y)*.8)*step(.3,hash(floor(k/vec2(3.4,2.2)+.5)+floor(uArt)));float haus=step(uArt,1.5)*step(.5,uArt),kx=vM>=200?abs(abs(vG.z)-2.2):abs(vG.x-floor(vG.x/3.4+.5)*3.4),vor=haus*smoothstep(.24+.05*sin(vG.y*2.+k.x),.34,kx)*(.75+.25*sin(kx*70.));vec3 in1=mix(a*.12*uAmbient+vec3(.035,.022,.012)*step(uArt,1.5)*(1.+an*8.)*(.6+.8*rau(k*1.6))+haus*vec3(.16,.085,.032)*(.35+an*2.)*(.5+.8*rau(floor(k*.3)+.5)),vec3(.55,.5,.43)*(uAmbient*.55+an*vec3(.7,.4,.16)),vor);c=mix(in1,um*.95,.12+.75*pow(1.-nv,3.))+uLichtF*sh*pow(max(dot(n,hv),0.),260.)*3.;}
  else c+=um*fr*(1.-rauh)*.9+uLichtF*sh*nl*pow(max(dot(n,hv),0.),mix(140.,8.,rauh))*(1.-rauh)*.8;
  c+=vL*vec3(1.,.62,.24)*uNacht*.55;o=vec4(aus(dunst(c,vP)),1.);}`];
  const [a, b] = BERG.P.stueck; let F = t(b, "in vec3 vN,vP,vC;", SCHATTEN + "in vec3 vN,vP,vC;"); F = t(F, "*vS*mix(.5,1.,wolkenschatten(vP));", "*vS*mix(.3,1.,wolkenschatten(vP))*karte2(vP+n*.08+uLichtR*.35);"); BERG.P.stueckS = [a, F]; }

async function ladeFigur() { const auf = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + " " + r.status); return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()); }; return BERG.figurD ??= await Promise.all([auf("berg/figur.bin"), auf("berg/figur-klein.bin")]); }
const HY = 1.06, SH = .195, SY = HY + .455, AW = [Math.sin(.87), -Math.cos(.87)];
// Ruhelage je Knochen: Ursprung und drei Achsen (Zeilen), Seite s = -1 links, 1 rechts
const RUHE = (() => { const E = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], o = []; o[0] = o[1] = [[0, HY, 0], E]; o[2] = [[0, 1.745, .045], E]; for (const [i, s] of [-1, 1].entries()) { const a = [AW[0] * s, AW[1], 0], bk = [0, 0, -1], c = mal(kreuz(a, bk), -1), A = [a, bk, c]; o[3 + i] = [[SH * s, SY, 0], A]; o[5 + i] = [add([SH * s, SY, 0], a, .3), A]; o[7 + i] = [[0, 0, 0], E]; o[9 + i] = [[.092 * s, HY - .05, 0], E]; o[11 + i] = [[.092 * s, HY - .48, 0], E]; o[13 + i] = o[15 + i] = o[17 + i] = [[0, 0, 0], E]; } return o; })();
const farben = k => new Float32Array([k.jacke, k.jacke2 ?? k.jacke, k.hose, k.helm, k.brille, k.schuh, k.rucksack ?? 0x22262b, k.ski].flatMap(rgb));

Object.assign(Berg.prototype, {
  figurAn() {
    if (this.figV) return; const gl = this.gl, D = BERG.figurD; this.figuren = []; gl.bindVertexArray(null);
    this.figV = D.map(b => { const [n, i] = new Uint32Array(b.buffer, 0, 2), vb = this.puffer(b.subarray(8, 8 + n * 16)), ib = gl.createBuffer(), v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, vb); for (const [o, z, t, no, ab] of [[0, 3, gl.SHORT, true, 0], [1, 2, gl.UNSIGNED_BYTE, true, 6], [2, 3, gl.BYTE, true, 8], [3, 1, gl.UNSIGNED_BYTE, true, 11]]) { gl.enableVertexAttribArray(o); gl.vertexAttribPointer(o, z, t, no, 16, ab); } gl.enableVertexAttribArray(4); gl.vertexAttribIPointer(4, 2, gl.UNSIGNED_BYTE, 16, 12); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, b.subarray(8 + n * 16), gl.STATIC_DRAW); gl.bindVertexArray(null); return {n: i, v}; });
    const karte = q => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, q, q); for (const [a, b] of [["MAG_FILTER", gl.LINEAR], ["MIN_FILTER", gl.LINEAR], ["WRAP_S", gl.CLAMP_TO_EDGE], ["WRAP_T", gl.CLAMP_TO_EDGE], ["COMPARE_MODE", gl.COMPARE_REF_TO_TEXTURE], ["COMPARE_FUNC", gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, gl["TEXTURE_" + a], b); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return {t, f, q}; };
    this.sk1 = karte(1024); this.sk2 = karte(2048);
  },
  // Knochen aus Gelenkpunkten und Achsen: [rechts, oben, vorn] in Weltrichtung
  setzeKnochen(M, i, o, x, y, z) { const [r, [a, b, c]] = RUHE[i], k = i * 12; for (let j = 0; j < 3; j++) { const u = x[j] * a[0] + y[j] * b[0] + z[j] * c[0], v = x[j] * a[1] + y[j] * b[1] + z[j] * c[1], w = x[j] * a[2] + y[j] * b[2] + z[j] * c[2]; M[k + j * 4] = u; M[k + j * 4 + 1] = v; M[k + j * 4 + 2] = w; M[k + j * 4 + 3] = o[j] - u * r[0] - v * r[1] - w * r[2]; } },
  // J: Gelenke, siehe skifahrer(). klein: vereinfachtes Netz für andere Fahrer
  figurDazu(J, k, o = {}) {
    this.figurAn(); const M = new Float32Array(KN * 12), S = (i, p, x, y, z) => this.setzeKnochen(M, i, p, x, y, z); S(0, J.huefte, J.bx, J.by, J.bz); S(1, J.huefte, J.rr, J.rumpf, J.rf); S(2, J.kopf, J.kr, J.ku, J.kv);
    for (let i = 0; i < 2; i++) { const B = J.bein[i], A = J.arm[i], u = B.fuss, d1 = norm(sub(B.hu, B.knie)), f1 = quer(B.pol, d1), d2 = norm(sub(B.knie, B.ende)), f2 = quer(B.pol, d2); S(9 + i, B.hu, kreuz(f1, d1), d1, f1); S(11 + i, B.knie, kreuz(f2, d2), d2, f2); S(13 + i, u.m, u.X, u.Y, u.Z);
      const a1 = norm(sub(A.elb, A.sch)), b1 = quer(A.pol, a1), a2 = norm(sub(A.hand, A.elb)), b2 = quer(A.pol, a2); S(3 + i, A.sch, a1, b1, kreuz(a1, b1)); S(5 + i, A.elb, a2, b2, kreuz(a2, b2)); const y = mal(A.unten, -1), z = quer(a2, y); S(7 + i, A.hand, kreuz(z, y), y, z);
      if (J.ski) { const q = J.ski[i]; S(15 + i, add(q.m, q.Y, -.012), q.X, q.Y, q.Z); } else M.fill(0, (15 + i) * 12, (16 + i) * 12); if (A.stock === false) M.fill(0, (17 + i) * 12, (18 + i) * 12); else S(17 + i, A.hand, kreuz(z, y), y, z); }
    if (o.gross && o.gross !== 1) for (let i = 0; i < KN; i++) for (let j = 0; j < 3; j++) { const q = i * 12 + j * 4; M[q] *= o.gross; M[q + 1] *= o.gross; M[q + 2] *= o.gross; M[q + 3] = o.p[j] + (M[q + 3] - o.p[j]) * o.gross; }
    this.figuren.push({M, f: k.f ??= farben(k), klein: !!o.klein, eigen: !!o.eigen, m: J.huefte, bieg: o.bieg ?? 0, staub: o.staub ?? .3}); if (o.helm) { const q = this.figuren.at(-1).ohne = M.slice(), h = add(J.huefte, J.rumpf, .42); q.fill(0, 24, 36); for (let j = 0; j < 3; j++) q[27 + j * 4] = h[j]; }
  },
  // z: {p, f Skirichtung, n Schneenormale, neig, tief, quer, luft 0..1, griff, hocke, stock, schub, zeit, oben}
  skifahrer(z, k = BERG.GEWAND, o = {}) {
    const {p, n, zeit: t} = z, fn = z.f[0] * n[0] + z.f[1] * n[1] + z.f[2] * n[2], f = z.luft ? z.f : norm(add(z.f, n, -fn)), S = Math.sin, tief = klemm(z.tief, 0, 1), neig = z.neig, qa = z.quer ?? 0, hang = z.luft ?? 0, J = {bein: [], arm: [], ski: []};
    // Ski: quer beim Bremsen, aufgekantet in der Kurve
    const sf = drehUm(f, n, -qa), sr = kreuz(sf, n), auf = n, breit = .125 + .07 * Math.abs(neig) + (z.schub ?? 0) * .05, schieb = z.schub ? S(t * 5.2) * z.schub : 0, kant = klemm(neig * 1.02 + (Math.abs(qa) > .5 ? Math.sign(qa) * .35 : 0), -1.1, 1.1), fuss = [], voraus = -Math.sign(neig) * Math.abs(neig) * .12;
    for (const s of [-1, 1]) { const X = drehUm(sr, sf, kant), Y = kreuz(X, sf), y0 = Math.abs(S(kant)) * .055 + (hang ? (z.kreuz ?? 0) * s * .1 : 0); let m = add(add(add(p, sr, s * breit), sf, s * voraus), auf, y0 + .02), Z = sf; if (schieb) { Z = drehUm(sf, n, -s * .32 * z.schub); m = add(add(m, sr, s * Math.max(0, s * schieb) * .16), sf, -Math.max(0, s * schieb) * .25); m = add(m, auf, Math.max(0, -s * schieb) * .06); }
      if (hang && z.griff) { const g = z.grab ?? 0, q = z.griff; Z = drehUm(sf, n, s * [.16, -.24, .1, .06, .05][g] * q); m = add(m, auf, [.05, .1 + s * .03, .12, .06, .06][g] * q); const kipp = g === 3 ? .34 : g === 4 && s === 1 ? -.62 : g === 2 ? -.3 : 0; if (kipp) Z = drehUm(Z, X, kipp * q); }
      const X2 = norm(kreuz(Z, Y)), Y2 = kreuz(X2, Z); J.ski.push({m, X: X2, Y: Y2, Z}); fuss.push({m: add(m, Y2, .085), X: X2, Y: Y2, Z}); }
    // Becken: über den Ski, in die Kurve gelegt. Der Oberkörper bleibt aufrechter
    const oben = z.oben ?? misch(n, [0, 1, 0], hang ? 0 : .45), up = norm(oben), hoch = .94 - .4 * tief + (z.stoss ?? 0) * .35, achse = drehUm(up, f, neig), vorn = quer(f, up), rechts = kreuz(vorn, up); let huefte = add(add(p, achse, z.sitz ? .58 : hoch), vorn, z.sitz ? -.43 : -.08 - .17 * tief + (hang ? .05 : 0)); if (z.schub) huefte = add(huefte, rechts, schieb * .08);
    const atem = S(t * 2.1) * .012, ang = drehUm(up, f, neig * .42), beug = (z.sitz ? .12 : .3 + .78 * tief + (z.hocke ?? 0) * .32 - hang * .15) + atem, rumpf = drehUm(ang, rechts, -beug), rv = quer(vorn, rumpf), rr0 = kreuz(rv, rumpf), gegen = qa * .75 + neig * .12, rr = drehUm(rr0, rumpf, gegen), rf = kreuz(rumpf, rr), brust = add(huefte, rumpf, .37), hals = add(huefte, rumpf, .55), kv = norm(add(vorn, up, -.12 - .1 * (z.blick ?? 0))), kr = norm(kreuz(kv, up)), ku = kreuz(kr, kv), kopfM = add(add(hals, misch(rumpf, up, .6), .135), kv, .045);
    const by = norm(drehUm(drehUm(up, f, neig * .7), rechts, -beug * .42)), bz = quer(drehUm(vorn, by, gegen * .3), by); Object.assign(J, {huefte, rumpf, rr, rf, by, bz, bx: kreuz(bz, by), kopf: kopfM, kr, ku, kv});
    for (const [i, s] of [-1, 1].entries()) { const u = fuss[i], hu = add(add(huefte, J.bx, s * .092), by, -.05), ende = add(u.m, u.Y, .2), pol = add(add(u.Z, u.X, s * .1), up, .1); J.bein.push({hu, knie: gelenk(hu, ende, .43, .33, pol), ende, pol, fuss: u}); }
    const hk = z.hocke ?? 0, stock = z.stock ?? 0, tr = z.arme ?? 0;
    for (const [i, s] of [-1, 1].entries()) {
      const sch = add(add(brust, rr, s * .195), rumpf, .085); let hand = add(add(add(sch, vorn, .4), rechts, s * (.17 - .1 * hk)), up, -.24 + .16 * hk);
      if (z.helm) hand = add(add(add(hand, vorn, .16), up, .17), rechts, s * .09);
      if (z.schub) hand = add(add(hand, vorn, -.3 * (.5 + .5 * S(t * 5.2 * 2))), up, -.12 * (.5 + .5 * S(t * 5.2 * 2))); if (hk > .02) hand = misch(hand, add(add(add(kopfM, vorn, .24), rechts, s * .085), up, -.14), hk); if (stock * s > 0) hand = add(add(hand, vorn, .16 * Math.abs(stock)), up, .1 * Math.abs(stock)); hand = add(hand, up, neig * s * -.14);
      if (hang) hand = misch(hand, add(add(sch, rechts, s * (.42 + .05 * S(t * 7 + i))), up, .02 + .2 * tr + .06 * S(t * 6 + i * 2)), hang * (1 - hk) * .85); if (z.griff && i === 1) { const [b, x, l] = [[1, .1, .24], [0, .02, .34], [0, .05, -.26], [1, .02, .66], [1, .03, -.62]][z.grab ?? 0], u = fuss[b]; hand = misch(hand, add(add(u.m, u.X, x), u.Z, l), z.griff); } if (tr && !hang) hand = misch(hand, add(add(sch, rechts, s * .3), up, .5), tr);
      const d = Math.hypot(...sub(hand, sch)), arm = z.griff && i === 1 ? .66 : .575; if (d > arm) hand = add(sch, norm(sub(hand, sch)), arm); const pol = add(add(mal(up, -1), rechts, s * .75), vorn, -.35);
      const unten = norm(add(add(mal(up, -.8 + hk * .62), vorn, -.62 - hk * .5 + Math.max(0, stock * s) * 1.25 - (z.schub ? .3 : 0)), rechts, s * (.12 + hang * .2 - hk * .06))); J.arm.push({sch, elb: gelenk(sch, hand, .3, .285, pol), hand, pol, unten}); }
    this.figurDazu(J, k, {p, bieg: -.028 * Math.min(1, Math.abs(neig)) * (1 - hang) + .02 * hang, eigen: k === BERG.GEWAND, staub: z.staub, helm: z.helm, ...o}); return {huefte, kopf: kopfM, brust};
  },
  // Sturz: der Körper purzelt, die Ski liegen getrennt
  purzler(p, w, wild, k = BERG.GEWAND, t = 0) {
    const a = norm([Math.sin(w * .37), .2, Math.cos(w * .53)]), R = q => drehUm(q, a, w), T = q => add(add(p, R(sub(q, [0, .5, 0]))), [0, .42, 0]), s = x => Math.sin(t * 7 + x) * wild, X = [-1, 0, 0], b = .25 + .2 * s(0), ru = norm([.08 * s(5), Math.cos(b), Math.sin(b)]), rf = quer([0, 0, 1], ru), rr = kreuz(rf, ru), h = [0, .5, 0], ko = norm([.2 * s(1), 1, .35 + .2 * s(2)]), kv = quer([.3 * s(3), 0, 1], ko), J = {huefte: T(h), rumpf: R(ru), rr: R(rr), rf: R(rf), bx: R(X), by: R([0, 1, 0]), bz: R([0, 0, 1]), kopf: T(add(add(h, ru, .56), ko, .125)), kr: R(kreuz(kv, ko)), ku: R(ko), kv: R(kv), bein: [], arm: []};
    for (const v of [-1, 1]) { const hu = add([-v * .092, .45, 0], [0, 0, 0]), kn = add(hu, norm([-v * (.25 + .15 * s(v)), -.55, .75 + .35 * s(v)]), .43), pol = [-v * .2, .1, 1], en = add(kn, norm([-v * .1, -.9, -.45 + .7 * s(v * 2)]), .33), y = norm(sub(kn, en)), fz = quer([-v * .35, -.1, 1], y), sch = add(add(add(h, ru, .455), rr, v * .195), rf, 0), el = add(sch, norm([-v * .8, -.35 + .8 * s(v + 3), .35]), .3), ha = add(el, norm([-v * .5, .3 + .7 * s(v + 4), .8]), .285);
      J.bein.push({hu: T(hu), knie: T(kn), ende: T(en), pol: R(pol), fuss: {m: T(add(en, y, -.2)), X: R(kreuz(fz, y)), Y: R(y), Z: R(fz)}}); J.arm.push({sch: T(sch), elb: T(el), hand: T(ha), pol: R([0, -1, -.4]), unten: R([0, -.8, .6]), stock: false}); }
    J.ski = null; this.figurDazu(J, k, {p, eigen: k === BERG.GEWAND, staub: 1}); },
  // Andere Skifahrer in der Nähe: dieselbe Figur mit weniger Ecken und eigener Kleidung
  nahFahrer(f, d) { this.figurAn(); if (this.figuren.length > 13) return false; const W = this.spiel.welt, n = W.normale(f.x, f.z, 1.2), y = W.h(f.x, f.z), x = Math.sin(f.yaw), z = Math.cos(f.yaw), q = f.ph * 7 % 1, H = [0x1a1d21, 0xe8eaec, 0x2b3a55, 0xb02a26, 0x3d4247]; f.kl ??= {jacke: f.j, jacke2: q < .5 ? f.j : f.h ^ 0x101010, hose: f.h, helm: H[f.ph * 13 % 5 | 0], brille: [0x35b07a, 0xe08a2a, 0x3a6fc0][f.ph * 5 % 3 | 0], schuh: q < .4 ? 0xdfe3e8 : 0x2c3036, rucksack: q > .7 ? 0x2a2e34 : f.j, ski: H[f.ph * 17 % 5 | 0] ^ 0x223344}; const g = (f.kind ? .72 : .95 + .1 * q) * Math.min(1, (f.an ?? 1) + .12), p = [f.x, y, f.z];
    this.skifahrer({p, f: norm([x, -(n[0] * x + n[2] * z) / n[1], z]), n, neig: f.neig * .85, tief: .22 + .3 * Math.abs(f.neig) + .08 * Math.sin(this.zeit * 1.3 + f.ph), quer: 0, stock: Math.abs(f.neig) < .12 ? Math.sign(f.neig) * .7 : 0, zeit: this.zeit + f.ph * 3}, f.kl, {klein: d > 5, gross: g, staub: .2}); if (d < 45 && Math.abs(f.neig) > .2) for (let i = 0; i < 2; i++) this.staub(p[0] - x * (.5 + Math.random()) + z * Math.sign(f.neig) * -.4, p[1] + .1 + Math.random() * .25, p[2] - z * (.5 + Math.random()) - x * Math.sign(f.neig) * -.4, .25 + Math.random() * .4, .16, 0, Math.random()); return true; },
  // Leute im Sessel und am Schlepplift
  sitzen(x, y, z, yaw, i, d) { this.figurAn(); if (this.figuren.length > 12) return false; const f = [Math.sin(yaw), 0, Math.cos(yaw)], r = [-f[2], 0, f[0]], J = this.fahrer; for (const [k, s] of [-.88, 0, .88].entries()) { if ((i * 3 + k) % 4 === 3) continue; const q = J[(i * 13 + k * 7) % J.length]; q.kl ??= {jacke: q.j, hose: q.h, helm: k & 1 ? 0xe8eaec : 0x1a1d21, brille: 0xe08a2a, schuh: 0x2c3036, rucksack: q.j, ski: 0x33506a}; this.skifahrer({p: [x + r[0] * s + f[0] * .44, y - 3.47, z + r[2] * s + f[2] * .44], f, n: [0, 1, 0], oben: [0, 1, 0], neig: 0, tief: .92, sitz: true, zeit: this.zeit + k * 2}, q.kl, {klein: d > 5, staub: .4}); } return true; },
  // Liftstützen aus der Nähe: Rollenbatterien, Leiter, Schutzmatten am Fuß
  stuetzenNah() { const W = this.spiel.welt, a = this.auge, hm = {g: 13, s: 8.5, t: 5.5}; for (const l of this.lift) for (const q of l.stuetzen) { const d = Math.hypot(q[0] - a[0], q[1] - a[2]); if (d > 190) continue; if (!q.r) { const g = l.p.findIndex(p => Math.hypot(p[0] - q[0], p[2] - q[1]) < .5), u = l.p[Math.max(0, g - 1)], v = l.p[Math.min(l.p.length - 1, g + 1)]; q.r = norm([v[0] - u[0], 0, v[2] - u[2]]); q.h = l.p[Math.max(0, g)][1]; q.s = norm([v[0] - u[0], v[1] - u[1], v[2] - u[2]]); }
    const r = q.r, n = [-r[2], 0, r[0]], y0 = W.h(q[0], q[1]), H = q.h, gr = l.art === "g" ? 1 : .7, T = (s, f, y) => [q[0] + n[0] * s + r[0] * f, y, q[1] + n[2] * s + r[2] * f];
    for (const s of [-1, 1]) { this.teil("quader", T(s * l.seit, 0, H - .16), mal(n, .14), [0, .2, 0], mal(q.s, l.art === "t" ? 1 : 3.4), 0x8c949c, 0); if (d < 90) for (let k = -3; k <= 3; k++) { const p = add(T(s * l.seit, 0, H - .07), q.s, k * .5); this.glied(add(p, n, -.07), add(p, n, .07), .17, 0x22262b); } }
    if (d < 120) { for (const s of [-1, 1]) this.glied(T(s * .2, -gr * .8, y0 + 2.4), T(s * .2, -gr * .8, H + 1), .025, 0xaab0b6); for (let y = y0 + 2.5; y < H + .8; y += .42) this.glied(T(-.2, -gr * .8, y), T(.2, -gr * .8, y), .015, 0xaab0b6); this.glied(T(-l.seit, .9, H + 1), T(l.seit, .9, H + 1), .03, 0xaab0b6); }
    if (l.art !== "g" || W.rand(q[0], q[1]) > -12) { const m = T(0, 0, y0 - .2); this.glied(m, [m[0], y0 + 2.05, m[2]], gr * .5 + .34, 0xe2571c); this.glied([m[0], y0 + 1.5, m[2]], [m[0], y0 + 1.75, m[2]], gr * .5 + .345, 0xf0f2f4); } } },
  loserSki(p, f, u, k = BERG.GEWAND) { this.figurAn(); const M = new Float32Array(KN * 12), X = kreuz(f, u); this.setzeKnochen(M, 15, p, X, u, f); this.figuren.push({M, f: k.f ??= farben(k), klein: false, eigen: false, m: p, bieg: 0, staub: 1}); },
  figurZeichnen(tiefe, wahl) { const gl = this.gl, P = tiefe ? "figurT" : "figur"; let da = false; for (const q of this.figuren) { if (!wahl(q)) continue; const M = tiefe ? q.M : q.ohne ?? q.M, e = {uKn: M, uBieg: q.bieg, uKl: q.f, uEigen: q.eigen ? 1 : 0, uStaubig: q.staub}; if (!da) { this.nimm(P, tiefe ? {...tiefe, ...e} : e); da = true; } else { const u = this.prog[P].u; gl.uniform4fv(u.uKn[0], M); if (u.uBieg) gl.uniform1f(u.uBieg[0], q.bieg); if (u.uKl) gl.uniform3fv(u.uKl[0], q.f); if (u.uEigen) gl.uniform1f(u.uEigen[0], e.uEigen); if (u.uStaubig) gl.uniform1f(u.uStaubig[0], q.staub); } const V = this.figV[q.klein ? 1 : 0]; gl.bindVertexArray(V.v); gl.drawElements(gl.TRIANGLES, V.n, gl.UNSIGNED_SHORT, 0); } },
  // Beide Schattenkarten zeichnen, vor dem eigentlichen Bild
  schattenKarten() {
    this.figurAn(); this.haeuserNah(); const gl = this.gl, L = this.u.uLichtR, r = norm(kreuz(L, Math.abs(L[1]) > .98 ? [1, 0, 0] : [0, 1, 0])), u = kreuz(r, L), v = mal(L, -1), nacht = this.u.uLichtF[1] < .06 || L[1] < .02;
    const matrix = (m, R, q, D) => { const e = 2 * R / q, x = Math.round(sk(m, r) / e) * e, y = Math.round(sk(m, u) / e) * e, z = sk(m, v); return new Float32Array([r[0] / R, u[0] / R, v[0] / D, 0, r[1] / R, u[1] / R, v[1] / D, 0, r[2] / R, u[2] / R, v[2] / D, 0, -x / R, -y / R, -z / D, 1]); };
    const eig = this.figuren.find(q => q.eigen), A = this.auge, V = this.vor, m2 = add(eig?.m ?? A, norm([V[0], 0, V[2]]), 58), R2 = 92, M1 = matrix(eig?.m ?? A, 1.75, this.sk1.q, 60), M2 = matrix(m2, R2, this.sk2.q, 420); Object.assign(this.u, {uArt: 2, uRau: this.rauT, uRau3: this.rau3T, uStein: this.steinT, uSt1: this.sk1.t, uSt2: this.sk2.t, uSK1: M1, uSK2: M2, uSPix: [1 / this.sk1.q, 1 / this.sk2.q], uSFern: nacht ? 0 : 120});
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clearDepth(1); gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sk1.f); gl.viewport(0, 0, this.sk1.q, this.sk1.q); gl.clear(gl.DEPTH_BUFFER_BIT); gl.polygonOffset(1.5, 2); if (!nacht && eig) this.figurZeichnen({uVP: M1}, q => q.eigen);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sk2.f); gl.viewport(0, 0, this.sk2.q, this.sk2.q); gl.clear(gl.DEPTH_BUFFER_BIT); gl.polygonOffset(2, 4); if (nacht) { gl.disable(gl.POLYGON_OFFSET_FILL); return; } const T = {uVP: M2, uAug: add(m2, L, 9000), uU: u}, W = 3584;
    this.figurZeichnen({uVP: M2}, q => !q.eigen);
    // Bäume: nur die Kacheln, die ihren Schatten hierher werfen können
    const S = Object.assign({}, T); S.uSchA = this.u.uSchA ?? new Float32Array(32); S.uSchB = this.u.uSchB ?? new Float32Array(32); S.uRelief = this.spiel.welt.relief; const lang = Math.min(260, 34 / Math.max(L[1], .08)), hx = L[0] * lang, hz = L[2] * lang, x0 = m2[0] - R2 * 1.1 + Math.min(0, hx), x1 = m2[0] + R2 * 1.1 + Math.max(0, hx), z0 = m2[2] - R2 * 1.1 + Math.min(0, hz), z1 = m2[2] + R2 * 1.1 + Math.max(0, hz); let an = false;
    this.kacheln.forEach(([x, z], i) => { if (x > x1 || x + 448 < x0 || z > z1 || z + 448 < z0) return; const [s, n] = this.baumFeld[i]; if (!n) return; if (!an) { this.nimm("baumT", S); gl.bindVertexArray(this.baumVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.baumPuffer); an = true; } gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 12, s * 12); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.baumN, n); });
    this.nimm("dingT", T); for (const k in this.dinge) { const D = this.dinge[k]; if (D.z && k !== "schirm" && !k.endsWith("F") && !k.startsWith("vogel")) { gl.bindVertexArray(D.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, D.n, D.z); } }
    let n = 0; if (this.stk) for (const s of Object.values(this.stk)) n += s.z; if (n) { this.nimm("stueckT", T); for (const s of Object.values(this.stk)) if (s.z) { gl.bindBuffer(gl.ARRAY_BUFFER, s.i); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.d, 0, s.z * 14); gl.bindVertexArray(s.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, s.n, s.z); } } gl.disable(gl.POLYGON_OFFSET_FILL);
  }
});
// Kantenglättung mit vier Proben je Bildpunkt, danach leichtes Leuchten heller Stellen
{ const [v, f] = BERG.P.fertig, t = (s, a, b) => { if (!s.includes(a)) throw new Error("Bild: " + a.slice(0, 40)); return s.replace(a, b); };
  let F = t(f, "uniform vec3 uGlutF;", "uniform vec3 uGlutF;uniform sampler2D uGlanz;"); F = t(F, "if(ma-mi>.06)", "if(ma-mi>.16)"); F = t(F, "  vec4 w=vec4(0);", "  else c+=(c*4.-texture(uBild1,u+uPix*vec2(1,0)).rgb-texture(uBild1,u-uPix*vec2(1,0)).rgb-texture(uBild1,u+uPix*vec2(0,1)).rgb-texture(uBild1,u-uPix*vec2(0,1)).rgb)*.13;\n  vec4 w=vec4(0);"); F = t(F, "c+=uBlitz*", "vec3 gz=texture(uGlanz,u).rgb;c=1.-(1.-clamp(c,0.,1.))*(1.-gz*.2);c+=uBlitz*"); BERG.P.fertigS = [v, F];
  BERG.P.glanz = [v, `#version 300 es
precision highp float;in vec2 vU;out vec4 o;uniform sampler2D uBildG;uniform vec2 uSchritt;uniform float uAb;void main(){vec3 c=vec3(0);float s=0.;for(int i=-5;i<=5;i++){float g=exp(-float(i*i)*.11);vec3 t=texture(uBildG,vU+uSchritt*float(i)).rgb;t*=uAb>0.?smoothstep(uAb,1.,dot(t,vec3(.3,.59,.11))):1.;c+=t*g;s+=g;}o=vec4(c/s,1.);}`]; }
Object.assign(Berg.prototype, {
  glattAn(b, h) { const gl = this.gl; for (const q of this.ms ?? []) gl.deleteRenderbuffer(q); const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), rb = (f, a) => { const q = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, q); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, b, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, q); return q; };
    const F = this.mFest ??= gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, F); this.ms = [rb(gl.RGBA8, gl.COLOR_ATTACHMENT0), rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT)]; this.mF = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE ? F : null;
    for (const q of this.gz ?? []) { gl.deleteTexture(q.t); gl.deleteFramebuffer(q.f); } this.gb = [Math.max(2, b >> 3), Math.max(2, h >> 3)]; this.gz = [0, 1].map(() => { const t = this.tex(gl.RGBA8, ...this.gb, gl.RGBA, gl.UNSIGNED_BYTE, null), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return {t, f}; }); },
  glattLoesen() { const gl = this.gl; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.mF); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fb); gl.blitFramebuffer(0, 0, this.b, this.hh, 0, 0, this.b, this.hh, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.mF); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); },
  leuchten() { const gl = this.gl, [a, b] = this.gz; gl.viewport(0, 0, ...this.gb); gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); this.nimm("glanz", {uBildG: this.zt[0], uSchritt: [1.3 / this.gb[0], 0], uAb: .8}); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); this.nimm("glanz", {uBildG: a.t, uSchritt: [0, 1.3 / this.gb[1]], uAb: 0}); gl.drawArrays(gl.TRIANGLES, 0, 3); this.u.uGlanz = b.t; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.b, this.hh); }
});
Object.assign(BERG, {ladeFigur, SCHATTEN, RUHE});
}
