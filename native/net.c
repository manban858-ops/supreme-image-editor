/* A small neural network engine for the browser: 3x3 and 1x1 convolutions, depthwise ones, pooling, resizing.
   Tensors are stored row by row, and in every row channel by channel: [h][c][w]. Weights come in groups of 4 output channels. */
#include <wasm_simd128.h>
#define EX __attribute__((visibility("default")))
typedef float f32;typedef v128_t V;
extern unsigned char __heap_base;
EX unsigned heap(void){return (unsigned)&__heap_base;}
#define L(p) wasm_v128_load(p)
#define SP(p) wasm_v128_load32_splat(p)
#define ST(p,v) wasm_v128_store(p,v)
#ifdef __wasm_relaxed_simd__
#define MA(a,x,y) a=__builtin_wasm_relaxed_madd_f32x4(x,y,a)
#else
#define MA(a,x,y) a=wasm_f32x4_add(a,wasm_f32x4_mul(x,y))
#endif
static inline V fin(V v,int act,V sl){V z=wasm_f32x4_splat(0);if(act==1)return wasm_f32x4_pmax(z,v);if(act==2)return wasm_f32x4_pmin(wasm_f32x4_splat(6),wasm_f32x4_pmax(z,v));
  if(act==3){V n=wasm_f32x4_mul(v,sl);return wasm_v128_bitselect(n,v,wasm_f32x4_lt(v,z));}return v;}
static void cp(f32*d,const f32*s,int n){int i=0;for(;i+4<=n;i+=4)ST(d+i,L(s+i));for(;i<n;i++)d[i]=s[i];}
static void z0(f32*d,int n){int i=0;V z=wasm_f32x4_splat(0);for(;i+4<=n;i+=4)ST(d+i,z);for(;i<n;i++)d[i]=0;}
// the picture with d empty pixels all around, in S
static void pad(const f32*in,f32*S,int c,int h,int w,int pt,int pl,int ph,int pw){for(int y=0;y<ph;y++){f32*r=S+(long)y*c*pw;int q=y-pt;if(q<0||q>=h){z0(r,c*pw);continue;}const f32*s=in+(long)q*c*w;for(int i=0;i<c;i++){z0(r,pl);cp(r+pl,s,w);z0(r+pl+w,pw-pl-w);r+=pw;s+=w;}}}
EX void conv3(const f32*in,f32*out,int ic,int oc,int h,int w,int d,const f32*W,const f32*B,int act,const f32*P,f32*S){
  int pw=w+2*d,ph=h+2*d;pad(in,S,ic,h,w,d,d,ph,pw);int rs=ic*pw*d;V z=wasm_f32x4_splat(0);
  for(int y=0;y<h;y++){const f32*R=S+(long)y*ic*pw;f32*O=out+(long)y*oc*w;
    for(int x=0;x<w;x+=4){int X=x+4<=w?x:w-4;const f32*k=W;
      for(int o=0;o<oc;o+=4){V a0=SP(B+o),a1=SP(B+o+1),a2=SP(B+o+2),a3=SP(B+o+3);const f32*s=R+X;
        for(int i=0;i<ic;i++,s+=pw){const f32*r1=s+rs,*r2=r1+rs;V v;
#define K(p) v=L(p);MA(a0,v,SP(k));MA(a1,v,SP(k+1));MA(a2,v,SP(k+2));MA(a3,v,SP(k+3));k+=4;
          K(s)K(s+d)K(s+2*d)K(r1)K(r1+d)K(r1+2*d)K(r2)K(r2+d)K(r2+2*d)
        }
        a0=fin(a0,act,act==3?SP(P+o):z);a1=fin(a1,act,act==3?SP(P+o+1):z);a2=fin(a2,act,act==3?SP(P+o+2):z);a3=fin(a3,act,act==3?SP(P+o+3):z);
        int n=oc-o;f32*q=O+o*w+X;ST(q,a0);if(n>1)ST(q+w,a1);if(n>2)ST(q+2*w,a2);if(n>3)ST(q+3*w,a3);}
    }}}
EX void conv1(const f32*in,f32*out,int ic,int oc,int h,int w,const f32*W,const f32*B,int act,const f32*P){V z=wasm_f32x4_splat(0);
  for(int y=0;y<h;y++){const f32*R=in+(long)y*ic*w;f32*O=out+(long)y*oc*w;
    for(int x=0;x<w;x+=4){int X=x+4<=w?x:w-4;const f32*k=W;
      for(int o=0;o<oc;o+=4){V a0=SP(B+o),a1=SP(B+o+1),a2=SP(B+o+2),a3=SP(B+o+3),v;const f32*s=R+X;for(int i=0;i<ic;i++,s+=w){K(s)}
        a0=fin(a0,act,act==3?SP(P+o):z);a1=fin(a1,act,act==3?SP(P+o+1):z);a2=fin(a2,act,act==3?SP(P+o+2):z);a3=fin(a3,act,act==3?SP(P+o+3):z);
        int n=oc-o;f32*q=O+o*w+X;ST(q,a0);if(n>1)ST(q+w,a1);if(n>2)ST(q+2*w,a2);if(n>3)ST(q+3*w,a3);}
    }}}
static inline f32 f1(f32 v,int act){if(act==1)return v>0?v:0;if(act==2)return v<0?0:v>6?6:v;return v;}
// any size and step, plain; W: [oc][ic][k][k]
EX void convg(const f32*in,f32*out,int ic,int oc,int h,int w,int k,int s,int pt,int pl,int oh,int ow,const f32*W,const f32*B,int act,f32*S){int pw=w+2*k,ph=h+2*k;pad(in,S,ic,h,w,pt,pl,ph,pw);
  for(int y=0;y<oh;y++)for(int o=0;o<oc;o++){f32*O=out+((long)y*oc+o)*ow;for(int x=0;x<ow;x++)O[x]=B[o];
    for(int i=0;i<ic;i++)for(int ky=0;ky<k;ky++){const f32*r=S+((long)(y*s+ky)*ic+i)*pw;for(int kx=0;kx<k;kx++){f32 c=W[((o*ic+i)*k+ky)*k+kx];const f32*q=r+kx;for(int x=0;x<ow;x++)O[x]+=c*q[x*s];}}
    for(int x=0;x<ow;x++)O[x]=f1(O[x],act);}}
// every channel by itself; W: [c][k][k]
EX void convd(const f32*in,f32*out,int c,int h,int w,int k,int s,int pt,int pl,int oh,int ow,const f32*W,const f32*B,int act,f32*S){int pw=w+2*k,ph=h+2*k;pad(in,S,c,h,w,pt,pl,ph,pw);V z=wasm_f32x4_splat(0);
  for(int y=0;y<oh;y++)for(int o=0;o<c;o++){f32*O=out+((long)y*c+o)*ow;const f32*w0=W+o*k*k,*r=S+((long)(y*s)*c+o)*pw;int x=0,rs=c*pw;
    if(s==1)for(;x+4<=ow;x+=4){V a=SP(B+o);for(int ky=0;ky<k;ky++)for(int kx=0;kx<k;kx++)MA(a,L(r+ky*rs+kx+x),SP(w0+ky*k+kx));ST(O+x,fin(a,act,z));}
    else for(;x+4<=ow;x+=4){V a=SP(B+o);for(int ky=0;ky<k;ky++)for(int kx=0;kx<k;kx++){const f32*q=r+ky*rs+kx+x*2;MA(a,wasm_i32x4_shuffle(L(q),L(q+4),0,2,4,6),SP(w0+ky*k+kx));}ST(O+x,fin(a,act,z));}
    for(;x<ow;x++){f32 a=B[o];for(int ky=0;ky<k;ky++)for(int kx=0;kx<k;kx++)a+=r[ky*rs+kx+x*s]*w0[ky*k+kx];O[x]=f1(a,act);}}}
EX void pool2(const f32*in,f32*out,int c,int h,int w){int oh=(h+1)/2,ow=(w+1)/2;for(int y=0;y<oh;y++){const f32*a=in+(long)(2*y)*c*w,*b=2*y+1<h?a+(long)c*w:a;f32*o=out+(long)y*c*ow;for(int i=0;i<c;i++,a+=w,b+=w,o+=ow){int x=0;for(;2*x+8<=w;x+=4){V p=wasm_f32x4_pmax(L(a+2*x),L(b+2*x)),q=wasm_f32x4_pmax(L(a+2*x+4),L(b+2*x+4));ST(o+x,wasm_f32x4_pmax(wasm_i32x4_shuffle(p,q,0,2,4,6),wasm_i32x4_shuffle(p,q,1,3,5,7)));}
  for(;x<ow;x++){f32 m=a[2*x]>b[2*x]?a[2*x]:b[2*x];if(2*x+1<w){if(a[2*x+1]>m)m=a[2*x+1];if(b[2*x+1]>m)m=b[2*x+1];}o[x]=m;}}}}
// bilinear; mode 0: half-pixel centres, 1: corners meet
EX void resize(const f32*in,f32*out,int c,int h,int w,int oh,int ow,int mode,f32*T){int*xi=(int*)T;f32*xf=T+ow;for(int x=0;x<ow;x++){f32 q=mode==2?x*(f32)w/ow:mode?(ow>1?x*(f32)(w-1)/(ow-1):0):(x+.5f)*w/ow-.5f;if(q<0)q=0;int i=(int)q;if(i>w-1)i=w-1;xi[x]=i;xf[x]=i<w-1?q-i:0;}
  for(int y=0;y<oh;y++){f32 q=mode==2?y*(f32)h/oh:mode?(oh>1?y*(f32)(h-1)/(oh-1):0):(y+.5f)*h/oh-.5f;if(q<0)q=0;int j=(int)q;if(j>h-1)j=h-1;f32 fy=j<h-1?q-j:0;const f32*a=in+(long)j*c*w,*b=j<h-1?a+(long)c*w:a;f32*o=out+(long)y*c*ow;
    for(int i=0;i<c;i++,a+=w,b+=w,o+=ow)for(int x=0;x<ow;x++){int k=xi[x],k1=k<w-1?k+1:k;f32 f=xf[x],p=a[k]+(a[k1]-a[k])*f,r=b[k]+(b[k1]-b[k])*f;o[x]=p+(r-p)*fy;}}}
EX void cat(const f32*in,f32*out,int c,int h,int w,int at,int all){for(int y=0;y<h;y++)cp(out+((long)y*all+at)*w,in+(long)y*c*w,c*w);}
EX void add(const f32*a,const f32*b,f32*o,int n,int act){int i=0;V z=wasm_f32x4_splat(0);for(;i+4<=n;i+=4)ST(o+i,fin(wasm_f32x4_add(L(a+i),L(b+i)),act,z));for(;i<n;i++)o[i]=f1(a[i]+b[i],act);}
EX void half(const unsigned short*s,f32*d,int n){ // 16-bit floats, from the end so both may start at the same place
  for(int i=n-1;i>=0;i--){unsigned v=s[i],e=(v>>10)&31,m=v&1023,r;if(e==0){f32 q=m*5.9604644775390625e-8f;d[i]=v&0x8000?-q:q;continue;}r=((v&0x8000)<<16)|((e+112)<<23)|(m<<13);((unsigned*)d)[i]=r;}}
EX void byte(const signed char*s,f32*d,int n,f32 k){for(int i=n-1;i>=0;i--)d[i]=s[i]*k;}
