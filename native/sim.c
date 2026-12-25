/* Supreme simulation core — cloth, hair and particles that meet moving things.
   Plain C for WebAssembly, no library. Everything lives in world space; one step() is one frame, cut into small steps (XPBD).
   build: see build.sh */
#include <stdint.h>
typedef uint32_t u32;typedef int32_t i32;typedef uint8_t u8;typedef uint64_t u64;
#define EXP(n) __attribute__((export_name(#n)))
#define INL static inline __attribute__((always_inline))
#define PI 3.14159265358979f
#define INF 1e30f
extern u8 __heap_base;

/* ---------------- memory ---------------- */
static u32 top;
EXP(alloc) u32 alloc(u32 n){
  if(!top)top=((u32)&__heap_base+15)&~15u;u32 p=top,e=top+((n+15)&~15u);if(e<top)return 0;u32 need=(u32)(((u64)e+65535)>>16),have=__builtin_wasm_memory_size(0);
  if(need>have&&__builtin_wasm_memory_grow(0,need-have)==(u32)-1)return 0;top=e;return p;}
void*memset(void*d,int c,__SIZE_TYPE__ n){u8*p=d;while(n--)*p++=(u8)c;return d;}
void*memcpy(void*d,const void*s,__SIZE_TYPE__ n){u8*p=d;const u8*q=s;while(n--)*p++=*q++;return d;}
static i32 oom;
static void*grab(u32 n){void*p=(void*)alloc(n);if(!p){oom=1;return 0;}memset(p,0,n);return p;}
#define NEW(T,n) ((T*)grab(sizeof(T)*(u32)(n)))

/* ---------------- math ---------------- */
INL float fsqrt(float x){return __builtin_sqrtf(x);}
INL float fabs_(float x){return __builtin_fabsf(x);}
INL float fmin_(float a,float b){return a<b?a:b;}
INL float fmax_(float a,float b){return a>b?a:b;}
INL float clamp(float x,float a,float b){return x<a?a:x>b?b:x;}
INL float floor_(float x){return __builtin_floorf(x);}
INL void sincos_(float x,float*s,float*c){
  float q=floor_(x*(2/PI)+.5f);i32 n=(i32)q;float r=x-q*1.5703125f;r-=q*4.837512969970703e-4f;r-=q*7.54978995489188e-8f;float z=r*r;
  float S=r+r*z*(-1.6666654611e-1f+z*(8.3321608736e-3f-z*1.9515295891e-4f)),C=1-.5f*z+z*z*(4.166664568298827e-2f+z*(-1.388731625493765e-3f+z*2.443315711809948e-5f));
  switch(n&3){case 0:*s=S;*c=C;break;case 1:*s=C;*c=-S;break;case 2:*s=-S;*c=-C;break;default:*s=-C;*c=S;}}
static float exp_(float x){if(x<-40)return 0;if(x>40)x=40;float r=1+x/256;for(i32 i=0;i<8;i++)r*=r;return r;}
typedef struct{float x,y,z;}V;
INL V v3(float x,float y,float z){V r={x,y,z};return r;}
INL V add(V a,V b){return v3(a.x+b.x,a.y+b.y,a.z+b.z);}
INL V sub(V a,V b){return v3(a.x-b.x,a.y-b.y,a.z-b.z);}
INL V sc(V a,float s){return v3(a.x*s,a.y*s,a.z*s);}
INL V mad(V a,V b,float s){return v3(a.x+b.x*s,a.y+b.y*s,a.z+b.z*s);}
INL V mix(V a,V b,float t){return v3(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,a.z+(b.z-a.z)*t);}
INL float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
INL V cross(V a,V b){return v3(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
INL float len2(V a){return dot(a,a);}
INL float len(V a){return fsqrt(dot(a,a));}
INL V unit(V a){float l=len(a);return l>1e-20f?sc(a,1/l):v3(0,0,0);}
INL i32 fine(V a){return fabs_(a.x)+fabs_(a.y)+fabs_(a.z)<1e7f;} /* false for NaN too */

/* ---------------- chance and noise, the same on every machine ---------------- */
INL u32 mixh(u32 h){h^=h>>16;h*=0x7feb352du;h^=h>>15;h*=0x846ca68bu;h^=h>>16;return h;}
INL u32 hash3(u32 a,u32 b,u32 c){return mixh(a*0x9e3779b1u^mixh(b*0x85ebca77u^mixh(c+0x27d4eb2fu)));}
INL float rnd(u32 a,u32 b,u32 c){return (float)(hash3(a,b,c)>>8)*(1.f/16777216);}
/* smooth noise with its slope: r[0] value, r[1..3] slope */
static void noised(V p,u32 s,float*r){
  float fx=floor_(p.x),fy=floor_(p.y),fz=floor_(p.z);i32 X=(i32)fx,Y=(i32)fy,Z=(i32)fz;float x=p.x-fx,y=p.y-fy,z=p.z-fz;
  float ux=x*x*x*(x*(x*6-15)+10),uy=y*y*y*(y*(y*6-15)+10),uz=z*z*z*(z*(z*6-15)+10),dx=30*x*x*(x*(x-2)+1),dy=30*y*y*(y*(y-2)+1),dz=30*z*z*(z*(z-2)+1);
#define H(i,j,k) ((float)(hash3((u32)(X+i)^s,(u32)(Y+j),(u32)(Z+k))>>8)*(2.f/16777216)-1)
  float a=H(0,0,0),b=H(1,0,0),c=H(0,1,0),d=H(1,1,0),e=H(0,0,1),f=H(1,0,1),g=H(0,1,1),h=H(1,1,1);
  float k1=b-a,k2=c-a,k3=e-a,k4=a-b-c+d,k5=a-c-e+g,k6=a-b-e+f,k7=-a+b+c-d+e-f-g+h;
  r[0]=a+k1*ux+k2*uy+k3*uz+k4*ux*uy+k5*uy*uz+k6*uz*ux+k7*ux*uy*uz;r[1]=dx*(k1+k4*uy+k6*uz+k7*uy*uz);r[2]=dy*(k2+k5*uz+k4*ux+k7*uz*ux);r[3]=dz*(k3+k6*ux+k5*uy+k7*ux*uy);}
/* a flow without sources, for smoke and dust */
static V curl(V p,u32 s){float a[4],b[4],c[4];noised(p,s,a);noised(v3(p.x+31.4f,p.y-17.7f,p.z+5.3f),s+11,b);noised(v3(p.x-12.9f,p.y+47.1f,p.z-23.6f),s+23,c);return v3(c[2]-b[3],a[3]-c[1],b[1]-a[2]);}

/* ---------------- the world ---------------- */
static struct{V g,wind;float gust,ground,dt,t,h,calm;i32 hasGround,sub;u32 seed;}W;
EXP(world) void world(float gx,float gy,float gz,float wx,float wy,float wz,float gust,float ground,i32 hasGround,i32 sub,float dt,u32 seed){
  W.g=v3(gx,gy,gz);W.wind=v3(wx,wy,wz);W.gust=gust;W.ground=ground;W.hasGround=hasGround;W.sub=sub<1?1:sub>200?200:sub;W.dt=dt;W.h=dt/(float)W.sub;W.seed=seed;}
EXP(clock) void clock_(float t){W.t=t;}
EXP(calm) void calm(float v){W.calm=v;} /* extra damping while everything may come to rest before the first frame */
/* gusts drift along with the wind and change on their way */
static V windAt(V p,float t){
  float s=len(W.wind);if(s<1e-6f)return v3(0,0,0);if(!(W.gust>0))return W.wind;V q=mad(p,W.wind,-t*.8f);float a[4],b[4],c[4];
  noised(v3(q.x*.55f,q.y*.55f+t*.35f,q.z*.55f),W.seed,a);noised(v3(q.x*1.3f+9,q.y*1.3f-t*.6f,q.z*1.3f),W.seed+5,b);noised(v3(q.x*.9f-4,q.y*.9f+t*.5f,q.z*.9f+7),W.seed+9,c);
  float k=1+W.gust*(a[0]*.9f+b[0]*.45f);V w=sc(W.wind,k<0?0:k);float e=W.gust*s*.55f;return v3(w.x+b[0]*e,w.y+c[0]*e*.8f,w.z+a[0]*e*.6f+c[0]*e*.4f);}

/* ---------------- things to bump into: triangles in a tree of boxes that is fitted anew every frame ---------------- */
typedef struct{float a[3];i32 l;float b[3];i32 n;}Node; /* n>0: a leaf with n triangles from l on; else children l and l+1 */
typedef struct{i32 nv,nt,nn,closed,still,sharp,on,nk;V*p0,*p1;u32*I;u32*T;Node*N;float fric,move;V lo,hi;i32*kv,*ka,*kt;V*kn,*fn;}Col; /* kv: its sharp points, kt: the faces around them, kn: the way out there */
#define MAXC 512
static Col C[MAXC];static i32 nC;
static i32 ac[MAXC],nac;static u8 was[MAXC]; /* the ones near the cloth right now, and who was near a step ago */
typedef struct{V q;V n;float d2;float a,b;i32 t,in;}Hit; /* spot, plain normal (not unit), distance², place in the triangle, inside its outline */
INL V at0(const Col*c,u32 i,float t){return c->still?c->p1[i]:mix(c->p0[i],c->p1[i],t);}
static void boxOf(Col*c,Node*k){
  float a[3]={INF,INF,INF},b[3]={-INF,-INF,-INF};
  if(k->n>0){for(i32 i=0;i<k->n;i++){u32 t=c->T[k->l+i]*3;for(i32 j=0;j<3;j++){const float*p=&c->p0[c->I[t+j]].x,*q=&c->p1[c->I[t+j]].x;for(i32 x=0;x<3;x++){a[x]=fmin_(a[x],fmin_(p[x],q[x]));b[x]=fmax_(b[x],fmax_(p[x],q[x]));}}}}
  else{Node*u=c->N+k->l,*v=u+1;for(i32 x=0;x<3;x++){a[x]=fmin_(u->a[x],v->a[x]);b[x]=fmax_(u->b[x],v->b[x]);}}
  for(i32 x=0;x<3;x++){k->a[x]=a[x];k->b[x]=b[x];}}
static void facing(Col*c){if(c->fn)for(i32 t=0;t<c->nt;t++){const u32*I=c->I+t*3;c->fn[t]=unit(cross(sub(c->p1[I[1]],c->p1[I[0]]),sub(c->p1[I[2]],c->p1[I[0]])));}}
static void fit(Col*c){for(i32 i=c->nn-1;i>=0;i--)boxOf(c,c->N+i);c->lo=v3(c->N[0].a[0],c->N[0].a[1],c->N[0].a[2]);c->hi=v3(c->N[0].b[0],c->N[0].b[1],c->N[0].b[2]);}
EXP(col_new) i32 col_new(i32 nv,i32 nt,V*P,u32*I,i32 closed,i32 sharp,float fric){
  if(nC>=MAXC||nt<1)return -1;Col*c=C+nC;c->nv=nv;c->nt=nt;c->p1=P;c->I=I;c->closed=closed;c->sharp=sharp;c->fric=fric;c->still=1;c->on=1;c->move=0;c->p0=NEW(V,nv);c->T=NEW(u32,nt);c->N=NEW(Node,nt*2+1);V*M=NEW(V,nt);if(oom)return -1;
  memcpy(c->p0,P,sizeof(V)*(u32)nv);for(i32 i=0;i<nt;i++){c->T[i]=(u32)i;M[i]=sc(add(add(P[I[i*3]],P[I[i*3+1]]),P[I[i*3+2]]),1.f/3);}
  c->N[0].l=0;c->N[0].n=nt;c->nn=1;i32 st[128],sp=0;st[sp++]=0;
  while(sp){Node*k=c->N+st[--sp];if(k->n<=4)continue;float a[3]={INF,INF,INF},b[3]={-INF,-INF,-INF};u32*T=c->T+k->l;for(i32 i=0;i<k->n;i++){float*m=&M[T[i]].x;for(i32 x=0;x<3;x++){a[x]=fmin_(a[x],m[x]);b[x]=fmax_(b[x],m[x]);}}
    i32 ax=0;for(i32 x=1;x<3;x++)if(b[x]-a[x]>b[ax]-a[ax])ax=x;float mid=(a[ax]+b[ax])*.5f;i32 i=0,j=k->n-1;while(i<=j){if((&M[T[i]].x)[ax]<mid)i++;else{u32 q=T[i];T[i]=T[j];T[j]=q;j--;}}
    if(i==0||i==k->n||sp>100)i=k->n/2;i32 u=c->nn;c->nn+=2;c->N[u].l=k->l;c->N[u].n=i;c->N[u+1].l=k->l+i;c->N[u+1].n=k->n-i;k->l=u;k->n=0;st[sp++]=u;st[sp++]=u+1;}
  fit(c);c->nk=0;c->fn=0;if(sharp){c->fn=NEW(V,nt);if(oom)return -1;facing(c);}
  if(sharp){/* points where faces meet at a sharp angle and stick out */i32*ct=NEW(i32,nv+1);V*sn=NEW(V,nv);float*mi=NEW(float,nv);V*fn=NEW(V,nt);if(oom)return -1;for(i32 t=0;t<nt;t++){fn[t]=unit(cross(sub(P[I[t*3+1]],P[I[t*3]]),sub(P[I[t*3+2]],P[I[t*3]])));for(i32 j=0;j<3;j++){ct[I[t*3+j]+1]++;sn[I[t*3+j]]=add(sn[I[t*3+j]],fn[t]);}}
    for(i32 v=0;v<nv;v++){mi[v]=1;sn[v]=unit(sn[v]);ct[v+1]+=ct[v];}for(i32 t=0;t<nt;t++)for(i32 j=0;j<3;j++){u32 v=I[t*3+j];mi[v]=fmin_(mi[v],dot(fn[t],sn[v]));/* sticks out: the other corners of its faces lie behind it */}
    i32 m=0;for(i32 v=0;v<nv;v++)if(mi[v]<.86f&&mi[v]>.02f)m++;if(m&&m<=8000){c->kv=NEW(i32,m);c->ka=NEW(i32,m+1);c->kn=NEW(V,m);i32*at=NEW(i32,nv);i32*all=NEW(i32,nt*3);if(oom)return -1;for(i32 v=0;v<nv;v++)at[v]=ct[v];for(i32 t=0;t<nt;t++)for(i32 j=0;j<3;j++)all[at[I[t*3+j]]++]=t;
      i32 q=0;for(i32 v=0;v<nv;v++)if(mi[v]<.86f&&mi[v]>.02f){i32 out=1;for(i32 e=ct[v];e<ct[v+1]&&out;e++)for(i32 j=0;j<3;j++){V d=sub(P[I[all[e]*3+j]],P[v]);if(dot(d,sn[v])>len(d)*.02f){out=0;break;}}if(out)c->kv[q++]=v;}
      i32 tot=0;for(i32 e=0;e<q;e++)tot+=ct[c->kv[e]+1]-ct[c->kv[e]];c->kt=NEW(i32,tot);if(oom)return -1;tot=0;for(i32 e=0;e<q;e++){c->ka[e]=tot;for(i32 z=ct[c->kv[e]];z<ct[c->kv[e]+1];z++)c->kt[tot++]=all[z];}c->ka[q]=tot;c->nk=q;}}
  return nC++;}
/* the caller has written new places into p1 after col_next copied the old ones to p0 */
EXP(col_next) V*col_next(i32 i){Col*c=C+i;memcpy(c->p0,c->p1,sizeof(V)*(u32)c->nv);return c->p1;}
EXP(col_done) void col_done(i32 i,i32 moved){Col*c=C+i;c->still=!moved;c->move=0;if(moved){float m=0;for(i32 k=0;k<c->nv;k++)m=fmax_(m,len2(sub(c->p1[k],c->p0[k])));c->move=fsqrt(m);if(c->move<1e-9f){c->still=1;c->move=0;}else facing(c);}fit(c);}
EXP(col_on) void col_on(i32 i,i32 on){C[i].on=on;}

static V closestTri(V p,V a,V b,V c,float*s,float*t){ /* p on the triangle = a+(b-a)s+(c-a)t */
  V ab=sub(b,a),ac=sub(c,a),ap=sub(p,a);float d1=dot(ab,ap),d2=dot(ac,ap);if(d1<=0&&d2<=0){*s=*t=0;return a;}
  V bp=sub(p,b);float d3=dot(ab,bp),d4=dot(ac,bp);if(d3>=0&&d4<=d3){*s=1;*t=0;return b;}
  float vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0){float v=d1/(d1-d3);*s=v;*t=0;return mad(a,ab,v);}
  V cp=sub(p,c);float d5=dot(ab,cp),d6=dot(ac,cp);if(d6>=0&&d5<=d6){*s=0;*t=1;return c;}
  float vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0){float w=d2/(d2-d6);*s=0;*t=w;return mad(a,ac,w);}
  float va=d3*d6-d5*d4;if(va<=0&&(d4-d3)>=0&&(d5-d6)>=0){float w=(d4-d3)/((d4-d3)+(d5-d6));*s=1-w;*t=w;return mad(b,sub(c,b),w);}
  float q=va+vb+vc;if(!(q>0)){*s=*t=0;return a;}q=1/q;float v=vb*q,w=vc*q;*s=v;*t=w;return add(mad(a,ab,v),sc(ac,w));}
INL float boxD2(const Node*k,V p){float x=fmax_(fmax_(k->a[0]-p.x,p.x-k->b[0]),0),y=fmax_(fmax_(k->a[1]-p.y,p.y-k->b[1]),0),z=fmax_(fmax_(k->a[2]-p.z,p.z-k->b[2]),0);return x*x+y*y+z*z;}
INL void tryTri(const Col*c,u32 id,V p,float t,Hit*h){
  const u32*I=c->I+id*3;V a=at0(c,I[0],t),b=at0(c,I[1],t),d=at0(c,I[2],t);float u,v;V q=closestTri(p,a,b,d,&u,&v),r=sub(p,q);float d2=len2(r),e=h->d2*1e-5f+1e-14f;if(d2>h->d2+e)return;
  V n=cross(sub(b,a),sub(d,a));float nl=len2(n);if(!(nl>1e-24f))return;
  /* two faces share the nearest spot: the one that looks at the point more directly tells which side it is on */
  if(h->t>=0&&d2>h->d2-e){float k0=dot(sub(p,h->q),h->n),k1=dot(r,n);k0=k0*k0/len2(h->n);k1=k1*k1/nl;if(k1<=k0)return;}
  h->q=q;h->n=n;h->d2=d2<h->d2?d2:h->d2;h->a=u;h->b=v;h->t=(i32)id;h->in=u>1e-4f&&v>1e-4f&&u+v<1-1e-4f;}
/* the nearest spot within the distance √r2 at time t of the frame; hint: the triangle it was last time */
static i32 nearest(const Col*c,V p,float r2,float t,i32 hint,Hit*h){
  h->t=-1;h->d2=r2;if(hint>=0)tryTri(c,(u32)hint,p,t,h);const Node*N=c->N;i32 st[96],sp=0,k=0;if(boxD2(N,p)>h->d2)return h->t>=0;
  for(;;){const Node*q=N+k;if(q->n>0){for(i32 i=0;i<q->n;i++)if((i32)c->T[q->l+i]!=hint)tryTri(c,c->T[q->l+i],p,t,h);}
    else{float a=boxD2(N+q->l,p),b=boxD2(N+q->l+1,p),m=h->d2*1.00002f+2e-14f;i32 n=q->l,f=q->l+1;if(b<a){float s=a;a=b;b=s;n=q->l+1;f=q->l;}if(a<=m){if(b<=m&&sp<96)st[sp++]=f;k=n;continue;}}
    do{if(!sp)return h->t>=0;k=st[--sp];}while(boxD2(N+k,p)>h->d2*1.00002f+2e-14f);}}
INL V spot(const Col*c,const Hit*h,float t){const u32*I=c->I+h->t*3;V a=at0(c,I[0],t),b=at0(c,I[1],t),d=at0(c,I[2],t);return add(a,add(sc(sub(b,a),h->a),sc(sub(d,a),h->b)));}
/* does the point p (that came from q0) touch? gives the place where it may be and the way out. th: distance to keep */
static i32 touch(const Col*c,V p,V q0,float th,float t0,float t1,float reach,i32*hint,float*far,V*out,V*nrm,V*slide){
  Hit h;float r=th+reach;if(!nearest(c,p,r*r,t1,*hint,&h)){*far=r;*hint=-1;return 0;}*hint=h.t;float d=fsqrt(h.d2);V r1=sub(p,h.q);float s=dot(r1,h.n);i32 in;V n;
  if(c->closed)in=s<0;else{const u32*I=c->I+h.t*3;V a=at0(c,I[0],t0),n0=cross(sub(at0(c,I[1],t0),a),sub(at0(c,I[2],t0),a));float s0=dot(sub(q0,a),n0);in=h.in&&s0*s<0;if(d<=1e-7f){V u=unit(h.n);n=s0<0?sc(u,-1):u;goto have;}}
  if(!in&&d>=th){*far=d;return 0;}
  if(d>1e-7f)n=sc(r1,(in?-1:1)/d);else n=unit(h.n);
have:*out=mad(h.q,n,th);*nrm=n;*slide=c->still?v3(0,0,0):sub(h.q,spot(c,&h,t0));*far=0;return 1;}

/* ---------------- cloth ---------------- */
typedef struct{i32 p0,np,t0,nt,e0,ne,b0,nb,on,closed,self;float ks,kb,dens,damp,fric,th,air,grav,press,vol0,tether,minD;}Cloth;
#define MAXK 128
static Cloth K[MAXK];static i32 nK,nP,capP;
static V*P,*Q,*U,*T0,*T1,*L;static float*wi,*pin,*tl;static i32*tp; /* place, before, speed, pins from and to, last looked at; 1/mass, pin, leash and its end */
static u8*own;
typedef struct{i32 a,b;float l;}Ed;typedef struct{i32 a,b,c,d;float k[4],l,al;}Be;
static Ed*E;static Be*B;static i32 nE,nB;static u32*TR;static i32 nT;
static float*lb;static i32*ht;static float*le;static i32*he; /* distance to every thing that is certainly free, and the triangle last met */
EXP(cloth_room) i32 cloth_room(i32 np,i32 nt){
  capP=np;P=NEW(V,np);Q=NEW(V,np);U=NEW(V,np);T0=NEW(V,np);T1=NEW(V,np);L=NEW(V,np);wi=NEW(float,np);pin=NEW(float,np);tl=NEW(float,np);tp=NEW(i32,np);own=NEW(u8,np);TR=NEW(u32,nt*3);E=NEW(Ed,nt*3);B=NEW(Be,nt*3);nP=nT=nE=nB=nK=0;return !oom;}
/* rest: the shape without strain; now: where it starts; pn: 1 held, 0 free, between: drawn to its place. q: ks,kb,dens,damp,fric,th,air,grav,press,tether,self */
EXP(cloth_new) i32 cloth_new(i32 np,V*rest,V*now,float*pn,i32 nt,u32*I,i32 closed,float*q){
  if(nK>=MAXK||nP+np>capP)return -1;Cloth*k=K+nK;i32 o=nP;k->p0=o;k->np=np;k->t0=nT;k->nt=nt;k->closed=closed;k->on=1;k->ks=q[0];k->kb=q[1];k->dens=q[2];k->damp=q[3];k->fric=q[4];k->th=q[5];k->air=q[6];k->grav=q[7];k->press=q[8];k->tether=q[9];k->self=q[10]>0;
  float*A=NEW(float,np);if(oom)return -1;double vol=0;
  for(i32 i=0;i<nt;i++){u32 a=I[i*3],b=I[i*3+1],c=I[i*3+2];TR[(nT+i)*3]=a+(u32)o;TR[(nT+i)*3+1]=b+(u32)o;TR[(nT+i)*3+2]=c+(u32)o;V n=cross(sub(rest[b],rest[a]),sub(rest[c],rest[a]));float s=len(n)/6;A[a]+=s;A[b]+=s;A[c]+=s;vol+=(double)dot(rest[a],cross(rest[b],rest[c]))/6;}
  k->vol0=(float)vol;nT+=nt;double tot=0;i32 used=0;for(i32 i=0;i<np;i++)if(A[i]>0){tot+=A[i];used++;}float mean=used?(float)(tot/used):1;
  for(i32 i=0;i<np;i++){i32 j=o+i;P[j]=Q[j]=T0[j]=T1[j]=L[j]=now[i];U[j]=v3(0,0,0);pin[j]=clamp(pn[i],0,1);own[j]=(u8)nK;tp[j]=-1;/* tiny corners would make the solver nervous */float a=fmax_(A[i],mean*.15f);wi[j]=pin[j]>=.999f||!(A[i]>0)?0:1/(k->dens*a);}
  /* edges, and the pairs of faces that fold along them */
  u32 cap=16;while(cap<(u32)nt*6)cap*=2;i32*H=NEW(i32,cap);if(oom)return -1;typedef struct{i32 a,b,c,d,ta,tb;}Pr;Pr*R=NEW(Pr,nt*3);if(oom)return -1;i32 nr=0;
  for(i32 i=0;i<nt;i++)for(i32 j=0;j<3;j++){i32 a=(i32)I[i*3+j],b=(i32)I[i*3+(j+1)%3],c=(i32)I[i*3+(j+2)%3];if(a==b)continue;i32 u=a<b?a:b,v=a<b?b:a;u32 h=mixh((u32)u*73856093u^(u32)v*19349663u)&(cap-1);while(H[h]&&!(R[H[h]-1].a==u&&R[H[h]-1].b==v))h=(h+1)&(cap-1);
    if(!H[h]){R[nr].a=u;R[nr].b=v;R[nr].c=c;R[nr].d=-1;R[nr].ta=i;H[h]=++nr;}else{Pr*r=R+H[h]-1;if(r->d<0&&r->c!=c){r->d=c;r->tb=i;}}}
  /* how far every point is from the nearest held one, along the cloth: the leash, and the order in which edges are worked off */
  float*D=NEW(float,np);i32*from=NEW(i32,np);i32*ad=NEW(i32,np+1);i32*nb=NEW(i32,nr*2);if(oom)return -1;for(i32 i=0;i<nr;i++){ad[R[i].a+1]++;ad[R[i].b+1]++;}for(i32 i=0;i<np;i++)ad[i+1]+=ad[i];{i32*fill=NEW(i32,np);if(oom)return -1;for(i32 i=0;i<np;i++)fill[i]=ad[i];for(i32 i=0;i<nr;i++){nb[fill[R[i].a]++]=R[i].b;nb[fill[R[i].b]++]=R[i].a;}}
  i32*hp=NEW(i32,np*8+64);float*hk=NEW(float,np*8+64);if(oom)return -1;i32 hn=0,hmax=np*8+63;i32 any=0;
#define PUSH(id,key) do{if(hn<hmax){i32 z=hn++;while(z>0&&hk[(z-1)/2]>(key)){hk[z]=hk[(z-1)/2];hp[z]=hp[(z-1)/2];z=(z-1)/2;}hk[z]=(key);hp[z]=(id);}}while(0)
  for(i32 i=0;i<np;i++){D[i]=INF;from[i]=-1;if(pin[o+i]>=.999f){D[i]=0;from[i]=i;PUSH(i,0.f);any=1;}}
  if(!any){/* nothing held: from the top down */float hi=-INF;i32 b=0;for(i32 i=0;i<np;i++)if(now[i].y>hi){hi=now[i].y;b=i;}D[b]=0;PUSH(b,0.f);}
  while(hn){i32 i=hp[0];float d=hk[0];hn--;if(hn){float key=hk[hn];i32 id=hp[hn],z=0;for(;;){i32 c=z*2+1;if(c>=hn)break;if(c+1<hn&&hk[c+1]<hk[c])c++;if(hk[c]>=key)break;hk[z]=hk[c];hp[z]=hp[c];z=c;}hk[z]=key;hp[z]=id;}if(d>D[i])continue;
    for(i32 e=ad[i];e<ad[i+1];e++){i32 j=nb[e];float n=d+len(sub(rest[i],rest[j]));if(n<D[j]*.99999f){D[j]=n;from[j]=from[i];PUSH(j,n);}}}
  if(any)for(i32 i=0;i<np;i++)if(from[i]>=0&&from[i]!=i&&D[i]<INF){tp[o+i]=o+from[i];tl[o+i]=D[i];}
  /* edges from the held places outward: one sweep then carries the pull all the way */
  k->e0=nE;{i32 nbk=2048;float dm=1e-6f;for(i32 i=0;i<np;i++)if(D[i]<INF&&D[i]>dm)dm=D[i];i32*cnt=NEW(i32,nbk+1);i32*key=NEW(i32,nr);if(oom)return -1;for(i32 i=0;i<nr;i++){float d=fmin_(D[R[i].a],D[R[i].b]);i32 q2=d>=INF?nbk-1:(i32)(d/dm*(float)(nbk-1));key[i]=q2;cnt[q2+1]++;}for(i32 i=0;i<nbk;i++)cnt[i+1]+=cnt[i];
    for(i32 i=0;i<nr;i++){i32 z=nE+cnt[key[i]]++;E[z].a=R[i].a+o;E[z].b=R[i].b+o;E[z].l=len(sub(rest[R[i].a],rest[R[i].b]));}}nE+=nr;k->ne=nr;
  float el=0;for(i32 i=0;i<nr;i++)el+=E[k->e0+i].l;el=nr?el/(float)nr:.05f;k->minD=el*.92f;
  k->b0=nB;for(i32 i=0;i<nr;i++){Pr*r=R+i;if(r->d<0)continue;V x0=rest[r->a],x1=rest[r->b],x2=rest[r->c],x3=rest[r->d],e0=sub(x1,x0),e1=sub(x2,x0),e2=sub(x3,x0),e3=sub(x2,x1),e4=sub(x3,x1);
#define COT(u,v) (dot(u,v)/fmax_(len(cross(u,v)),1e-12f))
    float c01=COT(e0,e1),c02=COT(e0,e2),c03=COT(sc(e0,-1),e3),c04=COT(sc(e0,-1),e4),ar=(len(cross(e0,e1))+len(cross(e0,e2)))*.5f;if(!(ar>1e-12f)||fabs_(c01)+fabs_(c02)+fabs_(c03)+fabs_(c04)>60)continue;Be*b=B+nB++;b->a=r->a+o;b->b=r->b+o;b->c=r->c+o;b->d=r->d+o;b->k[0]=c03+c04;b->k[1]=c01+c02;b->k[2]=-c01-c03;b->k[3]=-c02-c04;b->al=ar/3;
    V m=add(add(sc(x0,b->k[0]),sc(x1,b->k[1])),add(sc(x2,b->k[2]),sc(x3,b->k[3])));b->l=len(m);}
  k->nb=nB-k->b0;nP+=np;return nK++;}
EXP(cloth_pos) V*cloth_pos(i32 i){return P+K[i].p0;}
EXP(cloth_speed) V*cloth_speed(i32 i){return U+K[i].p0;}
EXP(cloth_pins) V*cloth_pins(i32 i){return T1+K[i].p0;}
EXP(cloth_on) void cloth_on(i32 i,i32 on){K[i].on=on;}
EXP(cloth_edge) float cloth_edge(i32 i){return K[i].minD;}
EXP(cloth_count) i32 cloth_count(i32 i,i32 w){return w==0?K[i].ne:w==1?K[i].nb:K[i].np;}

/* cloth points sorted into boxes: who is near whom */
static i32*pr;static i32 npr,capr;static i32*hs,*hi2;static i32 hcap;static float cellI;
#define CELL(x,y,z) (mixh((u32)(x)*73856093u^(u32)(y)*19349663u^(u32)(z)*83492791u)&(u32)(hcap-1))
#define FL(v) ((i32)floor_((v)*cellI))
static i32 sortPoints(void){
  float D=0;for(i32 k=0;k<nK;k++)if(K[k].on)D=fmax_(D,K[k].minD);if(!(D>0))return 0;if(!hs){hcap=1024;while(hcap<capP*2)hcap*=2;hs=NEW(i32,hcap+1);hi2=NEW(i32,capP);if(oom)return 0;}
  cellI=1/(D*1.6f);memset(hs,0,sizeof(i32)*(u32)(hcap+1));for(i32 i=0;i<nP;i++)if(K[own[i]].on)hs[CELL(FL(P[i].x),FL(P[i].y),FL(P[i].z))]++;i32 s=0;for(i32 i=0;i<hcap;i++){s+=hs[i];hs[i]=s;}hs[hcap]=s;for(i32 i=0;i<nP;i++)if(K[own[i]].on)hi2[--hs[CELL(FL(P[i].x),FL(P[i].y),FL(P[i].z))]]=i;return 1;}
/* neighbors that are not neighbors along the cloth */
static void pairs(void){
  npr=0;i32 any=0;for(i32 k=0;k<nK;k++)if(K[k].on&&K[k].self)any=1;if(!any&&nK<2)return;if(!pr){capr=capP*24;pr=NEW(i32,capr*2);if(oom)return;}
  for(i32 i=0;i<nP;i++){const Cloth*a=K+own[i];if(!a->on)continue;i32 X=FL(P[i].x),Y=FL(P[i].y),Z=FL(P[i].z);u32 seen[27];i32 ns=0;for(i32 z=Z-1;z<=Z+1;z++)for(i32 y=Y-1;y<=Y+1;y++)for(i32 x=X-1;x<=X+1;x++){u32 h=CELL(x,y,z);i32 dup=0;for(i32 q=0;q<ns;q++)if(seen[q]==h){dup=1;break;}if(dup)continue;seen[ns++]=h;
      for(i32 q=hs[h];q<hs[h+1];q++){i32 j=hi2[q];if(j<=i)continue;const Cloth*b=K+own[j];if(a==b&&!a->self)continue;if(!wi[i]&&!wi[j])continue;float m=(a->minD+b->minD)*.5f*1.6f;if(len2(sub(P[i],P[j]))>m*m)continue;if(npr<capr){pr[npr*2]=i;pr[npr*2+1]=j;npr++;}}}}}
/* sharp points of things would poke through between the points of the cloth: they push the face over them away */
typedef struct{i32 c,e,t;}Cn;static Cn*cn;static i32 ncn;static i32*va,*vt,*stamp;
#define MAXCN 60000
static void corners(void){
  ncn=0;i32 any=0;for(i32 c=0;c<nC;c++)if(C[c].on&&C[c].nk)any=1;if(!any)return;
  if(!cn){cn=NEW(Cn,MAXCN);va=NEW(i32,capP+1);vt=NEW(i32,nT*3);stamp=NEW(i32,nT);if(oom)return;for(i32 t=0;t<nT*3;t++)va[TR[t]+1]++;for(i32 i=0;i<capP;i++)va[i+1]+=va[i];i32*at=NEW(i32,capP);if(oom)return;for(i32 i=0;i<capP;i++)at[i]=va[i];for(i32 t=0;t<nT;t++)for(i32 j=0;j<3;j++)vt[at[TR[t*3+j]]++]=t;}
  memset(stamp,0,sizeof(i32)*(u32)nT);i32 no=0;V lo=v3(INF,INF,INF),hi=v3(-INF,-INF,-INF);for(i32 i=0;i<nP;i++)if(K[own[i]].on){lo=v3(fmin_(lo.x,P[i].x),fmin_(lo.y,P[i].y),fmin_(lo.z,P[i].z));hi=v3(fmax_(hi.x,P[i].x),fmax_(hi.y,P[i].y),fmax_(hi.z,P[i].z));}float m=1.6f/cellI/1.6f;
  for(i32 c=0;c<nC;c++){Col*q=C+c;if(!q->on||!q->nk)continue;for(i32 e=0;e<q->nk;e++){V p=q->p1[q->kv[e]];if(p.x<lo.x-m||p.y<lo.y-m||p.z<lo.z-m||p.x>hi.x+m||p.y>hi.y+m||p.z>hi.z+m)continue;V n=v3(0,0,0);for(i32 z=q->ka[e];z<q->ka[e+1];z++){const u32*I=q->I+q->kt[z]*3;n=add(n,unit(cross(sub(q->p1[I[1]],q->p1[I[0]]),sub(q->p1[I[2]],q->p1[I[0]]))));}q->kn[e]=unit(n);no++;
      i32 X=FL(p.x),Y=FL(p.y),Z=FL(p.z);u32 seen[27];i32 ns=0;for(i32 z=Z-1;z<=Z+1;z++)for(i32 y=Y-1;y<=Y+1;y++)for(i32 x=X-1;x<=X+1;x++){u32 h=CELL(x,y,z);i32 dup=0;for(i32 g=0;g<ns;g++)if(seen[g]==h){dup=1;break;}if(dup)continue;seen[ns++]=h;for(i32 g=hs[h];g<hs[h+1];g++){i32 i=hi2[g];for(i32 w=va[i];w<va[i+1];w++){i32 t=vt[w];if(stamp[t]==no)continue;stamp[t]=no;if(ncn<MAXCN){cn[ncn].c=c;cn[ncn].e=e;cn[ncn].t=t;ncn++;}}}}}}}
static void poke(float t1){
  for(i32 i=0;i<ncn;i++){const Col*q=C+cn[i].c;const u32*I=TR+cn[i].t*3;const Cloth*k=K+own[I[0]];V n=q->kn[cn[i].e],p=at0(q,(u32)q->kv[cn[i].e],t1),O=mad(p,n,k->th*.8f),a=P[I[0]],b=P[I[1]],d=P[I[2]],e1=sub(b,a),e2=sub(d,a),dr=sc(n,-1),h=cross(dr,e2);float det=dot(e1,h);if(fabs_(det)<1e-14f)continue;float f=1/det;V s=sub(O,a);float u=f*dot(s,h);if(u<0||u>1)continue;V g=cross(s,e1);float v=f*dot(dr,g);if(v<0||u+v>1)continue;float dist=f*dot(e2,g);if(dist<=0||dist>k->th*.8f+k->minD*.75f)continue;
    float ba=1-u-v,w=wi[I[0]]*ba*ba+wi[I[1]]*u*u+wi[I[2]]*v*v;if(w<1e-12f)continue;float z=dist/w;float bb[3]={ba,u,v};for(i32 j=0;j<3;j++){float m=fmin_(z*wi[I[j]]*bb[j],k->minD);P[I[j]]=mad(P[I[j]],n,m);for(i32 c=0;c<nac;c++)lb[I[j]*(u32)nC+(u32)ac[c]]-=m;/* it was pushed, not thrown */Q[I[j]]=mad(Q[I[j]],n,m*.8f);}}}
static V*RS; /* places at rest, to know who was close from the beginning */
EXP(cloth_rest) void cloth_rest(i32 k,V*r){if(!RS)RS=NEW(V,capP);if(oom)return;for(i32 i=0;i<K[k].np;i++)RS[K[k].p0+i]=r[i];}

/* One sweep forth and one back in every small step: together they are even-handed, which keeps long hanging sheets from getting restless. */
static void pull(const Cloth*k,i32 back,float ih2){
  float al=ih2/fmax_(k->ks,1e-3f);const Ed*e=E+k->e0;i32 n=k->ne;for(i32 q=0;q<n;q++){const Ed*r=e+(back?n-1-q:q);float wa=wi[r->a],wb=wi[r->b],w=wa+wb;if(w==0)continue;V d=sub(P[r->a],P[r->b]);float l=len(d);if(l<1e-9f)continue;float s=(l-r->l)/(l*(w+al));P[r->a]=mad(P[r->a],d,-s*wa);P[r->b]=mad(P[r->b],d,s*wb);}}
static void bend(const Cloth*k,i32 back,float ih2){
  if(!(k->kb>0))return;float ab=ih2/k->kb;i32 n=k->nb;for(i32 q=0;q<n;q++){const Be*b=B+k->b0+(back?n-1-q:q);V m=add(add(sc(P[b->a],b->k[0]),sc(P[b->b],b->k[1])),add(sc(P[b->c],b->k[2]),sc(P[b->d],b->k[3])));float l=len(m);if(l<1e-9f)continue;
    float w=wi[b->a]*b->k[0]*b->k[0]+wi[b->b]*b->k[1]*b->k[1]+wi[b->c]*b->k[2]*b->k[2]+wi[b->d]*b->k[3]*b->k[3];if(w==0)continue;float s=-(l-b->l)/(l*(w+ab*b->al));P[b->a]=mad(P[b->a],m,s*wi[b->a]*b->k[0]);P[b->b]=mad(P[b->b],m,s*wi[b->b]*b->k[1]);P[b->c]=mad(P[b->c],m,s*wi[b->c]*b->k[2]);P[b->d]=mad(P[b->d],m,s*wi[b->d]*b->k[3]);}}
static void leash(const Cloth*k){
  if(k->tether>0)for(i32 i=k->p0;i<k->p0+k->np;i++)if(tp[i]>=0&&wi[i]>0){V d=sub(P[i],P[tp[i]]);float l2=len2(d),m=tl[i]*k->tether;if(l2>m*m)P[i]=mad(P[tp[i]],d,m/fsqrt(l2));}}
/* a closed skin keeps the air in: volume times press */
static V*GR;
static void inflate(Cloth*k,float ih2){
  if(!GR)GR=NEW(V,capP);if(oom)return;V o=P[k->p0];for(i32 i=k->p0;i<k->p0+k->np;i++)GR[i]=v3(0,0,0);double vol=0;for(i32 t=k->t0;t<k->t0+k->nt;t++){u32 a=TR[t*3],b=TR[t*3+1],c=TR[t*3+2];V x=sub(P[a],o),y=sub(P[b],o),z=sub(P[c],o),yz=cross(y,z);vol+=(double)dot(x,yz)/6;GR[a]=add(GR[a],yz);GR[b]=add(GR[b],cross(z,x));GR[c]=add(GR[c],cross(x,y));}
  float w=0;for(i32 i=k->p0;i<k->p0+k->np;i++)w+=wi[i]*len2(GR[i])/36;float C0=(float)vol-k->vol0*k->press;if(w<1e-20f)return;float s=-C0/(w+ih2*1e-7f*fabs_(k->vol0))/6;for(i32 i=k->p0;i<k->p0+k->np;i++)if(wi[i]>0){V d=sc(GR[i],s*wi[i]);float l=len(d),m=k->minD*.5f;if(l>m)d=sc(d,m/l);P[i]=add(P[i],d);}
}
INL void grip(i32 i,V n,V slide,float push,float mu){ /* friction: what slides along the surface is held back as strongly as it is pressed on */
  V d=sub(sub(P[i],Q[i]),slide);d=mad(d,n,-dot(d,n));float l=len(d),m=mu*push;if(l<=m||l<1e-12f)P[i]=sub(P[i],d);else P[i]=mad(P[i],d,-m/l);}
/* only things near the cloth are looked at; one that comes near is looked at afresh */
static void nearby(void){
  V lo=v3(INF,INF,INF),hi=v3(-INF,-INF,-INF);float v2=0,th=0;for(i32 i=0;i<nP;i++){const Cloth*k=K+own[i];if(!k->on)continue;lo=v3(fmin_(lo.x,P[i].x),fmin_(lo.y,P[i].y),fmin_(lo.z,P[i].z));hi=v3(fmax_(hi.x,P[i].x),fmax_(hi.y,P[i].y),fmax_(hi.z,P[i].z));v2=fmax_(v2,len2(U[i]));if(wi[i]==0)v2=fmax_(v2,len2(sub(T1[i],T0[i]))/(W.dt*W.dt));th=fmax_(th,k->th);}
  float m=(fsqrt(v2)+len(W.wind)+len(W.g)*W.dt)*W.dt*1.5f+th+.05f;nac=0;for(i32 c=0;c<nC;c++){const Col*q=C+c;i32 n=q->on&&!(q->lo.x>hi.x+m||q->lo.y>hi.y+m||q->lo.z>hi.z+m||q->hi.x<lo.x-m||q->hi.y<lo.y-m||q->hi.z<lo.z-m);if(n){if(!was[c])for(i32 i=0;i<nP;i++)lb[i*nC+c]=0;ac[nac++]=c;}was[c]=(u8)n;}}
static void bump(float t0,float t1,i32 round){
  for(i32 i=0;i<nP;i++){const Cloth*k=K+own[i];if(!k->on||wi[i]==0)continue;float mv=len(sub(P[i],L[i]));L[i]=P[i];
    if(W.hasGround&&P[i].y<W.ground+k->th){float d=W.ground+k->th-P[i].y;P[i].y+=d;grip(i,v3(0,1,0),v3(0,0,0),d,k->fric);}
    float mvr=mv;for(i32 z=0;z<nac;z++){i32 c=ac[z];const Col*q=C+c;float*f=lb+i*nC+c;*f-=mvr+q->move*(t1-t0);if(*f>=k->th)continue;if(P[i].x<q->lo.x-k->th-.01f||P[i].y<q->lo.y-k->th-.01f||P[i].z<q->lo.z-k->th-.01f||P[i].x>q->hi.x+k->th+.01f||P[i].y>q->hi.y+k->th+.01f||P[i].z>q->hi.z+k->th+.01f){*f=k->th;continue;}
      V out,n,sl;float far;i32*hh=ht+i*nC+c;float reach=*f<0?fmax_(k->minD*8,(-*f)*2):k->minD*4;if(touch(q,P[i],Q[i],k->th,t0,t1,reach,hh,&far,&out,&n,&sl)){float push=len(sub(out,P[i]));P[i]=out;grip(i,n,sl,push,k->fric*q->fric*2);*f=0;/* the other things must know that it moved */for(i32 e=0;e<nac;e++)if(ac[e]!=c)lb[i*nC+ac[e]]-=push*(1+k->fric);}else *f=far;}
    L[i]=P[i];}
  if(!le||(round&1))return;/* coarse cloth over sharp corners: the middle of every edge is held outside too */
  for(i32 kk=0;kk<nK;kk++){const Cloth*k=K+kk;if(!k->on)continue;for(i32 e=k->e0;e<k->e0+k->ne;e++){i32 a=E[e].a,b=E[e].b;float w=wi[a]+wi[b];if(w==0)continue;for(i32 z=0;z<nac;z++){i32 c=ac[z];const Col*q=C+c;if(!q->sharp)continue;float far0=fmin_(lb[a*nC+c],lb[b*nC+c]);if(far0>E[e].l*.5f+k->th)continue;/* both ends rest on the same flat side: so does the middle */i32 ta=ht[a*nC+c],tb=ht[b*nC+c];if(ta>=0&&tb>=0&&(ta==tb||dot(q->fn[ta],q->fn[tb])>.985f))continue;V m=sc(add(P[a],P[b]),.5f),m0=sc(add(Q[a],Q[b]),.5f),out,n,sl;float far;i32*hh=he+e*nC+c;
        if(touch(q,m,m0,k->th*.9f,t0,t1,E[e].l*.6f,hh,&far,&out,&n,&sl)){V d=sub(out,m);float s=2/w;P[a]=mad(P[a],d,s*wi[a]);P[b]=mad(P[b],d,s*wi[b]);float l=len(d);for(i32 g=0;g<nac;g++){lb[a*nC+ac[g]]-=l*s*wi[a];lb[b*nC+ac[g]]-=l*s*wi[b];}L[a]=P[a];L[b]=P[b];}}}}}
static void apart(void){
  for(i32 q=0;q<npr;q++){i32 i=pr[q*2],j=pr[q*2+1];const Cloth*a=K+own[i],*b=K+own[j];float m=(a->minD+b->minD)*.5f;V d=sub(P[i],P[j]);float l2=len2(d);if(l2>=m*m||l2<1e-16f)continue;if(a==b&&RS){float r2=len2(sub(RS[i],RS[j]));if(r2<m*m){if(l2>=r2)continue;m=fsqrt(r2);}}
    float w=wi[i]+wi[j];if(w==0)continue;float l=fsqrt(l2),s=(m-l)/(l*w);P[i]=mad(P[i],d,s*wi[i]);P[j]=mad(P[j],d,-s*wi[j]);
    /* layers that touch slide on each other a little less */V vi=sub(P[i],Q[i]),vj=sub(P[j],Q[j]),av=sc(add(vi,vj),.5f);float f=.18f;if(wi[i]>0)P[i]=mad(P[i],sub(av,vi),f);if(wi[j]>0)P[j]=mad(P[j],sub(av,vj),f);}}

static void clothStep(i32 s){
  float h=W.h,ih2=1/(h*h),t0=(float)s/(float)W.sub,t1=(float)(s+1)/(float)W.sub,now=W.t+W.dt*t0;
  for(i32 kk=0;kk<nK;kk++){Cloth*k=K+kk;if(!k->on)continue;float ex=exp_(-(k->damp+W.calm)*h),vm=(k->self?.22f*k->minD/h:60),slow=2.4f*h;V g=sc(W.g,k->grav);
    /* air pushes against every face and slows it */
    if(k->air>0){float c=.6f*k->air*h;V w0=v3(0,0,0);i32 gusty=len2(W.wind)>1e-9f;for(i32 t=k->t0;t<k->t0+k->nt;t++){u32 a=TR[t*3],b=TR[t*3+1],d=TR[t*3+2];if(wi[a]+wi[b]+wi[d]==0)continue;V n=cross(sub(P[b],P[a]),sub(P[d],P[a]));float A=len(n);if(A<1e-12f)continue;V u=sc(n,1/A);if(gusty&&(((t-k->t0)&3)==0||t==k->t0))w0=windAt(P[a],now);V v=sub(w0,sc(add(add(U[a],U[b]),U[d]),1.f/3));float vn=dot(v,u),f=c*fabs_(vn)*vn*A/3;/* never more than what brings it to a halt */
        float wm=fmax_(wi[a],fmax_(wi[b],wi[d])),lim=fabs_(vn)*.5f/fmax_(wm,1e-9f);f=clamp(f,-lim,lim);U[a]=mad(U[a],u,f*wi[a]);U[b]=mad(U[b],u,f*wi[b]);U[d]=mad(U[d],u,f*wi[d]);}}
    for(i32 i=k->p0;i<k->p0+k->np;i++){Q[i]=P[i];if(wi[i]==0){P[i]=mix(T0[i],T1[i],t1);continue;}V u0=U[i];float lu=len(u0);if(lu<.008f)u0=sc(u0,lu/.008f);/* and creeping stops */V v=sc(mad(u0,g,h),ex);float l=len(v);if(l>vm)v=sc(v,vm/l);else if(l<.25f)v=sc(v,1-slow*(1-l*4));/* threads rub on each other: small swings die out */P[i]=mad(P[i],v,h);}
    pull(k,0,ih2);bend(k,0,ih2);bend(k,1,ih2);pull(k,1,ih2);leash(k);if(k->closed&&k->press>0)inflate(k,ih2);
    for(i32 i=k->p0;i<k->p0+k->np;i++)if(wi[i]>0&&pin[i]>0){float f=.25f;for(i32 q=0;q<(i32)(pin[i]*7);q++)f*=2;f*=1+(pin[i]*7-floor_(pin[i]*7));float w=2*PI*f*h;w*=w;P[i]=mix(P[i],mix(T0[i],T1[i],t1),w/(1+w));}}
  if(npr)apart();bump(t0,t1,s);if(ncn)poke(t1);
  for(i32 i=0;i<nP;i++){if(!K[own[i]].on)continue;if(!fine(P[i])){P[i]=Q[i];U[i]=v3(0,0,0);if(!fine(P[i]))P[i]=Q[i]=T1[i];continue;}U[i]=sc(sub(P[i],Q[i]),1/h);}
}

/* ---------------- hair: a few hundred leading strands ---------------- */
typedef struct{i32 n,k,on;V*p,*q,*u,*a,*b,*d,*s;float*l;float stiff,damp,grav,air,fric,th;i32*hint;float*far;i32 self;}Hair;
#define MAXH 64
static Hair Hr[MAXH];static i32 nH;
/* q: stiffness 0…1, damping, gravity, air, distance; self: the thing it grows on (or -1) */
EXP(hair_new) i32 hair_new(i32 n,i32 k,V*start,i32 self,float*q){
  if(nH>=MAXH||k<2)return -1;Hair*h=Hr+nH;i32 m=n*k;h->n=n;h->k=k;h->on=1;h->p=NEW(V,m);h->q=NEW(V,m);h->u=NEW(V,m);h->a=NEW(V,m);h->b=start;h->d=NEW(V,m);h->s=NEW(V,m);h->l=NEW(float,m);h->hint=NEW(i32,m*(nC?nC:1));h->far=NEW(float,m*(nC?nC:1));if(oom)return -1;h->stiff=q[0];h->damp=q[1];h->grav=q[2];h->air=q[3];h->th=q[4];h->fric=.3f;h->self=self;
  for(i32 i=0;i<m;i++){h->p[i]=h->q[i]=h->a[i]=start[i];if(i%k)h->l[i]=len(sub(start[i],start[i-1]));}for(i32 i=0;i<m*nC;i++)h->hint[i]=-1;return nH++;}
EXP(hair_goal) V*hair_goal(i32 i){Hair*h=Hr+i;memcpy(h->a,h->b,sizeof(V)*(u32)(h->n*h->k));return h->b;}
EXP(hair_pos) V*hair_pos(i32 i){return Hr[i].p;}
EXP(hair_on) void hair_on(i32 i,i32 on){Hr[i].on=on;}
static void hairStep(i32 s){
  float h=W.h,t0=(float)s/(float)W.sub,t1=(float)(s+1)/(float)W.sub,now=W.t+W.dt*t0;
  for(i32 z=0;z<nH;z++){Hair*r=Hr+z;if(!r->on)continue;i32 k=r->k;float ex=exp_(-(r->damp+W.calm)*h),kb=2*PI*(.4f+9*r->stiff)*h;kb*=kb;kb=kb/(1+kb);V g=sc(W.g,r->grav);i32 gusty=len2(W.wind)>1e-9f;
    for(i32 i=0;i<r->n;i++){V*p=r->p+i*k,*q=r->q+i*k,*u=r->u+i*k,*a=r->a+i*k,*b=r->b+i*k,*d=r->d+i*k;float*l=r->l+i*k;
      for(i32 j=0;j<2;j++){q[j]=p[j];p[j]=mix(a[j],b[j],t1);}V wd=gusty?windAt(p[k-1],now):v3(0,0,0);
      for(i32 j=2;j<k;j++){q[j]=p[j];V v=sc(mad(u[j],g,h),ex);if(r->air>0)v=mad(v,sub(wd,v),1-exp_(-r->air*h));float vl=len(v);if(vl>40)v=sc(v,40/vl);p[j]=mad(p[j],v,h);
        /* back toward the combed shape: firm at the root, loose at the tip */
        float x=(float)(j-1)/(float)(k-1),f=.35f+14*r->stiff*r->stiff*(1-x)*(1-x)+2.6f*r->stiff,w=2*PI*f*h;w*=w;p[j]=mix(p[j],mix(a[j],b[j],t1),w/(1+w));}
      /* a strand keeps its bend a little */
      for(i32 j=2;j<k;j++){V want=sub(mix(a[j],b[j],t1),mix(a[j-1],b[j-1],t1)),is=sub(p[j],p[j-1]);p[j]=mad(p[j],sub(want,is),kb);}
      for(i32 j=2;j<k;j++){V e=sub(p[j],p[j-1]);float m=len(e);V n=m>1e-9f?mad(p[j-1],e,l[j]/m):v3(p[j-1].x,p[j-1].y-l[j],p[j-1].z);d[j]=sub(n,p[j]);p[j]=n;}
      for(i32 j=2;j<k;j++){i32 id=i*k+j;if(W.hasGround&&p[j].y<W.ground+r->th)p[j].y=W.ground+r->th;for(i32 c=0;c<nC;c++){const Col*o=C+c;if(!o->on)continue;float*f=r->far+id*nC+c;*f-=len(sub(p[j],q[j]))+o->move*(t1-t0);if(*f>=r->th)continue;if(p[j].x<o->lo.x-r->th||p[j].y<o->lo.y-r->th||p[j].z<o->lo.z-r->th||p[j].x>o->hi.x+r->th||p[j].y>o->hi.y+r->th||p[j].z>o->hi.z+r->th){*f=r->th;continue;}
          V out,n,sl;float far;if(touch(o,p[j],q[j],r->th,t0,t1,l[j]*2,r->hint+id*nC+c,&far,&out,&n,&sl)){p[j]=out;V e=sub(sub(p[j],q[j]),sl);e=mad(e,n,-dot(e,n));p[j]=mad(p[j],e,-r->fric);*f=0;}else *f=far;}}
      for(i32 j=0;j<k;j++){if(!fine(p[j])){p[j]=q[j]=mix(a[j],b[j],t1);u[j]=v3(0,0,0);continue;}u[j]=sc(sub(p[j],q[j]),1/h);if(j>=2&&j+1<k)u[j]=mad(u[j],d[j+1],-.7f/h);}}}}

/* ---------------- particles ---------------- */
enum{RATE,BURST,START,STOP,LIFE,LIFEV,SPEED,SPEEDV,SPREAD,SHAPE,SX,SY,SZ,GRAV,DRAG,TURB,TSCALE,BOUNCE,FRIC,HITS,RAD,INHERIT,DIE,SWIRL,PULL,RISE,NPAR};
typedef struct{i32 cap,n,on;V*p,*u;float*age,*life;u32*id;u32 next,seed;float acc,m0[12],m1[12],q[NPAR];i32 mesh,burst;float*cdf;i32*hint;}Parts;
#define MAXP 64
static Parts Pt[MAXP];static i32 nPt;
/* mesh: the thing they start from (its triangles), or -1 */
EXP(parts_new) i32 parts_new(i32 cap,u32 seed,i32 mesh,float*q){
  if(nPt>=MAXP)return -1;Parts*s=Pt+nPt;s->cap=cap;s->n=0;s->on=1;s->next=0;s->acc=0;s->burst=0;s->seed=seed;s->mesh=mesh;s->p=NEW(V,cap);s->u=NEW(V,cap);s->age=NEW(float,cap);s->life=NEW(float,cap);s->id=NEW(u32,cap);s->hint=NEW(i32,cap);for(i32 i=0;i<NPAR;i++)s->q[i]=q[i];
  if(mesh>=0){const Col*c=C+mesh;s->cdf=NEW(float,c->nt);if(oom)return -1;double a=0;for(i32 t=0;t<c->nt;t++){const u32*I=c->I+t*3;a+=(double)len(cross(sub(c->p1[I[1]],c->p1[I[0]]),sub(c->p1[I[2]],c->p1[I[0]])));s->cdf[t]=(float)a;}if(a>0)for(i32 t=0;t<c->nt;t++)s->cdf[t]=(float)((double)s->cdf[t]/a);}
  return oom?-1:nPt++;}
EXP(parts_mat) float*parts_mat(i32 i){Parts*s=Pt+i;for(i32 k=0;k<12;k++)s->m0[k]=s->m1[k];return s->m1;}
EXP(parts_n) i32 parts_n(i32 i){return Pt[i].n;}
EXP(parts_p) V*parts_p(i32 i){return Pt[i].p;}
EXP(parts_u) V*parts_u(i32 i){return Pt[i].u;}
EXP(parts_age) float*parts_age(i32 i){return Pt[i].age;}
EXP(parts_life) float*parts_life(i32 i){return Pt[i].life;}
EXP(parts_id) u32*parts_id(i32 i){return Pt[i].id;}
EXP(parts_on) void parts_on(i32 i,i32 on){Pt[i].on=on;}
INL V mulP(const float*m,V p){return v3(m[0]*p.x+m[3]*p.y+m[6]*p.z+m[9],m[1]*p.x+m[4]*p.y+m[7]*p.z+m[10],m[2]*p.x+m[5]*p.y+m[8]*p.z+m[11]);}
INL V mulD(const float*m,V p){return v3(m[0]*p.x+m[3]*p.y+m[6]*p.z,m[1]*p.x+m[4]*p.y+m[7]*p.z,m[2]*p.x+m[5]*p.y+m[8]*p.z);}
/* what pushes it about: worked out once per frame and particle */
INL void airOf(const Parts*s,V p,float now,V*wd,V*tb){const float*q=s->q;*wd=len2(W.wind)>1e-9f?windAt(p,now):v3(0,0,0);if(q[TURB]>0){float k=1/fmax_(q[TSCALE],1e-3f);*tb=sc(curl(v3(p.x*k+now*.31f,p.y*k-now*.23f,p.z*k+now*.17f),s->seed),q[TURB]);}else *tb=v3(0,0,0);}
static void fly(Parts*s,i32 i,float dt,float f0,float f1,V wd,V tb){
  const float*q=s->q;V v=s->u[i],v0=v,p=s->p[i],p0=p,acc=add(sc(W.g,q[GRAV]),tb);float a=s->age[i]/s->life[i];acc.y+=q[RISE]*(1-a*.6f);
  if(q[SWIRL]!=0||q[PULL]!=0){V c=v3(s->m1[9],s->m1[10],s->m1[11]),ax=unit(mulD(s->m1,v3(0,1,0))),r=sub(p,c);r=mad(r,ax,-dot(r,ax));float l=len(r);if(l>1e-4f){acc=add(acc,sc(cross(ax,sc(r,1/l)),q[SWIRL]));acc=mad(acc,r,-q[PULL]/fmax_(l,.2f));}}
  if(q[DRAG]>0){/* exact for a steady push and drag */float k=q[DRAG],e=exp_(-k*dt);V vi=mad(wd,acc,1/k),d=sub(v,vi);v=mad(vi,d,e);p=mad(mad(p,vi,dt),d,(1-e)/k);}
  else{v=mad(mad(v,acc,dt),wd,dt*.12f);p=mad(p,add(v0,v),dt*.5f);}float rad=q[RAD];
  if(q[HITS]>0){V n;V sl=v3(0,0,0);i32 hit=0;if(W.hasGround&&p.y<W.ground+rad){p.y=W.ground+rad;n=v3(0,1,0);hit=1;}
    for(i32 c=0;c<nC;c++){const Col*o=C+c;if(!o->on||c==s->mesh)continue;float mv=len(sub(p,p0))+rad;if(p.x<o->lo.x-mv||p.y<o->lo.y-mv||p.z<o->lo.z-mv||p.x>o->hi.x+mv||p.y>o->hi.y+mv||p.z>o->hi.z+mv)continue;V out;float far;i32 hn=-1;if(touch(o,p,p0,rad,f0,f1,mv,&hn,&far,&out,&n,&sl)){p=out;hit=1;}}
    if(hit){if(q[DIE]>0){s->age[i]=s->life[i]+1;return;}V sv=sc(sl,1/fmax_(dt,1e-6f)),r=sub(v,sv);float vn=dot(r,n);if(vn<0){V tn=mad(r,n,-vn);r=add(sc(tn,fmax_(0,1-q[FRIC])),sc(n,-vn*q[BOUNCE]));if(-vn*q[BOUNCE]<.12f)r=mad(r,n,-dot(r,n));v=add(r,sv);}}}
  if(!fine(p)||!fine(v)){s->age[i]=s->life[i]+1;return;}s->p[i]=p;s->u[i]=v;}
static void partsStep(Parts*s){
  const float*q=s->q;float dt=W.dt,t=W.t;i32 ns=q[HITS]>0||q[TURB]>0?3:2;
  V wd,tb;for(i32 i=0;i<s->n;i++){airOf(s,s->p[i],t,&wd,&tb);for(i32 k=0;k<ns;k++){float f0=(float)k/(float)ns,f1=(float)(k+1)/(float)ns;if(s->age[i]<=s->life[i])fly(s,i,dt/(float)ns,f0,f1,wd,tb);}s->age[i]+=dt;}
  i32 m=0;for(i32 i=0;i<s->n;i++)if(s->age[i]<s->life[i]){if(m!=i){s->p[m]=s->p[i];s->u[m]=s->u[i];s->age[m]=s->age[i];s->life[m]=s->life[i];s->id[m]=s->id[i];}m++;}s->n=m;
  /* new ones start at any moment of the frame */
  float want=0;i32 many=0;if(t+dt>q[START]&&t<q[STOP]){want=q[RATE]*dt;if(!s->burst&&q[BURST]>0){s->burst=1;many=(i32)q[BURST];}}s->acc+=want;i32 k=(i32)s->acc;s->acc-=(float)k;i32 tot=many+k;
  for(i32 j=0;j<tot;j++){u32 id=s->next++;if(s->n>=s->cap)continue;
#define R(c) rnd(s->seed,id,c)
    float f=j<many?R(20)*.35f:((float)(j-many)+R(20))/(float)k,lt=(1-f)*dt;V l=v3(0,0,0);i32 sh=(i32)q[SHAPE];float z=1-R(1)*(1-q[SPREAD]),a=R(2)*2*PI,sn,cs;sincos_(a,&sn,&cs);float rr=fsqrt(fmax_(0,1-z*z));V cone=v3(rr*cs,z,rr*sn),wp,go;
    if(s->mesh>=0&&s->cdf){const Col*c=C+s->mesh;float x=R(3);i32 lo=0,hi=c->nt-1;while(lo<hi){i32 mi=(lo+hi)/2;if(s->cdf[mi]<x)lo=mi+1;else hi=mi;}const u32*I=c->I+lo*3;V A=at0(c,I[0],f),B1=at0(c,I[1],f),D=at0(c,I[2],f);float u=fsqrt(R(4)),v=R(5);wp=add(sc(A,1-u),add(sc(B1,u*(1-v)),sc(D,u*v)));V n=unit(cross(sub(B1,A),sub(D,A)));/* the cone stands on the face */V tx=unit(fabs_(n.y)<.9f?cross(n,v3(0,1,0)):cross(n,v3(1,0,0))),ty=cross(n,tx);go=add(sc(n,cone.y),add(sc(tx,cone.x),sc(ty,cone.z)));wp=mad(wp,n,q[RAD]+1e-3f);}
    else{if(sh==1){float zz=R(3)*2-1,b=R(4)*2*PI,r=fsqrt(fmax_(0,1-zz*zz)),w=R(5);sincos_(b,&sn,&cs);w=1-w*w*w*.9f;l=v3(r*cs*w*q[SX],zz*w*q[SY],r*sn*w*q[SZ]);if(q[SPREAD]<-.99f)cone=unit(v3(r*cs,zz,r*sn));}
      else if(sh==2){float b=R(4)*2*PI,r=fsqrt(R(5));sincos_(b,&sn,&cs);l=v3(r*cs*q[SX],0,r*sn*q[SZ]);}else if(sh==3)l=v3((R(3)*2-1)*q[SX],(R(4)*2-1)*q[SY],(R(5)*2-1)*q[SZ]);
      float M[12];for(i32 k2=0;k2<12;k2++)M[k2]=s->m0[k2]+(s->m1[k2]-s->m0[k2])*f;wp=mulP(M,l);go=unit(mulD(M,cone));}
    float sp=q[SPEED]*(1+(R(6)*2-1)*q[SPEEDV]);V v=sc(go,sp);if(q[INHERIT]>0){V e=sc(v3(s->m1[9]-s->m0[9],s->m1[10]-s->m0[10],s->m1[11]-s->m0[11]),q[INHERIT]/dt);v=add(v,e);}
    i32 i=s->n++;s->p[i]=wp;s->u[i]=v;s->id[i]=id;s->age[i]=0;s->life[i]=fmax_(.02f,q[LIFE]*(1+(R(7)*2-1)*q[LIFEV]));airOf(s,wp,t+dt*f,&wd,&tb);fly(s,i,lt,f,1,wd,tb);s->age[i]+=lt;}}

/* a hand that holds one point of a cloth */
static i32 hand=-1;static float handW;static V handP;
EXP(hold) void hold_(i32 k,i32 i,float x,float y,float z){if(hand>=0){wi[hand]=handW;hand=-1;}if(k>=0&&i>=0&&i<K[k].np){hand=K[k].p0+i;handW=wi[hand];wi[hand]=0;T0[hand]=P[hand];handP=v3(x,y,z);}}
EXP(hold_to) void hold_to(float x,float y,float z){if(hand>=0)handP=v3(x,y,z);}

/* ---------------- one frame ---------------- */
EXP(ready) i32 ready_(void){
  if(nP&&nC){lb=NEW(float,nP*nC);ht=NEW(i32,nP*nC);if(oom)return 0;for(i32 i=0;i<nP*nC;i++)ht[i]=-1;i32 sh=0;for(i32 c=0;c<nC;c++)sh|=C[c].sharp;if(sh){he=NEW(i32,nE*nC);if(oom)return 0;for(i32 i=0;i<nE*nC;i++)he[i]=-1;le=(float*)he;}}
  return !oom;}
static V*S0;
EXP(step) i32 step(void){
  if(hand>=0){/* a hand is not faster than cloth can follow */V d=sub(handP,T0[hand]);float l=len(d),m=6*W.dt;T1[hand]=l>m?mad(T0[hand],d,m/l):handP;}
  if(nP&&!S0){S0=NEW(V,capP);if(oom)return 0;}for(i32 i=0;i<nP;i++)S0[i]=P[i];for(i32 z=0;z<nH;z++)memcpy(Hr[z].s,Hr[z].p,sizeof(V)*(u32)(Hr[z].n*Hr[z].k));
  if(nK){i32 sharp=0,lay=nK>1;for(i32 c=0;c<nC;c++)if(C[c].on&&C[c].nk)sharp=1;for(i32 k=0;k<nK;k++)if(K[k].on&&K[k].self)lay=1;npr=ncn=0;if((sharp||lay)&&sortPoints()){if(lay)pairs();if(sharp)corners();}if(oom)return 0;if(lb)nearby();}for(i32 s=0;s<W.sub;s++){if(nK)clothStep(s);if(nH)hairStep(s);}for(i32 i=0;i<nPt;i++)if(Pt[i].on)partsStep(Pt+i);
  for(i32 i=0;i<nP;i++)T0[i]=T1[i];return !oom;}
/* the greatest speed over the last frame: nothing more to do when it is next to nothing */
EXP(restless) float restless(void){float m=0;for(i32 i=0;i<nP;i++)if(K[own[i]].on)m=fmax_(m,len2(sub(P[i],S0[i])));for(i32 z=0;z<nH;z++)if(Hr[z].on)for(i32 i=0;i<Hr[z].n*Hr[z].k;i++)m=fmax_(m,len2(sub(Hr[z].p[i],Hr[z].s[i])));return fsqrt(m)/W.dt;}
/* the same for the average of all points */
EXP(murmur) float murmur(void){double s=0;i32 n=0;for(i32 i=0;i<nP;i++)if(K[own[i]].on&&wi[i]>0){s+=(double)len2(sub(P[i],S0[i]));n++;}for(i32 z=0;z<nH;z++)if(Hr[z].on)for(i32 i=0;i<Hr[z].n*Hr[z].k;i++){s+=(double)len2(sub(Hr[z].p[i],Hr[z].s[i]));n++;}return n?fsqrt((float)(s/n))/W.dt:0;}
EXP(full) i32 full(void){return oom;}
EXP(used) u32 used(void){return top;}
/* where a point lies on a thing: triangle, place in it, distance */
static float PL[4];
EXP(place) float*place(i32 c,float x,float y,float z){Hit h;if(!nearest(C+c,v3(x,y,z),1e12f,1,-1,&h)){PL[0]=-1;return PL;}PL[0]=(float)h.t;PL[1]=h.a;PL[2]=h.b;PL[3]=fsqrt(h.d2);return PL;}
/* the nearest place outside a thing, th away from it: x y z, and whether it had to move */
EXP(outside) float*outside(i32 c,float x,float y,float z,float th,float reach){V p=v3(x,y,z),o,n,sl;float far;i32 h=-1;i32 t=touch(C+c,p,p,th,1,1,reach,&h,&far,&o,&n,&sl);if(!t)o=p;PL[0]=o.x;PL[1]=o.y;PL[2]=o.z;PL[3]=(float)t;return PL;}
/* everything forgotten, the memory free again */
EXP(reset) void reset(void){top=0;oom=0;nC=nK=nP=capP=nE=nB=nT=nH=nPt=npr=0;pr=0;hs=hi2=0;RS=GR=S0=0;lb=0;ht=0;le=0;he=0;cn=0;ncn=0;va=vt=stamp=0;hand=-1;nac=0;memset(was,0,sizeof was);W.t=0;W.calm=0;}
/* for tests and tools: distance (negative inside) from a point to a thing */
EXP(probe) float probe(i32 c,float x,float y,float z){Hit h;V p=v3(x,y,z);if(!nearest(C+c,p,1e12f,1,-1,&h))return INF;float d=fsqrt(h.d2);return C[c].closed&&dot(sub(p,h.q),h.n)<0?-d:d;}
EXP(volume) float volume(i32 k){double v=0;for(i32 t=K[k].t0;t<K[k].t0+K[k].nt;t++)v+=(double)dot(P[TR[t*3]],cross(P[TR[t*3+1]],P[TR[t*3+2]]))/6;return (float)v;}
#include "strands.c"
