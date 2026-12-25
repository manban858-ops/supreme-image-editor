/* Supreme path tracer — the high-quality render of the 3D Studio.
   Plain C for WebAssembly with SIMD, no library. One instance runs in every worker with its own copy of the scene.
   build: see build.sh */
#include <wasm_simd128.h>
#include <stdint.h>
typedef uint32_t u32;typedef int32_t i32;typedef uint8_t u8;typedef uint16_t u16;
#define EXP(n) __attribute__((export_name(#n)))
#define INL static inline __attribute__((always_inline))
#define PI 3.14159265358979f
#define INF 1e30f
extern u8 __heap_base;

/* ---------------- memory ---------------- */
static u32 top;
EXP(reset) void reset(void){top=((u32)&__heap_base+15)&~15u;}
EXP(alloc) u32 alloc(u32 n){
  if(!top)reset();u32 p=top,e=top+((n+15)&~15u);if(e<top)return 0;u32 need=(u32)(((uint64_t)e+65535)>>16),have=__builtin_wasm_memory_size(0);
  if(need>have&&__builtin_wasm_memory_grow(0,need-have)==(u32)-1)return 0;top=e;return p;}
EXP(mark) u32 mark(void){return top;}
EXP(release) void release(u32 p){top=p;}
void*memset(void*d,int c,__SIZE_TYPE__ n){u8*p=d;while(n--)*p++=(u8)c;return d;}
void*memcpy(void*d,const void*s,__SIZE_TYPE__ n){u8*p=d;const u8*q=s;while(n--)*p++=*q++;return d;}

/* ---------------- math ---------------- */
INL float fsqrt(float x){return __builtin_sqrtf(x);}
INL float fabs_(float x){return __builtin_fabsf(x);}
INL float fmin_(float a,float b){return a<b?a:b;}
INL float fmax_(float a,float b){return a>b?a:b;}
INL float clamp(float x,float a,float b){return x<a?a:x>b?b:x;}
INL float floor_(float x){return __builtin_floorf(x);}
INL u32 bits(float f){u32 u;__builtin_memcpy(&u,&f,4);return u;}
INL float fbits(u32 u){float f;__builtin_memcpy(&f,&u,4);return f;}
INL void sincos_(float x,float*s,float*c){
  float q=floor_(x*(2/PI)+.5f);i32 n=(i32)q;float r=x-q*1.5703125f;r-=q*4.837512969970703e-4f;r-=q*7.54978995489188e-8f;float z=r*r;
  float S=r+r*z*(-1.6666654611e-1f+z*(8.3321608736e-3f-z*1.9515295891e-4f)),C=1-.5f*z+z*z*(4.166664568298827e-2f+z*(-1.388731625493765e-3f+z*2.443315711809948e-5f));
  switch(n&3){case 0:*s=S;*c=C;break;case 1:*s=C;*c=-S;break;case 2:*s=-S;*c=-C;break;default:*s=-C;*c=S;}}
static float atan_(float x){
  float s=1;if(x<0){x=-x;s=-1;}float y=0;if(x>2.414213562373095f){y=PI/2;x=-1/x;}else if(x>.4142135623730950f){y=PI/4;x=(x-1)/(x+1);}
  float z=x*x;y+=(((8.05374449538e-2f*z-1.38776856032e-1f)*z+1.99777106478e-1f)*z-3.33329491539e-1f)*z*x+x;return s*y;}
static float atan2_(float y,float x){
  if(x>0)return atan_(y/x);if(x<0)return y>=0?atan_(y/x)+PI:atan_(y/x)-PI;return y>0?PI/2:y<0?-PI/2:0;}
static float exp_(float x){
  if(x>88)x=88;if(x<-87)return 0;float n=floor_(x*1.44269504088896341f+.5f);x-=n*.693359375f;x-=n*-2.12194440e-4f;float z=x*x;
  float y=((((1.9875691500e-4f*x+1.3981999507e-3f)*x+8.3334519073e-3f)*x+4.1665795894e-2f)*x+1.6666665459e-1f)*x+5.0000001201e-1f;y=y*z+x+1;
  return y*fbits((u32)((i32)n+127)<<23);}
static float log_(float x){
  if(!(x>1e-37f))return -86;u32 u=bits(x);i32 e=(i32)(u>>23)-126;float m=fbits((u&0x7fffffu)|0x3f000000u);if(m<.707106781186547524f){e--;m=m+m-1;}else m-=1;
  float z=m*m,y=((((((((7.0376836292e-2f*m-1.1514610310e-1f)*m+1.1676998740e-1f)*m-1.2420140846e-1f)*m+1.4249322787e-1f)*m-1.6668057665e-1f)*m+2.0000714765e-1f)*m-2.4999993993e-1f)*m+3.3333331174e-1f)*m*z;
  float fe=(float)e;y+=-2.12194440e-4f*fe;y+=-.5f*z;return m+y+.693359375f*fe;}
INL float pow_(float a,float b){return a<=0?0:exp_(b*log_(a));}

typedef struct{float x,y,z;}V;
INL V v3(float x,float y,float z){V r={x,y,z};return r;}
INL V add(V a,V b){return v3(a.x+b.x,a.y+b.y,a.z+b.z);}
INL V sub(V a,V b){return v3(a.x-b.x,a.y-b.y,a.z-b.z);}
INL V mul(V a,V b){return v3(a.x*b.x,a.y*b.y,a.z*b.z);}
INL V sc(V a,float s){return v3(a.x*s,a.y*s,a.z*s);}
INL V mad(V a,V b,float s){return v3(a.x+b.x*s,a.y+b.y*s,a.z+b.z*s);}
INL float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
INL V cross(V a,V b){return v3(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
INL float len(V a){return fsqrt(dot(a,a));}
INL V norm(V a){float l=dot(a,a);return l>1e-30f?sc(a,1/fsqrt(l)):v3(0,0,1);}
INL float lum(V a){return .2126f*a.x+.7152f*a.y+.0722f*a.z;}
INL float maxc(V a){return fmax_(a.x,fmax_(a.y,a.z));}
INL V lerp(V a,V b,float t){return mad(sc(a,1-t),b,t);}
INL float schlick(float f0,float c){float m=clamp(1-c,0,1),m2=m*m;return f0+(1-f0)*m2*m2*m;}
/* an orthonormal frame around n (Duff et al.) */
INL void frame(V n,V*t,V*b){float s=n.z>=0?1.f:-1.f,a=-1/(s+n.z),c=n.x*n.y*a;*t=v3(1+s*n.x*n.x*a,s*c,-s*n.x);*b=v3(c,s+n.y*n.y*a,-n.y);}

/* ---------------- sample points: Owen-scrambled Sobol, a fresh 2D set for every decision ---------------- */
static u32 sob[4][256];
static float s2l[256];
INL u32 rev(u32 x);static void energy(void);
EXP(init) void init(void){energy();
  for(int k=0;k<4;k++)for(u32 i=0;i<256;i++){u32 r=0,v=1u<<31,n=(u32)i<<(8*k);for(;n;n>>=1,v^=v>>1)if(n&1)r^=v;sob[k][i]=r;}
  for(int i=0;i<256;i++){float c=i/255.f;s2l[i]=c<=.04045f?c/12.92f:pow_((c+.055f)/1.055f,2.4f);}
}
INL u32 rev(u32 x){x=(x>>16)|(x<<16);x=((x&0xff00ff00u)>>8)|((x&0x00ff00ffu)<<8);x=((x&0xf0f0f0f0u)>>4)|((x&0x0f0f0f0fu)<<4);x=((x&0xccccccccu)>>2)|((x&0x33333333u)<<2);return ((x&0xaaaaaaaau)>>1)|((x&0x55555555u)<<1);}
INL u32 lk(u32 x,u32 s){x^=x*0x3d20adeau;x+=s;x*=(s>>16)|1u;x^=x*0x05526c56u;x^=x*0x53a22864u;return x;}
INL u32 hash(u32 x){x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;x^=x>>16;return x;}
typedef struct{u32 seed,i,dim;}R;
INL float u01(u32 x){return (float)(x>>8)*(1.f/16777216.f);}
INL void rnd2(R*r,float*a,float*b){
  u32 s=hash(r->seed+r->dim*0x9e3779b9u);r->dim++;u32 j=rev(lk(rev(r->i),s)); /* the order of the set is shuffled … */
  u32 x=rev(j),y=sob[0][j&255]^sob[1][(j>>8)&255]^sob[2][(j>>16)&255]^sob[3][j>>24];
  *a=u01(rev(lk(rev(x),hash(s^0x5bd1e995u))));*b=u01(rev(lk(rev(y),hash(s^0x1b873593u))));} /* … and both coordinates are scrambled */
INL float rnd1(R*r){float a,b;rnd2(r,&a,&b);return a;}

/* ---------------- scene ---------------- */
typedef struct{float b[24];i32 child[4],cnt[4];}Node;            /* bounds of four children: lox loy loz hix hiy hiz */
typedef struct{float v[36];i32 id[4];}Tri4;                      /* four triangles: corner and two edges */
typedef struct{float base[3],metal,rough,trans,ior,coat,coatRough,emis[3],opacity,cut,flags,bump,nsx,nsy,tBase,tRough,tMetal,tEmis,tBump,wire,alb,pad[7];}Mat;
typedef struct{u32 ptr,w,h,flags;}Tex;
typedef struct{float type,p[3],d[3],c[3],rad,cosO,cosI,cut,shadow,pad;}Light;
enum{F_BLEND=1,F_FLAT=2,F_VCOL=4,F_THIN=8,F_WIRE=16,F_NMAP=32,F_NOCAST=64,F_SEE=128,F_UNLIT=256,F_ADD=512};/* ADD: light in the air (fire, sparks): it brightens what is behind and hides nothing */
static Node*nodes;static Tri4*blk;static i32 nNode,nBlk;
static u32 nTri;static float*P;static u32*N;static float*UV;static u32*MT;static u32*VC;static Mat*M;static u32 nMat;static Tex*TX;static Light*LT;static u32 nLt;
static float bbLo[3],bbHi[3];
EXP(set_mesh) void set_mesh(u32 n,u32 p,u32 nr,u32 uv,u32 mt,u32 vc){nTri=n;P=(float*)p;N=(u32*)nr;UV=(float*)uv;MT=(u32*)mt;VC=(u32*)vc;}
EXP(set_tables) void set_tables(u32 m,u32 nm,u32 t,u32 l,u32 nl){M=(Mat*)m;nMat=nm;TX=(Tex*)t;LT=(Light*)l;nLt=nl;}

/* ---------------- bounding volume tree: binned surface area split, then four children a node ---------------- */
typedef struct{float lo[3];i32 a;float hi[3];i32 n;}BN; /* n>0: a leaf of n triangles from a; else children a and a+1 */
INL float area(const float*lo,const float*hi){float x=hi[0]-lo[0],y=hi[1]-lo[1],z=hi[2]-lo[2];return x<0?0:x*y+y*z+z*x;}
EXP(build) i32 build(void){
  if(!nTri){nodes=(Node*)alloc(sizeof(Node));nNode=1;nBlk=0;blk=(Tri4*)alloc(sizeof(Tri4));for(int k=0;k<12;k++)nodes[0].b[k]=INF;for(int k=12;k<24;k++)nodes[0].b[k]=-INF;for(int k=0;k<4;k++)nodes[0].child[k]=nodes[0].cnt[k]=0;return 1;}
  /* room for the worst case is kept free in front of the working memory; what the tree does not need is given back at the end */
  alloc(0);u32 base=mark();if(!alloc((nTri+16)*(sizeof(Node)/2+sizeof(Tri4))))return 0;float*B=(float*)alloc(nTri*24);i32*ix=(i32*)alloc(nTri*4);BN*bn=(BN*)alloc((nTri*2+2)*sizeof(BN));i32*stk=(i32*)alloc(4096*4);if(!B||!ix||!bn||!stk)return 0;
  BN*r=&bn[0];for(int k=0;k<3;k++){r->lo[k]=INF;r->hi[k]=-INF;}
  for(u32 i=0;i<nTri;i++){const float*p=P+i*9;float*b=B+i*6;ix[i]=(i32)i;for(int k=0;k<3;k++){float a=p[k],c=p[3+k],d=p[6+k],lo=fmin_(a,fmin_(c,d)),hi=fmax_(a,fmax_(c,d));b[k]=lo;b[3+k]=hi;if(lo<r->lo[k])r->lo[k]=lo;if(hi>r->hi[k])r->hi[k]=hi;}}
  for(int k=0;k<3;k++){bbLo[k]=r->lo[k];bbHi[k]=r->hi[k];}
  r->a=0;r->n=(i32)nTri;i32 nb=1,sp=0;stk[sp++]=0;
#define BINS 16
  while(sp){BN*n=&bn[stk[--sp]];i32 s=n->a,c=n->n;if(c<=4)continue;
    float cl[3]={INF,INF,INF},ch[3]={-INF,-INF,-INF};for(i32 i=s;i<s+c;i++){const float*b=B+ix[i]*6;for(int k=0;k<3;k++){float m=b[k]+b[3+k];if(m<cl[k])cl[k]=m;if(m>ch[k])ch[k]=m;}}
    float best=INF;int bk=-1,bs=0;float bl[2][6];
    for(int k=0;k<3;k++){float w=ch[k]-cl[k];if(!(w>1e-12f))continue;float q=BINS*.9999f/w;float lo[BINS][3],hi[BINS][3];i32 cn[BINS];for(int j=0;j<BINS;j++){cn[j]=0;for(int a=0;a<3;a++){lo[j][a]=INF;hi[j][a]=-INF;}}
      for(i32 i=s;i<s+c;i++){const float*b=B+ix[i]*6;int j=(int)((b[k]+b[3+k]-cl[k])*q);cn[j]++;for(int a=0;a<3;a++){if(b[a]<lo[j][a])lo[j][a]=b[a];if(b[3+a]>hi[j][a])hi[j][a]=b[3+a];}}
      float rl[BINS][3],rh[BINS][3];i32 rc[BINS];float al[3]={INF,INF,INF},ah[3]={-INF,-INF,-INF};i32 t=0;for(int j=BINS-1;j>0;j--){t+=cn[j];for(int a=0;a<3;a++){al[a]=fmin_(al[a],lo[j][a]);ah[a]=fmax_(ah[a],hi[j][a]);rl[j][a]=al[a];rh[j][a]=ah[a];}rc[j]=t;}
      for(int a=0;a<3;a++){al[a]=INF;ah[a]=-INF;}t=0;for(int j=0;j<BINS-1;j++){t+=cn[j];for(int a=0;a<3;a++){al[a]=fmin_(al[a],lo[j][a]);ah[a]=fmax_(ah[a],hi[j][a]);}if(!t||!rc[j+1])continue;
        float cost=area(al,ah)*(float)((t+3)>>2)+area(rl[j+1],rh[j+1])*(float)((rc[j+1]+3)>>2);if(cost<best){best=cost;bk=k;bs=j;for(int a=0;a<3;a++){bl[0][a]=al[a];bl[0][3+a]=ah[a];bl[1][a]=rl[j+1][a];bl[1][3+a]=rh[j+1][a];}}}}
    i32 m;if(bk>=0){if(c<=8&&best>=area(n->lo,n->hi)*(float)((c+3)>>2))continue;float q=BINS*.9999f/(ch[bk]-cl[bk]);i32 i=s,j=s+c-1;while(i<=j){const float*b=B+ix[i]*6;if((int)((b[bk]+b[3+bk]-cl[bk])*q)<=bs)i++;else{i32 t=ix[i];ix[i]=ix[j];ix[j]=t;j--;}}m=i;}
    else m=s+c/2; /* all in one spot */
    if(m<=s||m>=s+c)m=s+c/2;
    BN*L=&bn[nb],*Q=&bn[nb+1];L->a=s;L->n=m-s;Q->a=m;Q->n=s+c-m;
    for(int z=0;z<2;z++){BN*t=z?Q:L;for(int a=0;a<3;a++){t->lo[a]=INF;t->hi[a]=-INF;}for(i32 i=t->a;i<t->a+t->n;i++){const float*b=B+ix[i]*6;for(int a=0;a<3;a++){if(b[a]<t->lo[a])t->lo[a]=b[a];if(b[3+a]>t->hi[a])t->hi[a]=b[3+a];}}}
    n->a=nb;n->n=0;if(sp>4090)return 0;stk[sp++]=nb;stk[sp++]=nb+1;nb+=2;}
  /* to four children: the biggest inner child is opened until there are four */
  for(int pass=0;pass<2;pass++){ /* first only counted */
  if(pass){nodes=(Node*)base;blk=(Tri4*)(base+(u32)nNode*sizeof(Node));}
  nNode=1;nBlk=0;sp=0;stk[sp++]=0;stk[sp++]=0;
  while(sp){i32 out=stk[--sp],in=stk[--sp];i32 c[4],k=0;if(bn[in].n>0)c[k++]=in;else{c[k++]=bn[in].a;c[k++]=bn[in].a+1;while(k<4){int w=-1;float wa=-1;for(int j=0;j<k;j++)if(!bn[c[j]].n){float a=area(bn[c[j]].lo,bn[c[j]].hi);if(a>wa){wa=a;w=j;}}if(w<0)break;i32 a=bn[c[w]].a;c[w]=a;c[k++]=a+1;}}
    if(!pass){for(int j=0;j<k;j++){BN*n=&bn[c[j]];if(n->n>0)nBlk+=(n->n+3)>>2;else{if(sp>4090)return 0;stk[sp++]=c[j];stk[sp++]=nNode++;}}continue;}
    Node*o=&nodes[out];for(int j=0;j<4;j++){if(j>=k){for(int a=0;a<3;a++){o->b[a*4+j]=INF;o->b[12+a*4+j]=-INF;}o->child[j]=0;o->cnt[j]=-1;continue;}
      BN*n=&bn[c[j]];for(int a=0;a<3;a++){o->b[a*4+j]=n->lo[a];o->b[12+a*4+j]=n->hi[a];}
      if(n->n>0){o->child[j]=nBlk;i32 q=(n->n+3)>>2;o->cnt[j]=q;for(i32 e=0;e<q;e++){Tri4*t=&blk[nBlk++];for(int l=0;l<4;l++){i32 id=e*4+l<n->n?ix[n->a+e*4+l]:-1;t->id[l]=id;const float*p=P+(id<0?0:id)*9;for(int a=0;a<3;a++){t->v[a*4+l]=id<0?0:p[a];t->v[12+a*4+l]=id<0?0:p[3+a]-p[a];t->v[24+a*4+l]=id<0?0:p[6+a]-p[a];}}}}
      else{o->child[j]=nNode;o->cnt[j]=0;if(sp>4090)return 0;stk[sp++]=c[j];stk[sp++]=nNode++;}}}}
  release((u32)(blk+nBlk));return nNode;
}
EXP(tree_ptr) u32 tree_ptr(void){return (u32)nodes;}
EXP(block_count) i32 block_count(void){return nBlk;}

typedef struct{float t,u,v;i32 tri;}Hit;
INL float inv(float d){return 1/(fabs_(d)<1e-20f?(d<0?-1e-20f:1e-20f):d);}
#define RAY_SETUP v128_t ox=wasm_f32x4_splat(o.x),oy=wasm_f32x4_splat(o.y),oz=wasm_f32x4_splat(o.z),dx=wasm_f32x4_splat(d.x),dy=wasm_f32x4_splat(d.y),dz=wasm_f32x4_splat(d.z),ix=wasm_f32x4_splat(inv(d.x)),iy=wasm_f32x4_splat(inv(d.y)),iz=wasm_f32x4_splat(inv(d.z)),tn0=wasm_f32x4_splat(t0),eps=wasm_f32x4_splat(1e-20f),zero=wasm_f32x4_splat(0),one=wasm_f32x4_splat(1);\
  const int nx=d.x<0?12:0,ny=d.y<0?16:4,nz=d.z<0?20:8,fx=12-nx,fy=20-ny,fz=28-nz;
/* box test of the four children: tn and the mask of those hit */
#define BOXES(n,far,tn,mask) const float*bb=nodes[n].b;v128_t tn=wasm_f32x4_pmax(wasm_f32x4_pmax(wasm_f32x4_mul(wasm_f32x4_sub(wasm_v128_load(bb+nx),ox),ix),wasm_f32x4_mul(wasm_f32x4_sub(wasm_v128_load(bb+ny),oy),iy)),wasm_f32x4_pmax(wasm_f32x4_mul(wasm_f32x4_sub(wasm_v128_load(bb+nz),oz),iz),tn0));\
  v128_t tf_=wasm_f32x4_pmin(wasm_f32x4_pmin(wasm_f32x4_mul(wasm_f32x4_sub(wasm_v128_load(bb+fx),ox),ix),wasm_f32x4_mul(wasm_f32x4_sub(wasm_v128_load(bb+fy),oy),iy)),wasm_f32x4_pmin(wasm_f32x4_mul(wasm_f32x4_sub(wasm_v128_load(bb+fz),oz),iz),far));\
  u32 mask=(u32)wasm_i32x4_bitmask(wasm_f32x4_le(tn,wasm_f32x4_mul(tf_,wasm_f32x4_splat(1.0000005f))));
/* Möller–Trumbore on four triangles */
#define TRIS(q,far,T,U,W,m) const float*tv=(q)->v;v128_t e1x=wasm_v128_load(tv+12),e1y=wasm_v128_load(tv+16),e1z=wasm_v128_load(tv+20),e2x=wasm_v128_load(tv+24),e2y=wasm_v128_load(tv+28),e2z=wasm_v128_load(tv+32);\
  v128_t px=wasm_f32x4_sub(wasm_f32x4_mul(dy,e2z),wasm_f32x4_mul(dz,e2y)),py=wasm_f32x4_sub(wasm_f32x4_mul(dz,e2x),wasm_f32x4_mul(dx,e2z)),pz=wasm_f32x4_sub(wasm_f32x4_mul(dx,e2y),wasm_f32x4_mul(dy,e2x));\
  v128_t det=wasm_f32x4_add(wasm_f32x4_add(wasm_f32x4_mul(e1x,px),wasm_f32x4_mul(e1y,py)),wasm_f32x4_mul(e1z,pz)),idet=wasm_f32x4_div(one,det);\
  v128_t sx=wasm_f32x4_sub(ox,wasm_v128_load(tv)),sy=wasm_f32x4_sub(oy,wasm_v128_load(tv+4)),sz=wasm_f32x4_sub(oz,wasm_v128_load(tv+8));\
  v128_t U=wasm_f32x4_mul(wasm_f32x4_add(wasm_f32x4_add(wasm_f32x4_mul(sx,px),wasm_f32x4_mul(sy,py)),wasm_f32x4_mul(sz,pz)),idet);\
  v128_t qx=wasm_f32x4_sub(wasm_f32x4_mul(sy,e1z),wasm_f32x4_mul(sz,e1y)),qy=wasm_f32x4_sub(wasm_f32x4_mul(sz,e1x),wasm_f32x4_mul(sx,e1z)),qz=wasm_f32x4_sub(wasm_f32x4_mul(sx,e1y),wasm_f32x4_mul(sy,e1x));\
  v128_t W=wasm_f32x4_mul(wasm_f32x4_add(wasm_f32x4_add(wasm_f32x4_mul(dx,qx),wasm_f32x4_mul(dy,qy)),wasm_f32x4_mul(dz,qz)),idet),T=wasm_f32x4_mul(wasm_f32x4_add(wasm_f32x4_add(wasm_f32x4_mul(e2x,qx),wasm_f32x4_mul(e2y,qy)),wasm_f32x4_mul(e2z,qz)),idet);\
  u32 m=(u32)wasm_i32x4_bitmask(wasm_v128_and(wasm_v128_and(wasm_v128_and(wasm_f32x4_ge(U,zero),wasm_f32x4_ge(W,zero)),wasm_v128_and(wasm_f32x4_le(wasm_f32x4_add(U,W),one),wasm_f32x4_gt(T,tn0))),wasm_v128_and(wasm_f32x4_lt(T,far),wasm_f32x4_gt(wasm_f32x4_abs(det),eps))));
static uint64_t rays;
/* nearest hit */
static int trace(V o,V d,float t0,float tmax,Hit*h){
  rays++;h->tri=-1;h->t=tmax;if(!nBlk)return 0;RAY_SETUP
  i32 stN[96];float stT[96];int sp=0;i32 cur=0;v128_t far=wasm_f32x4_splat(tmax);
  for(;;){
    BOXES(cur,far,tn,mask)const Node*n=&nodes[cur];float tv4[4] __attribute__((aligned(16)));wasm_v128_store(tv4,tn);i32 next=-1;float nt=INF;
    while(mask){int j=__builtin_ctz(mask);mask&=mask-1;i32 c=n->cnt[j];
      if(c>0){if(tv4[j]>h->t)continue;for(i32 e=0;e<c;e++){const Tri4*q=&blk[n->child[j]+e];TRIS(q,far,TT,UU,WW,m)if(m){float ta[4] __attribute__((aligned(16))),ua[4] __attribute__((aligned(16))),wa[4] __attribute__((aligned(16)));wasm_v128_store(ta,TT);wasm_v128_store(ua,UU);wasm_v128_store(wa,WW);while(m){int l=__builtin_ctz(m);m&=m-1;if(ta[l]<h->t){h->t=ta[l];h->u=ua[l];h->v=wa[l];h->tri=q->id[l];}}far=wasm_f32x4_splat(h->t);}}}
      else if(!c){float t=tv4[j];i32 ch=n->child[j];if(t<nt){if(next>=0){stN[sp]=next;stT[sp++]=nt;}next=ch;nt=t;}else{stN[sp]=ch;stT[sp++]=t;}}}
    if(next>=0&&nt<=h->t){cur=next;continue;}
    for(;;){if(!sp)return h->tri>=0;sp--;if(stT[sp]<=h->t){cur=stN[sp];break;}}
  }
}

/* ---------------- surfaces ---------------- */
INL V octdec(u32 q){float x=(float)(q&65535)*(2/65535.f)-1,y=(float)(q>>16)*(2/65535.f)-1,z=1-fabs_(x)-fabs_(y);if(z<0){float a=(1-fabs_(y))*(x<0?-1.f:1.f),b=(1-fabs_(x))*(y<0?-1.f:1.f);x=a;y=b;}return norm(v3(x,y,z));}
static void tex(int id,float u,float v,float*o){ /* bilinear, repeating, rows from the top */
  const Tex*t=&TX[id];float x=(u-floor_(u))*(float)t->w-.5f,y=(1-(v-floor_(v)))*(float)t->h-.5f,fx=floor_(x),fy=floor_(y);i32 x0=(i32)fx,y0=(i32)fy,w=(i32)t->w,h=(i32)t->h;fx=x-fx;fy=y-fy;
  i32 x1=x0+1;if(x0<0)x0+=w;if(x1>=w)x1-=w;i32 y1=y0+1;if(y0<0)y0+=h;if(y1>=h)y1-=h;const u8*p=(const u8*)t->ptr,*a=p+(y0*w+x0)*4,*b=p+(y0*w+x1)*4,*c=p+(y1*w+x0)*4,*d=p+(y1*w+x1)*4;
  float A=(1-fx)*(1-fy),B=fx*(1-fy),C=(1-fx)*fy,D=fx*fy;if(t->flags&1){for(int k=0;k<3;k++)o[k]=s2l[a[k]]*A+s2l[b[k]]*B+s2l[c[k]]*C+s2l[d[k]]*D;}else for(int k=0;k<3;k++)o[k]=((float)a[k]*A+(float)b[k]*B+(float)c[k]*C+(float)d[k]*D)*(1/255.f);
  o[3]=((float)a[3]*A+(float)b[3]*B+(float)c[3]*C+(float)d[3]*D)*(1/255.f);}
typedef struct{V p,q,ng,n,t,b;V base,emis;float metal,a,trans,ior,coat,ca,op;u32 fl;int inside,tri;float eta;/* of this side over the other */
  float pc,ps,pd,pg;V dif;float f0d,Ess;V comp;}Surf;
/* how much of the surface is there at this spot: 0 = the ray goes on */
static float cover(const Mat*m,u32 fl,i32 tri,float u,float v,float t){
  float a=m->opacity;if(m->tBase>=0&&UV){const float*q=UV+tri*6;float w=1-u-v,c[4];tex((int)m->tBase,q[0]*w+q[2]*u+q[4]*v,q[1]*w+q[3]*u+q[5]*v,c);if(fl&F_BLEND)a*=c[3];if(m->cut>0&&c[3]*m->opacity<m->cut)return 0;}
  else if(m->cut>0&&a<m->cut)return 0;
  if(fl&F_WIRE){const float*p=P+tri*9;V a0=v3(p[0],p[1],p[2]),e1=v3(p[3]-p[0],p[4]-p[1],p[5]-p[2]),e2=v3(p[6]-p[0],p[7]-p[1],p[8]-p[2]);(void)a0;float A=len(cross(e1,e2)),w=1-u-v,h=fmin_(w*A/fmax_(len(sub(e2,e1)),1e-12f),fmin_(u*A/fmax_(len(e2),1e-12f),v*A/fmax_(len(e1),1e-12f)));if(h>m->wire*t)return 0;}
  return a;}
INL V offs(V p,V n){ /* a start point just off the surface (Wächter and Binder) */
  i32 ox=(i32)(256*n.x),oy=(i32)(256*n.y),oz=(i32)(256*n.z);V i=v3(fbits(bits(p.x)+(u32)(p.x<0?-ox:ox)),fbits(bits(p.y)+(u32)(p.y<0?-oy:oy)),fbits(bits(p.z)+(u32)(p.z<0?-oz:oz)));
  return v3(fabs_(p.x)<1/32.f?p.x+n.x*(1/65536.f):i.x,fabs_(p.y)<1/32.f?p.y+n.y*(1/65536.f):i.y,fabs_(p.z)<1/32.f?p.z+n.z*(1/65536.f):i.z);}
/* how much a rough mirror gives back in total, measured once: A for the part that takes the color, B for the white rim */
#define ET 32
static float eT[ET][ET][2];
INL float ggxD(V h,float a){float q=(h.x*h.x+h.y*h.y)/(a*a)+h.z*h.z;return 1/(PI*a*a*q*q);}
INL float lam(V v,float a){float c=v.z*v.z;return c>=1?0:.5f*(fsqrt(1+a*a*(v.x*v.x+v.y*v.y)/fmax_(c,1e-12f))-1);}
static V vndf(V w,float a,float u1,float u2){V v=norm(v3(w.x*a,w.y*a,w.z));float s,c;sincos_(2*PI*u1,&s,&c);float z=(1-u2)*(1+v.z)-v.z,r=fsqrt(clamp(1-z*z,0,1));V h=v3(r*c+v.x,r*s+v.y,z+v.z);return norm(v3(h.x*a,h.y*a,fmax_(h.z,1e-6f)));}
static void energy(void){for(int i=0;i<ET;i++)for(int j=0;j<ET;j++){float re=fmax_((float)i/(ET-1),.04f),a=re*re,mu=fmax_((float)j/(ET-1),.01f);V o=v3(fsqrt(1-mu*mu),0,mu);float A=0,B=0;const int n=256;
  for(int k=0;k<n;k++){V h=vndf(o,a,((float)k+.5f)/n,(float)(rev((u32)k)>>8)*(1.f/16777216.f));float oh=dot(o,h);V w=sub(sc(h,2*oh),o);if(w.z<=0)continue;float lo=lam(o,a),li=lam(w,a),g=(1+lo)/(1+lo+li),m=1-oh,f=m*m;f=f*f*m;A+=g*(1-f);B+=g*f;}eT[i][j][0]=A/n;eT[i][j][1]=B/n;}}
INL void env2(float rough,float nv,float*A,float*B){float x=clamp(rough,0,1)*(ET-1),y=clamp(nv,0,1)*(ET-1);i32 i=(i32)x,j=(i32)y;if(i>ET-2)i=ET-2;if(j>ET-2)j=ET-2;x-=(float)i;y-=(float)j;
  float o[2];for(int k=0;k<2;k++)o[k]=(eT[i][j][k]*(1-y)+eT[i][j+1][k]*y)*(1-x)+(eT[i+1][j][k]*(1-y)+eT[i+1][j+1][k]*y)*x;*A=o[0];*B=o[1];}
static float minA=.0016f;
static void fetch(const Hit*h,V d,Surf*s,int soft){
  i32 i=h->tri;const Mat*m=&M[MT[i]];u32 fl=(u32)m->flags;const float*p=P+i*9;float u=h->u,v=h->v,w=1-u-v;V a=v3(p[0],p[1],p[2]),b=v3(p[3],p[4],p[5]),c=v3(p[6],p[7],p[8]),e1=sub(b,a),e2=sub(c,a);
  s->tri=i;s->fl=fl;s->p=v3(a.x*w+b.x*u+c.x*v,a.y*w+b.y*u+c.y*v,a.z*w+b.z*u+c.z*v);V ng=norm(cross(e1,e2));V na=ng,nb=ng,nc=ng,n=ng;int smooth=!(fl&F_FLAT);
  if(smooth){na=octdec(N[i*3]);nb=octdec(N[i*3+1]);nc=octdec(N[i*3+2]);n=norm(add(add(sc(na,w),sc(nb,u)),sc(nc,v)));if(dot(n,ng)<0){n=sc(n,-1);na=sc(na,-1);nb=sc(nb,-1);nc=sc(nc,-1);}}
  s->inside=dot(ng,d)>0;if(s->inside){ng=sc(ng,-1);n=sc(n,-1);na=sc(na,-1);nb=sc(nb,-1);nc=sc(nc,-1);}
  s->base=v3(m->base[0],m->base[1],m->base[2]);s->metal=m->metal;float rough=m->rough;s->trans=m->trans*(1);s->ior=m->ior;s->coat=s->inside&&!(fl&F_THIN)&&m->trans>0?0:m->coat;s->emis=v3(m->emis[0],m->emis[1],m->emis[2]);s->op=1;
  if(VC&&(fl&F_VCOL)){V k=v3(0,0,0);for(int z=0;z<3;z++){u32 q=VC[i*3+z];float wz=z==0?w:z==1?u:v,r=(float)(q&1023)*(1/1023.f),g=(float)((q>>10)&1023)*(1/1023.f),l=(float)((q>>20)&1023)*(1/1023.f);k=mad(k,v3(r*r,g*g,l*l),wz);}s->base=mul(s->base,k);}
  if(UV){const float*q=UV+i*6;float U=q[0]*w+q[2]*u+q[4]*v,W=q[1]*w+q[3]*u+q[5]*v,k[4];
    if(m->tBase>=0){tex((int)m->tBase,U,W,k);s->base=mul(s->base,v3(k[0],k[1],k[2]));}
    if(m->tRough>=0){tex((int)m->tRough,U,W,k);rough*=k[1];}
    if(m->tMetal>=0){tex((int)m->tMetal,U,W,k);s->metal*=k[2];}
    if(m->tEmis>=0){tex((int)m->tEmis,U,W,k);s->emis=mul(s->emis,v3(k[0],k[1],k[2]));}
    if(m->tBump>=0){float du1=q[2]-q[0],dv1=q[3]-q[1],du2=q[4]-q[0],dv2=q[5]-q[1],det=du1*dv2-du2*dv1;if(fabs_(det)>1e-20f){float r=1/det;V tu=sub(sc(e1,dv2*r),sc(e2,dv1*r)),tv=sub(sc(e2,du1*r),sc(e1,du2*r));tu=norm(mad(tu,n,-dot(n,tu)));tv=norm(mad(tv,n,-dot(n,tv)));
      if(fl&F_NMAP){tex((int)m->tBump,U,W,k);float x=(k[0]*2-1)*m->nsx,y=(k[1]*2-1)*m->nsy,z=k[2]*2-1;if(s->inside)z=fmax_(z,.05f);V q2=norm(add(add(sc(tu,x),sc(tv,y)),sc(n,fmax_(z,.02f))));n=q2;}
      else{float e=1/512.f,k1[4],k2[4];tex((int)m->tBump,U,W,k);tex((int)m->tBump,U+e,W,k1);tex((int)m->tBump,U,W+e,k2);float g=m->bump*(s->inside?-1.f:1.f);n=norm(sub(sub(n,sc(tu,(k1[0]-k[0])*g)),sc(tv,(k2[0]-k[0])*g)));}
    }}}
  V wo=sc(d,-1);{ /* mirrored view rays must not end up under the surface */
    V r=sub(sc(n,2*dot(n,wo)),wo);float q=dot(ng,r);if(q<.01f){V t=norm(mad(r,ng,.01f-q+.02f));n=norm(add(wo,t));if(dot(n,wo)<=.001f)n=ng;}}
  if(dot(n,wo)<1e-3f)n=norm(mad(n,wo,1e-3f-dot(n,wo)+.01f));
  s->ng=ng;s->n=n;frame(n,&s->t,&s->b);
  /* the start for light and shadow rays bulges out with the smooth surface (Hanika): no dark facets */
  if(smooth){V P0=s->p;float ka=dot(sub(P0,a),na),kb=dot(sub(P0,b),nb),kc=dot(sub(P0,c),nc);V A=mad(P0,na,-fmin_(ka,0)),B=mad(P0,nb,-fmin_(kb,0)),C=mad(P0,nc,-fmin_(kc,0));V Q=add(add(sc(A,w),sc(B,u)),sc(C,v));s->q=offs(Q,ng);}else s->q=offs(s->p,ng);
  float al=rough*rough;al=clamp(al,minA,1);if(soft&&al<.25f)al=clamp(al*2,.08f,.25f);s->a=al;s->ca=fmax_(m->coatRough*m->coatRough,soft?.08f:minA);
  s->eta=(fl&F_THIN)?1/s->ior:s->inside?s->ior:1/s->ior;
  /* shares of the layers, for choosing what to sample */
  float nv=fmax_(dot(n,wo),1e-3f),g=s->trans*(1-s->metal),f0=(s->ior-1)/(s->ior+1);f0*=f0;s->f0d=f0;float A,B,re=fsqrt(al);env2(re,nv,&A,&B);float E=clamp(A+B,.05f,1);s->Ess=E;
  V F0=lerp(v3(f0,f0,f0),s->base,s->metal);s->comp=v3(1+F0.x*(1/E-1),1+F0.y*(1/E-1),1+F0.z*(1/E-1));V Es=v3(clamp((F0.x*A+B)*s->comp.x,0,1),clamp((F0.y*A+B)*s->comp.y,0,1),clamp((F0.z*A+B)*s->comp.z,0,1));
  float Ed=clamp((f0*A+B)*(1+f0*(1/E-1)),0,1);s->dif=sc(s->base,(1-s->metal)*(1-s->trans)*(1-Ed));
  float Fc=s->coat*schlick(.04f,nv),k=1-Fc;s->pc=Fc;s->ps=k*(1-g)*lum(Es);s->pd=k*lum(s->dif);s->pg=k*g;float S=s->pc+s->ps+s->pd+s->pg;if(S<1e-6f){s->pd=1;S=1;}s->pc/=S;s->ps/=S;s->pd/=S;s->pg/=S;
}
INL V local(const Surf*s,V v){return v3(dot(v,s->t),dot(v,s->b),dot(v,s->n));}
INL V world(const Surf*s,V v){return add(add(sc(s->t,v.x),sc(s->b,v.y)),sc(s->n,v.z));}
static float fresD(float c,float eta){ /* dielectric, eta = this side over the other */
  c=clamp(c,0,1);float k=1-eta*eta*(1-c*c);if(k<=0)return 1;float t=fsqrt(k),a=(eta*c-t)/(eta*c+t),b=(c-eta*t)/(c+eta*t);return clamp(.5f*(a*a+b*b),0,1);}
INL float thinF(float f){return 2*f/(1+f);}
INL float glassF(const Surf*s,float c){float f=fresD(c,s->eta);return s->fl&F_THIN?thinF(f):f;}
/* light coming from i and leaving to o (both local, above the surface), times the cosine; and how likely sampling picks i */
static V eval(const Surf*s,V o,V i,float*pdf){
  *pdf=0;if(i.z<=1e-6f||o.z<=0)return v3(0,0,0);V h=norm(add(o,i));float oh=fmax_(dot(o,h),0),lo=lam(o,s->a),li=lam(i,s->a),D=ggxD(h,s->a),G2=1/(1+lo+li),G1=1/(1+lo),q=D/(4*o.z);
  float g=s->trans*(1-s->metal),fd=schlick(s->f0d,oh),fg=g>0?glassF(s,oh):0;V F=lerp(v3(fd,fd,fd),v3(schlick(s->base.x,oh),schlick(s->base.y,oh),schlick(s->base.z,oh)),s->metal);
  V f=mul(sc(F,(1-g)*q*G2),s->comp);f=add(f,v3(g*fg*q*G2,g*fg*q*G2,g*fg*q*G2));f=mad(f,s->dif,i.z*(1/PI));
  *pdf=(s->ps+s->pg*fg)*q*G1+s->pd*i.z*(1/PI);
  if(s->coat>0){float Fo=s->coat*schlick(.04f,o.z),Fh=s->coat*schlick(.04f,oh),l1=lam(o,s->ca),l2=lam(i,s->ca),cq=ggxD(h,s->ca)/(4*o.z);float c=Fh*cq/(1+l1+l2);f=sc(f,1-Fo);f=add(f,v3(c,c,c));*pdf+=s->pc*cq/(1+l1);}
  return f;}
/* picks a new direction; returns 0 when the path ends, 1 for a reflection, 2 for going through */
static int sample(const Surf*s,V o,R*r,V*wi,V*thr,float*pdf,int straight,V*dull){*dull=v3(0,0,0);
  float u0=rnd1(r),u1,u2;rnd2(r,&u1,&u2);V i;
  if(u0<s->pd){float ph,sn,cs;ph=2*PI*u1;sincos_(ph,&sn,&cs);float q=fsqrt(u2);i=v3(q*cs,q*sn,fsqrt(fmax_(0,1-u2)));}
  else if(u0<s->pd+s->ps){V h=vndf(o,s->a,u1,u2);i=sub(sc(h,2*dot(o,h)),o);}
  else if(u0<s->pd+s->ps+s->pc){V h=vndf(o,s->ca,u1,u2);i=sub(sc(h,2*dot(o,h)),o);}
  else{V h=vndf(o,s->a,u1,u2);float oh=dot(o,h),F=glassF(s,oh);float u3=rnd1(r);
    if(u3<F)i=sub(sc(h,2*oh),o);
    else{ /* through the glass */
      V tint=s->base;float g1=1;if(s->fl&F_THIN){i=straight?sc(o,-1):sub(sc(h,2*oh),o);if(!straight)i.z=-i.z;if(i.z>-1e-6f)return 0;}
      else{tint=v3(fsqrt(tint.x),fsqrt(tint.y),fsqrt(tint.z));if(straight)i=sc(o,-1);else{float k=1-s->eta*s->eta*(1-oh*oh);if(k<=0)return 0;i=sub(sc(h,s->eta*oh-fsqrt(k)),sc(o,s->eta));if(i.z>-1e-6f)return 0;i=norm(i);float lo=lam(o,s->a),li=lam(i,s->a);g1=(1+lo)/(1+lo+li);}}
      float Fo=s->coat>0?s->coat*schlick(.04f,o.z):0,g=s->trans*(1-s->metal);*thr=sc(tint,g1*(1-Fo)*g/s->pg);*wi=world(s,i);*pdf=0;return 2;}}
  if(i.z<=1e-6f)return 0;V w=world(s,i);if(dot(w,s->ng)<=0)return 0;float p;V f=eval(s,o,i,&p);if(!(p>1e-12f))return 0;*thr=sc(f,1/p);*dull=sc(s->dif,i.z/(PI*p)*(s->coat>0?1-s->coat*schlick(.04f,o.z):1));*wi=w;*pdf=p;return 1;}

/* ---------------- light from around ---------------- */
static struct{u32*px;i32 w,h;float str,rot;float amb[3],sky[3],gnd[3];float*cdfR,*cdfC,*pd;i32 gw,gh;float irr;int on;}E;
INL V dec(u32 q){float s=fbits(((q>>27)+127-24)<<23);return v3((float)(q&511)*s,(float)((q>>9)&511)*s,(float)((q>>18)&511)*s);}
static V envTex(V d){
  if(!E.px)return v3(0,0,0);float u=atan2_(d.z,d.x)*(.5f/PI)+.5f+E.rot,y=clamp(d.y,-1,1),v=atan2_(y,fsqrt(fmax_(0,1-y*y)))*(1/PI)+.5f;u-=floor_(u);float x=u*(float)E.w-.5f,z=(1-v)*(float)E.h-.5f,fx=floor_(x),fy=floor_(z);
  i32 x0=(i32)fx,y0=(i32)fy;fx=x-fx;fy=z-fy;i32 x1=x0+1,y1=y0+1;if(x0<0)x0+=E.w;if(x1>=E.w)x1-=E.w;if(y0<0)y0=0;if(y1>=E.h)y1=E.h-1;
  V a=dec(E.px[y0*E.w+x0]),b=dec(E.px[y0*E.w+x1]),c=dec(E.px[y1*E.w+x0]),e=dec(E.px[y1*E.w+x1]);return sc(lerp(lerp(a,b,fx),lerp(c,e,fx),fy),E.str);}
/* the light a ray that leaves the scene brings */
INL V ambL(V d){float t=d.y>0?1.f:0.f;return v3(E.amb[0]+E.gnd[0]+(E.sky[0]-E.gnd[0])*t,E.amb[1]+E.gnd[1]+(E.sky[1]-E.gnd[1])*t,E.amb[2]+E.gnd[2]+(E.sky[2]-E.gnd[2])*t);}
INL V envL(V d){return add(envTex(d),ambL(d));} /* sky lamps and the even light of a scene reach dull surfaces only, as in the studio: mirrors do not show them */
EXP(set_env) void set_env(u32 px,i32 w,i32 h,float str,float rot,float ar,float ag,float ab,float sr,float sg,float sb,float gr,float gg,float gb){
  E.px=(u32*)px;E.w=w;E.h=h;E.str=str;E.rot=rot;E.amb[0]=ar;E.amb[1]=ag;E.amb[2]=ab;E.sky[0]=sr;E.sky[1]=sg;E.sky[2]=sb;E.gnd[0]=gr;E.gnd[1]=gg;E.gnd[2]=gb;E.on=0;E.irr=0;if(!px||!(str>0))return;
  i32 gw=w<512?w:512,gh=h<256?h:256;E.gw=gw;E.gh=gh;E.pd=(float*)alloc((u32)(gw*gh*4));E.cdfC=(float*)alloc((u32)((gw+1)*gh*4));E.cdfR=(float*)alloc((u32)((gh+1)*4));if(!E.pd||!E.cdfC||!E.cdfR)return;
  double sum=0,sw=0;for(i32 y=0;y<gh;y++){float s0,c0,s1,c1;sincos_(PI*(float)y/(float)gh,&s0,&c0);sincos_(PI*(float)(y+1)/(float)gh,&s1,&c1);float om=(c0-c1)*2*PI/(float)gw;for(i32 x=0;x<gw;x++){i32 x0=x*w/gw,x1=(x+1)*w/gw,y0=y*h/gh,y1=(y+1)*h/gh;if(x1<=x0)x1=x0+1;if(y1<=y0)y1=y0+1;float l=0;for(i32 j=y0;j<y1;j++)for(i32 i=x0;i<x1;i++)l+=lum(dec(E.px[j*w+i]));l/=(float)((x1-x0)*(y1-y0));E.pd[y*gw+x]=l;sum+=(double)l*om;sw+=om;}}
  float avg=(float)(sum/sw);E.irr=avg*str*PI;
  /* what is brighter than the average is aimed at; the rest is left to rays that leave the surface anyway */
  double tot=0;for(i32 y=0;y<gh;y++){float s0,c0,s1,c1;sincos_(PI*(float)y/(float)gh,&s0,&c0);sincos_(PI*(float)(y+1)/(float)gh,&s1,&c1);float om=(c0-c1)*2*PI/(float)gw;double row=0;E.cdfC[y*(gw+1)]=0;for(i32 x=0;x<gw;x++){float l=fmax_(0,E.pd[y*gw+x]-avg*1.02f);row+=(double)l*om;E.pd[y*gw+x]=l;E.cdfC[y*(gw+1)+x+1]=(float)row;}for(i32 x=1;x<=gw;x++)E.cdfC[y*(gw+1)+x]/=(float)(row>0?row:1);tot+=row;E.cdfR[y+1]=(float)tot;}
  E.cdfR[0]=0;if(!(tot>sum*1e-3))return;for(i32 y=1;y<=gh;y++)E.cdfR[y]/=(float)tot;for(i32 i=0;i<gw*gh;i++)E.pd[i]/=(float)tot;E.on=1;}
static float envPdf(V d){if(!E.on)return 0;float u=atan2_(d.z,d.x)*(.5f/PI)+.5f+E.rot,y=clamp(d.y,-1,1),v=atan2_(y,fsqrt(fmax_(0,1-y*y)))*(1/PI)+.5f;u-=floor_(u);i32 x=(i32)(u*(float)E.gw),r=(i32)((1-v)*(float)E.gh);x=x<0?0:x>=E.gw?E.gw-1:x;r=r<0?0:r>=E.gh?E.gh-1:r;return E.pd[r*E.gw+x];}
static i32 find(const float*c,i32 n,float u){i32 a=0,b=n;while(b-a>1){i32 m=(a+b)>>1;if(c[m]<=u)a=m;else b=m;}return a;}
static V envSample(float a,float b,float*pdf){
  i32 y=find(E.cdfR,E.gh,a);float r0=E.cdfR[y],r1=E.cdfR[y+1],fy=clamp((a-r0)/fmax_(r1-r0,1e-20f),0,.99999f);const float*c=E.cdfC+y*(E.gw+1);i32 x=find(c,E.gw,b);float c0=c[x],c1=c[x+1],fx=clamp((b-c0)/fmax_(c1-c0,1e-20f),0,.99999f);
  *pdf=E.pd[y*E.gw+x];float s0,k0,s1,k1;sincos_(PI*(float)y/(float)E.gh,&s0,&k0);sincos_(PI*(float)(y+1)/(float)E.gh,&s1,&k1);float cy=k0+(k1-k0)*fy,sn=fsqrt(fmax_(0,1-cy*cy)),ph=(((float)x+fx)/(float)E.gw-.5f-E.rot)*2*PI,s,co;sincos_(ph,&s,&co);return v3(sn*co,cy,sn*s);}

/* ---------------- glowing surfaces ---------------- */
static struct{i32*tri;float*cdf;i32 n;float pow;i32*of;V c;float r2;}G;
INL float triArea(i32 i){const float*p=P+i*9;return .5f*len(cross(v3(p[3]-p[0],p[4]-p[1],p[5]-p[2]),v3(p[6]-p[0],p[7]-p[1],p[8]-p[2])));}
EXP(set_glow) void set_glow(void){ /* alb of a material holds how bright its glow map is on average */
  G.n=0;G.pow=0;i32 n=0;for(u32 i=0;i<nTri;i++){const Mat*m=&M[MT[i]];if(m->emis[0]+m->emis[1]+m->emis[2]>1e-5f&&m->alb>0)n++;}if(!n)return;
  G.tri=(i32*)alloc((u32)n*4);G.cdf=(float*)alloc((u32)(n+1)*4);if(!G.tri||!G.cdf)return;double s=0;i32 k=0;G.cdf[0]=0;float lo[3]={INF,INF,INF},hi[3]={-INF,-INF,-INF};
  for(u32 i=0;i<nTri;i++){const Mat*m=&M[MT[i]];if(!(m->emis[0]+m->emis[1]+m->emis[2]>1e-5f&&m->alb>0))continue;G.tri[k]=(i32)i;s+=(double)(triArea((i32)i)*lum(v3(m->emis[0],m->emis[1],m->emis[2]))*m->alb);G.cdf[++k]=(float)s;for(int a=0;a<9;a++){float q=P[i*9+a];int c=a%3;if(q<lo[c])lo[c]=q;if(q>hi[c])hi[c]=q;}}
  if(!(s>0))return;for(i32 i=1;i<=n;i++)G.cdf[i]/=(float)s;G.n=n;G.pow=(float)s*PI;G.c=v3((lo[0]+hi[0])/2,(lo[1]+hi[1])/2,(lo[2]+hi[2])/2);V e=v3(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2]);G.r2=dot(e,e)*.25f;}
/* chance per area that a spot of a glowing face is picked */
INL float glowPdfA(i32 tri){const Mat*m=&M[MT[tri]];if(!(m->alb>0)||!(G.pow>0))return 0;return lum(v3(m->emis[0],m->emis[1],m->emis[2]))*m->alb*PI/G.pow;}

/* ---------------- shadows: what gets through between two points ---------------- */
static V seen(V o,V d,float t0,float tmax){
  rays++;V T=v3(1,1,1);if(!nBlk)return T;RAY_SETUP i32 st[96];int sp=0;i32 cur=0;v128_t far=wasm_f32x4_splat(tmax);
  for(;;){BOXES(cur,far,tn,mask)(void)tn;const Node*n=&nodes[cur];
    while(mask){int j=__builtin_ctz(mask);mask&=mask-1;i32 c=n->cnt[j];
      if(c>0){for(i32 e=0;e<c;e++){const Tri4*q=&blk[n->child[j]+e];TRIS(q,far,TT,UU,WW,m)if(m){float ta[4] __attribute__((aligned(16))),ua[4] __attribute__((aligned(16))),wa[4] __attribute__((aligned(16)));wasm_v128_store(ta,TT);wasm_v128_store(ua,UU);wasm_v128_store(wa,WW);
        while(m){int l=__builtin_ctz(m);m&=m-1;i32 id=q->id[l];const Mat*mt=&M[MT[id]];u32 fl=(u32)mt->flags;if(fl&F_NOCAST)continue;if(!(fl&F_SEE))return v3(0,0,0);
          float a=cover(mt,fl,id,ua[l],wa[l],ta[l]);if(a<=0)continue;V through=v3(0,0,0);
          if(mt->trans>0){const float*p=P+id*9;V g=norm(cross(v3(p[3]-p[0],p[4]-p[1],p[5]-p[2]),v3(p[6]-p[0],p[7]-p[1],p[8]-p[2])));float cs=fabs_(dot(g,d)),F=fresD(cs,1/mt->ior);V b=v3(mt->base[0],mt->base[1],mt->base[2]);if(mt->tBase>=0&&UV){const float*z=UV+id*6;float w=1-ua[l]-wa[l],k[4];tex((int)mt->tBase,z[0]*w+z[2]*ua[l]+z[4]*wa[l],z[1]*w+z[3]*ua[l]+z[5]*wa[l],k);b=mul(b,v3(k[0],k[1],k[2]));}
            if(fl&F_THIN)F=thinF(F);else b=v3(fsqrt(b.x),fsqrt(b.y),fsqrt(b.z));float k=mt->trans*(1-mt->metal)*(1-F);if(mt->coat>0)k*=1-mt->coat*schlick(.04f,cs);through=sc(b,k);}
          T=mul(T,add(sc(through,a),v3(1-a,1-a,1-a)));if(maxc(T)<1e-3f)return v3(0,0,0);}}}}
      else if(!c)st[sp++]=n->child[j];}
    if(!sp)return T;cur=st[--sp];}}

/* to a spot at distance l from p, but starting at q */
INL V seenTo(V q,V p,V wi,float l){if(l>INF*.5f)return seen(q,wi,0,INF);V d=sub(mad(p,wi,l),q);float k=len(d);return k<1e-9f?v3(1,1,1):seen(q,sc(d,1/k),0,k*.9995f);}
/* ---------------- render settings ---------------- */
static struct{V o,r,u,f;float tx,ty,lens,focus;i32 w,h,maxb,film,see;float clampD,clampI;float gY,gOn;i32 seed;float fog,aa,e0;}K;
EXP(set_cam) void set_cam(float ox,float oy,float oz,float rx,float ry,float rz,float ux,float uy,float uz,float fx,float fy,float fz,float tx,float ty,float lens,float focus,i32 w,i32 h){K.o=v3(ox,oy,oz);K.r=v3(rx,ry,rz);K.u=v3(ux,uy,uz);K.f=v3(fx,fy,fz);K.tx=tx;K.ty=ty;K.lens=lens;K.focus=focus;K.w=w;K.h=h;}
/* film: rays that see nothing leave the picture clear; see: clear glass does too */
EXP(set_opts) void set_opts(i32 maxb,i32 see,float clampD,float clampI,float gOn,float gY,i32 seed,float fog,float aa){K.maxb=maxb;K.see=see;K.clampD=clampD;K.clampI=clampI;K.gOn=gOn;K.gY=gY;K.seed=seed;K.fog=fog;K.aa=aa;
  float e=E.irr+PI*(lum(v3(E.amb[0],E.amb[1],E.amb[2]))+lum(v3(E.sky[0],E.sky[1],E.sky[2])));for(u32 i=0;i<nLt;i++)if(LT[i].type==0)e+=lum(v3(LT[i].c[0],LT[i].c[1],LT[i].c[2]))*fmax_(0,-LT[i].d[1]);K.e0=fmax_(e,.05f);} /* about the light on open ground */

/* lamps: 0 sun, 1 point, 2 spot. All have a size, so shadows are soft and they show up in reflections */
INL float window_(float d2,float cut){if(cut<=0)return 1;float q=d2/(cut*cut),k=1-q*q;return k<=0?0:k*k;}
static float spotF(const Light*l,V dirFrom){float c=dot(dirFrom,v3(l->d[0],l->d[1],l->d[2]));float t=clamp((c-l->cosO)/fmax_(l->cosI-l->cosO,1e-5f),0,1);return t*t*(3-2*t);}
/* how much a lamp may add here, for choosing between them */
static float lampW(const Light*l,V p){float c=lum(v3(l->c[0],l->c[1],l->c[2]));if(l->type==0)return c;V d=sub(v3(l->p[0],l->p[1],l->p[2]),p);float d2=fmax_(dot(d,d),fmax_(l->rad*l->rad,1e-4f));float w=c/d2*window_(d2,l->cut);if(l->type==2)w*=spotF(l,sc(norm(d),-1))+1e-4f;return w;}
INL float glowW(V p){V d=sub(G.c,p);return G.n?G.pow/(4*PI*fmax_(dot(d,d),fmax_(G.r2,1e-6f)))*2:0;}
typedef struct{int all;float tot,env,glow;V p;}Pick; /* how the light at the last spot was chosen */
static void pickAt(V p,int all,Pick*k){k->all=all&&nLt<=6;k->p=p;k->env=E.on?E.irr:0;k->glow=glowW(p);k->tot=k->env+k->glow;for(u32 i=0;i<nLt;i++)k->tot+=lampW(&LT[i],p);}
INL float pickP(const Pick*k,float w){return k->all?1:k->tot>0?w/k->tot:0;}
/* direction to a point on a lamp seen from p; the light it sends (before the surface) and the chance of that direction */
static int lampSample(const Light*l,V p,float a,float b,V*wi,float*dist,V*Li,float*pdf){
  V c=v3(l->c[0],l->c[1],l->c[2]);float s,co;sincos_(2*PI*a,&s,&co);
  if(l->type==0){V d=v3(-l->d[0],-l->d[1],-l->d[2]),t,q;frame(d,&t,&q);float cm=fsqrt(fmax_(0,1-l->rad*l->rad)),om=1-cm;if(om<1e-9f)om=l->rad*l->rad*.5f;float z=1-b*om,r=fsqrt(fmax_(0,(1-z)*(1+z)));*wi=norm(add(add(sc(t,r*co),sc(q,r*s)),sc(d,z)));*dist=INF;*pdf=1/(2*PI*om);*Li=sc(c,*pdf);return 1;}
  V d=sub(v3(l->p[0],l->p[1],l->p[2]),p);float d2=dot(d,d),r=l->rad;if(d2<=r*r*1.0001f)return 0;float w=window_(d2,l->cut);if(l->type==2)w*=spotF(l,sc(norm(d),-1));if(w<=0)return 0;
  float dl=fsqrt(d2),sm2=r*r/d2,om=sm2<1e-4f?sm2*.5f*(1+sm2*.25f):1-fsqrt(1-sm2);V n=sc(d,1/dl),t,q;frame(n,&t,&q);float z=1-b*om,sn=fsqrt(fmax_(0,(1-z)*(1+z)));*wi=norm(add(add(sc(t,sn*co),sc(q,sn*s)),sc(n,z)));
  *dist=dl*z-fsqrt(fmax_(0,r*r-d2*sn*sn));*pdf=1/(2*PI*om);*Li=sc(c,w/(PI*r*r));return 1;}
/* a ray meets a lamp: what it shows, and the chance the lamp would have picked it */
static int lampHit(const Light*l,V o,V d,float tmax,float*t,V*Li,float*pdf){
  V c=v3(l->c[0],l->c[1],l->c[2]);if(l->type==0){float cm=fsqrt(fmax_(0,1-l->rad*l->rad)),om=1-cm;if(om<1e-9f)om=l->rad*l->rad*.5f;V q=v3(-l->d[0],-l->d[1],-l->d[2]);V x=cross(q,d);if(tmax<INF*.5f||dot(q,d)<=0||dot(x,x)>l->rad*l->rad)return 0;*t=INF;*pdf=1/(2*PI*om);*Li=sc(c,*pdf);return 1;}
  V q=sub(v3(l->p[0],l->p[1],l->p[2]),o);float b=dot(q,d),d2=dot(q,q),r=l->rad;if(b<=0||d2<=r*r)return 0;V x=sub(q,sc(d,b));float h=r*r-dot(x,x);if(h<=0)return 0;float tt=b-fsqrt(h);if(tt>=tmax)return 0;float w=window_(d2,l->cut);if(l->type==2)w*=spotF(l,sc(norm(q),-1));if(w<=0)return 0;
  float sm2=r*r/d2,om=sm2<1e-4f?sm2*.5f*(1+sm2*.25f):1-fsqrt(1-sm2);*t=tt;*pdf=1/(2*PI*om);*Li=sc(c,w/(PI*r*r));return 1;}
INL float pw(float a,float b){float x=a*a,y=b*b;return x+y>0?x/(x+y):0;}
INL float bal(float a,float b){return a+b>0?a/(a+b):0;}
INL V clampV(V c,float m){float x=maxc(c);if(!(x<1e30f))return v3(0,0,0);return m>0&&x>m?sc(c,m/x):c;}
static V lampOne(const Surf*s,V o,const Light*l,float sel,float a,float b){
  V wi,Li;float t,pl,pb;if(!(sel>0)||!lampSample(l,s->p,a,b,&wi,&t,&Li,&pl)||dot(wi,s->ng)<=0)return v3(0,0,0);V f=eval(s,o,local(s,wi),&pb);if(maxc(f)<=0)return f;V c=sc(mul(f,Li),pw(pl*sel,pb)/(pl*sel));if(maxc(c)<=1e-7f)return v3(0,0,0);if(l->shadow>0)c=mul(c,seenTo(s->q,s->p,wi,t));return c;}
static V envOne(const Surf*s,V o,float sel,float a,float b){
  float pe,pb;V wi=envSample(a,b,&pe);if(!(pe*sel>0)||dot(wi,s->ng)<=0)return v3(0,0,0);V f=eval(s,o,local(s,wi),&pb);if(maxc(f)<=0)return f;V c=sc(mul(f,envTex(wi)),bal(pe*sel,pb)/(pe*sel));if(maxc(c)<=1e-7f)return v3(0,0,0);return mul(c,seen(s->q,wi,0,INF));}
static V glowOne(const Surf*s,V o,float sel,float a,float b,float c){
  if(!(sel>0))return v3(0,0,0);i32 k=find(G.cdf,G.n,c),i=G.tri[k];if(i==s->tri)return v3(0,0,0);float q=fsqrt(a),u=1-q,v=b*q;const float*p=P+i*9;float w=1-u-v;V x=v3(p[0]*w+p[3]*u+p[6]*v,p[1]*w+p[4]*u+p[7]*v,p[2]*w+p[5]*u+p[8]*v),d=sub(x,s->p);float d2=dot(d,d);if(d2<1e-12f)return v3(0,0,0);float l=fsqrt(d2);V wi=sc(d,1/l);if(dot(wi,s->ng)<=0)return v3(0,0,0);
  V n=norm(cross(v3(p[3]-p[0],p[4]-p[1],p[5]-p[2]),v3(p[6]-p[0],p[7]-p[1],p[8]-p[2])));float cs=fabs_(dot(n,wi));if(cs<1e-5f)return v3(0,0,0);float pl=glowPdfA(i)*d2/cs*sel,pb;if(!(pl>0))return v3(0,0,0);V f=eval(s,o,local(s,wi),&pb);if(maxc(f)<=0)return f;
  const Mat*m=&M[MT[i]];V e=v3(m->emis[0],m->emis[1],m->emis[2]);if(m->tEmis>=0&&UV){const float*z=UV+i*6;float t[4];tex((int)m->tEmis,z[0]*w+z[2]*u+z[4]*v,z[1]*w+z[3]*u+z[5]*v,t);e=mul(e,v3(t[0],t[1],t[2]));}
  float cv=cover(m,(u32)m->flags,i,u,v,l);V r=sc(mul(f,e),pw(pl,pb)/pl*cv);if(maxc(r)<=1e-7f)return v3(0,0,0);return mul(r,seenTo(s->q,s->p,wi,l));}
static V direct(const Surf*s,V o,const Pick*k,R*r){
  V L=v3(0,0,0);float a,b;
  if(k->all){for(u32 i=0;i<nLt;i++){rnd2(r,&a,&b);L=add(L,lampOne(s,o,&LT[i],1,a,b));}if(E.on){rnd2(r,&a,&b);L=add(L,envOne(s,o,1,a,b));}if(G.n){rnd2(r,&a,&b);L=add(L,glowOne(s,o,1,a,b,rnd1(r)));}return L;}
  if(!(k->tot>0))return L;float u=rnd1(r)*k->tot;rnd2(r,&a,&b);if(k->env>0){if(u<k->env)return envOne(s,o,k->env/k->tot,a,b);u-=k->env;}if(k->glow>0){if(u<k->glow)return glowOne(s,o,k->glow/k->tot,a,b,rnd1(r));u-=k->glow;}
  for(u32 i=0;i<nLt;i++){float w=lampW(&LT[i],s->p);if(u<w||i+1==nLt)return lampOne(s,o,&LT[i],w/k->tot,a,b);u-=w;}return L;}

/* the invisible ground: how much of the light that would fall here does */
static void ground(V p,R*r,float*A,float*B){
  V n=v3(0,p.y<=K.o.y?1.f:-1.f,0),q=offs(p,n);float a,b;for(u32 i=0;i<nLt&&i<12;i++){const Light*l=&LT[i];V wi,Li;float t,pl;rnd2(r,&a,&b);if(!lampSample(l,p,a,b,&wi,&t,&Li,&pl))continue;float c=dot(wi,n);if(c<=0)continue;float e=lum(Li)*c/pl;*A+=e;*B+=l->shadow>0?e*lum(seenTo(q,p,wi,t)):e;}
  /* sky: bright spots aimed at, the rest over the half sphere, weighted together */
  {rnd2(r,&a,&b);float s,c;sincos_(2*PI*a,&s,&c);float z=fsqrt(1-b),e=fsqrt(b);V wi=v3(e*c,z*n.y,e*s);float pb=z/PI,pe=envPdf(wi),L=lum(envL(wi))*z*bal(pb,pe)/fmax_(pb,1e-6f);*A+=L;*B+=L*lum(seen(q,wi,0,INF));}
  if(E.on){rnd2(r,&a,&b);float pe;V wi=envSample(a,b,&pe);float c=dot(wi,n);if(c>0&&pe>0){float L=lum(envL(wi))*c*bal(pe,c/PI)/pe;*A+=L;*B+=L*lum(seen(q,wi,0,INF));}}
}
/* one path. o: color 3, alpha, second half color 3, albedo 3, normal 3, depth, light on the ground 2, its second half 2, fog, coverage (glass counts, alpha does not), second half of four measures of the surface: brightness of its color, direction, distance, coverage; second half of alpha; for how many samples the surface was noted, and its second half */
#define STRIDE 27
static void path(i32 px,i32 py,u32 sn,float*out){
  R r;r.seed=hash((u32)px*0x1f123bb5u^hash((u32)py*0x5a2c4e1du+(u32)K.seed*0x27d4eb2du));r.i=sn;r.dim=0;float a,b;rnd2(&r,&a,&b);
  /* tent filter: soft edges without jaggies */
  float fx=a<.5f?fsqrt(2*a)-1:1-fsqrt(2-2*a),fy=b<.5f?fsqrt(2*b)-1:1-fsqrt(2-2*b);float x=(((float)px+.5f+fx*K.aa)/(float)K.w*2-1)*K.tx,y=(1-((float)py+.5f+fy*K.aa)/(float)K.h*2)*K.ty;V d=norm(add(add(sc(K.r,x),sc(K.u,y)),K.f)),o=K.o;rnd2(&r,&a,&b);
  if(K.lens>0){float s,c,q=fsqrt(a)*K.lens;sincos_(2*PI*b,&s,&c);V foc=mad(o,d,K.focus/fmax_(dot(d,K.f),1e-4f));o=add(o,add(sc(K.r,q*c),sc(K.u,q*s)));d=norm(sub(foc,o));}
  V T=v3(1,1,1),A=v3(0,0,0),L=v3(0,0,0),falb=v3(1,1,1),fn=v3(0,0,0);float alpha=1,cov=1,pdf=0,fd=0,fog=0;float fw=1;int cam=1/* only straight through so far */,spec=1,feat=1,dif=0,thru=0,skip=0,ended=0;Pick pk;pk.all=1;pk.tot=0;pk.env=pk.glow=0;pk.p=o;i32 last=-1;
  float gA=0,gB=0;int gHit=0,airs=0;float dist0=0,air=0;u32 d0=8;
  for(int dep=0;dep<=K.maxb;){
    Hit h;r.dim=d0+(u32)(dep*16+skip*2);int hit=trace(o,d,0,INF,&h);
    if((cam||(K.see&&spec&&thru))&&K.gOn>0&&!gHit&&fabs_(d.y)>1e-6f){float t=(K.gY-o.y)/d.y;if(t>1e-4f&&t<h.t&&t<4000){gHit=1;V p=mad(o,d,t);p.y=K.gY;R q=r;q.dim=5000;ground(p,&q,&gA,&gB);}}
    /* lamps are not in the picture themselves, but show in reflections and light what the ray leaves */
    if(!cam)for(u32 i=0;i<nLt;i++){float t,pl;V Li;if(!lampHit(&LT[i],o,d,hit?h.t:INF,&t,&Li,&pl))continue;float w=pdf>0?pw(pdf,pl*pickP(&pk,lampW(&LT[i],pk.p))):1;if(pdf<=0&&dif)w=0;L=add(L,clampV(sc(mul(T,Li),w),dif?K.clampI:K.clampD));}
    if(!hit){
      if(cam){alpha=air<1?air:1;cov=air>0?1:0;break;}
      if(K.see&&spec&&thru){alpha=1-clamp(lum(T),0,1);if(feat){falb=v3(1,1,1);feat=0;}ended=1;break;}
      V e=envTex(d);float w=1;if(pdf>0&&E.on)w=bal(pdf,envPdf(d)*pickP(&pk,pk.env));L=add(L,clampV(add(sc(mul(T,e),w),mul(A,ambL(d))),dif?K.clampI:K.clampD));if(feat){falb=clampV(T,1);feat=0;}break;}
    const Mat*m=&M[MT[h.tri]];u32 fl=(u32)m->flags;
    if(fl&F_ADD){float c=cover(m,fl,h.tri,h.u,h.v,dist0+h.t);if(c>0&&!dif){float q=c/fmax_(m->opacity,1e-4f),g=m->nsx>1?1+(m->nsx-1)*q*q:m->nsx;V e=sc(mul(T,v3(m->emis[0],m->emis[1],m->emis[2])),c*g);L=add(L,e);if(cam)air+=maxc(e);}
      V p=mad(o,d,h.t);const float*q=P+h.tri*9;V g=norm(cross(v3(q[3]-q[0],q[4]-q[1],q[5]-q[2]),v3(q[6]-q[0],q[7]-q[1],q[8]-q[2])));o=offs(p,dot(g,d)>0?g:sc(g,-1));dist0+=h.t;if(++airs>600)break;continue;}
    if(fl&F_SEE){float c=cover(m,fl,h.tri,h.u,h.v,dist0+h.t);if(c<1&&(c<=0||rnd1(&r)>=c)){ /* goes on behind */
        V p=mad(o,d,h.t);const float*q=P+h.tri*9;V g=norm(cross(v3(q[3]-q[0],q[4]-q[1],q[5]-q[2]),v3(q[6]-q[0],q[7]-q[1],q[8]-q[2])));o=offs(p,dot(g,d)>0?g:sc(g,-1));dist0+=h.t;if(++skip>200)break;continue;}}
    Surf s;fetch(&h,d,&s,dif);V wo=local(&s,sc(d,-1));if(wo.z<=0)wo.z=1e-4f;
    if(cam&&K.fog>0){float q=K.fog*(dist0+h.t);fog=1-exp_(-q*q);}
    if(s.emis.x+s.emis.y+s.emis.z>0){float w=1;if(!cam&&pdf>0&&G.n&&m->alb>0){V z=mad(o,d,h.t);(void)z;float cs=fabs_(dot(s.ng,d));w=pw(pdf,glowPdfA(h.tri)*h.t*h.t/fmax_(cs,1e-5f)*pickP(&pk,pk.glow));}L=add(L,clampV(sc(mul(T,s.emis),w),dif?K.clampI:0));}
    if(fl&F_UNLIT){if(feat){falb=v3(1,1,1);fn=s.n;fd=dist0+h.t;feat=0;}break;}
    float g=s.trans*(1-s.metal);
    if(feat){int mirror=s.a<.02f&&(g>.5f||s.metal>.6f);if(!mirror||dep>=6){V al=add(s.dif,lerp(v3(.04f,.04f,.04f),s.base,s.metal));if(g>0)al=lerp(al,v3(1,1,1),g);falb=clampV(mul(T,al),1);fn=s.n;fd=dist0+h.t;feat=0;}else if(dep==0){fn=s.n;fd=dist0+h.t;}}
    if(dep>=K.maxb)break;
    if(m->trans<1||s.a>.004f||s.pc>0){pickAt(s.p,dep==0||spec,&pk);L=add(L,clampV(mul(T,direct(&s,wo,&pk,&r)),dif?K.clampI:K.clampD));}else{pickAt(s.p,1,&pk);}
    V wi,th,du;float np;int k=sample(&s,wo,&r,&wi,&th,&np,dif,&du);if(!k){ended=1;break;}
    /* what is noted about the surface follows the likelier way through glass; the few that take the other way would only be noise in it */
    if(feat&&g>.5f&&(k==2||s.pg>.3f)){float pr=s.pc+s.ps+s.pd+s.pg*glassF(&s,wo.z);if((k==2?1-pr:pr)<.5f){feat=0;fw=0;}}
    if(k==2&&dif){ /* seen from a dull surface, glass lets light straight on, as the shadow rays have it */
      T=mul(T,th);A=mul(A,th);o=offs(s.p,sc(s.ng,-1));dist0+=h.t;if(++skip>40)break;last=h.tri;continue;}
    A=mul(T,du);T=mul(T,th);if(k==2){thru=1;pdf=0;o=offs(s.p,sc(s.ng,-1));}else{thru=0;pdf=np;float ro=s.a;int dull=ro>.09f||s.pd>.5f;if(dull){dif=1;spec=0;}else if(!dif)spec=1;o=s.q;}
    d=wi;cam=0;dist0+=h.t;dep++;
    if(dep>2){float q=clamp(maxc(T)*1.3f,.05f,1);if(q<1){if(rnd1(&r)>=q){ended=1;break;}T=sc(T,1/q);A=sc(A,1/q);}}
  }
  (void)last;(void)ended;if(!(L.x<1e30f)||!(L.y<1e30f)||!(L.z<1e30f)||L.x!=L.x)L=v3(0,0,0);
  if(K.gOn>0&&!gHit&&(cov==0||alpha<1))gA=gB=K.e0; /* no ground in sight: no shadow either */
  if(cov==0)falb=v3(0,0,0);
  if(fw<=0){falb=v3(0,0,0);fn=v3(0,0,0);fd=0;}
  out[0]+=L.x;out[1]+=L.y;out[2]+=L.z;out[3]+=alpha;if(sn&1){out[4]+=L.x;out[5]+=L.y;out[6]+=L.z;}out[7]+=falb.x;out[8]+=falb.y;out[9]+=falb.z;out[10]+=fn.x;out[11]+=fn.y;out[12]+=fn.z;out[13]+=fd;out[14]+=gA;out[15]+=gB;if(sn&1){out[16]+=gA;out[17]+=gB;}out[18]+=fog;out[19]+=cov;if(sn&1){out[20]+=lum(falb);out[21]+=fn.x*.6f+fn.y*.64f+fn.z*.48f;out[22]+=fd;out[23]+=cov;out[24]+=alpha;out[26]+=fw;}out[25]+=fw;
}
/* samples s0…s1 of a tile, added up */
EXP(tile) void tile(i32 x0,i32 y0,i32 w,i32 h,u32 s0,u32 s1,u32 out){float*o=(float*)out;for(i32 i=0;i<w*h*STRIDE;i++)o[i]=0;for(i32 y=0;y<h;y++)for(i32 x=0;x<w;x++)for(u32 s=s0;s<s1;s++)path(x0+x,y0+y,s,o+(y*w+x)*STRIDE);}
EXP(ray_count) double ray_count(void){double r=(double)rays;rays=0;return r;}
/* for tests */
EXP(probe) i32 probe(float ox,float oy,float oz,float dx,float dy,float dz,u32 out){Hit h;int r=trace(v3(ox,oy,oz),norm(v3(dx,dy,dz)),0,INF,&h);float*o=(float*)out;o[0]=h.t;o[1]=h.u;o[2]=h.v;o[3]=(float)h.tri;return r;}
EXP(mathtest) float mathtest(i32 f,float a,float b){float s,c;switch(f){case 0:sincos_(a,&s,&c);return s;case 1:sincos_(a,&s,&c);return c;case 2:return atan2_(a,b);case 3:return exp_(a);case 4:return log_(a);default:return pow_(a,b);}}
EXP(set_min) void set_min(float a){minA=a;}
#include "denoise.c"

/* sums of samples to the means the noise filter works with; n samples, half of them in the second half */
EXP(means) void means(i32 px,u32 inp,u32 outp,float n){
  const float*a=(const float*)inp;float*z=(float*)outp;float hb=floor_(n*.5f),ha=n-hb,k1=1/n,ka=ha>0?1/ha:0,kb=hb>0?1/hb:ka;
  for(i32 i=0;i<px;i++,a+=STRIDE,z+=IN){float k=a[25]>0?1/a[25]:0,qa=a[25]-a[26],qb=a[26];qa=qa>0?1/qa:0;qb=qb>0?1/qb:0;if(!(qa>0)||!(qb>0))qa=qb=0;for(int c=0;c<3;c++){z[c]=(a[c]-a[4+c])*ka;z[3+c]=hb>0?a[4+c]*kb:z[c];z[6+c]=k>0?a[7+c]*k:1;z[9+c]=a[10+c]*k;}z[12]=a[13]*k;z[13]=a[19]*k1;
    float A=a[14]-a[16],B=a[15]-a[17];z[14]=A>0?B/A:1;z[15]=a[16]>0?a[17]/a[16]:z[14];if(!(A>0))z[14]=z[15];
    float la=.2126f*a[7]+.7152f*a[8]+.0722f*a[9],nn=.6f*a[10]+.64f*a[11]+.48f*a[12];z[16]=((la-a[20])*qa-a[20]*qb)*.5f;z[17]=((nn-a[21])*qa-a[21]*qb)*.5f;z[18]=((a[13]-a[22])*qa-a[22]*qb)*.5f;z[19]=((a[19]-a[23])*ka-a[23]*kb)*.5f;
    float ca=a[19]-a[23],cb=a[23];z[20]=ca>0?(a[3]-a[24])/ca:cb>0?a[24]/cb:1;z[21]=cb>0?a[24]/cb:z[20];z[22]=a[19]>0?a[18]/a[19]:0;}}
