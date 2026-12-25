/* Content-aware scaling: finds the least noticeable paths from top to bottom, one after the other, and notes in which order they go.
   "Forward energy": what counts is the new edge that appears when the path is taken out (Rubinstein, Shamir, Avidan 2008). */
#include <wasm_simd128.h>
#define EX __attribute__((visibility("default")))
typedef float f32;typedef v128_t V;
extern unsigned char __heap_base;
EX unsigned heap(void){return (unsigned)&__heap_base;}
#define L(p) wasm_v128_load(p)
#define AB(a,b) wasm_f32x4_abs(wasm_f32x4_sub(a,b))
static inline f32 ab(f32 a){return a<0?-a:a;}
static inline f32 mn(f32 a,f32 b){return a<b?a:b;}
// I: brightness, P: what a pixel costs by itself, X: where a pixel was at first, M: work area, O: order (0 = never) for every pixel; all with W per row
EX void carve(f32*I,f32*P,unsigned short*X,f32*M,unsigned short*O,int W,int h,int from,int to){
  for(int s=from;s<to;s++){int w=W-s;f32*m0=M;for(int x=0;x<w;x++)m0[x]=P[x]+ab(I[x+1<w?x+1:x]-I[x?x-1:x]);
    for(int y=1;y<h;y++){const f32*u=I+(long)(y-1)*W,*c=I+(long)y*W,*p=P+(long)y*W,*q=M+(long)(y-1)*W;f32*m=M+(long)y*W;
      {f32 cu=ab(c[1]-c[0]),cr=cu+ab(u[0]-c[1]);m[0]=p[0]+mn(q[0]+cu,q[1]+cr);}
      int x=1;for(;x+4<=w-1;x+=4){V l=L(c+x-1),r=L(c+x+1),up=L(u+x),cu=AB(r,l),a=wasm_f32x4_add(L(q+x-1),AB(up,l)),b=L(q+x),d=wasm_f32x4_add(L(q+x+1),AB(up,r));wasm_v128_store(m+x,wasm_f32x4_add(wasm_f32x4_add(L(p+x),cu),wasm_f32x4_pmin(b,wasm_f32x4_pmin(a,d))));}
      for(;x<w-1;x++){f32 cu=ab(c[x+1]-c[x-1]);m[x]=p[x]+cu+mn(q[x],mn(q[x-1]+ab(u[x]-c[x-1]),q[x+1]+ab(u[x]-c[x+1])));}
      if(w>1){f32 cu=ab(c[w-1]-c[w-2]),cl=cu+ab(u[w-1]-c[w-2]);m[w-1]=p[w-1]+mn(q[w-1]+cu,q[w-2]+cl);}}
    int k=0;const f32*e=M+(long)(h-1)*W;for(int x=1;x<w;x++)if(e[x]<e[k])k=x;
    for(int y=h-1;y>=0;y--){f32*c=I+(long)y*W,*p=P+(long)y*W;unsigned short*z=X+(long)y*W;int nk=k;
      if(y){const f32*q=M+(long)(y-1)*W,*u=c-W;f32 b=q[k],l=k?q[k-1]+ab(u[k]-c[k-1]):1e30f,r=k<w-1?q[k+1]+ab(u[k]-c[k+1]):1e30f;if(l<b&&l<=r)nk=k-1;else if(r<b)nk=k+1;}
      O[(long)y*W+z[k]]=(unsigned short)(s+1);
      __builtin_memmove(c+k,c+k+1,(w-1-k)*4);__builtin_memmove(p+k,p+k+1,(w-1-k)*4);__builtin_memmove(z+k,z+k+1,(w-1-k)*2);k=nk;}
  }}
