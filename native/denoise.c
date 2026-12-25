/* Cleans the noise that is left (included by pt.c). Patches of the picture are compared with their neighborhood (non-local means);
   what the two halves of the samples disagree about is noise and does not count, and color, direction and distance of the surfaces keep edges sharp.
   Works on one tile with a margin around it. */
INL float w8(float x){float t=1-x*.125f;t=t<0?0:t;t*=t;t*=t;return t*t;} /* about exp(-x) */
static void box(const float*restrict s,float*restrict d,float*restrict tmp,i32 w,i32 h,i32 r){
  float k=1/(float)(2*r+1);for(i32 y=0;y<h;y++){const float*a=s+y*w;float*t=tmp+y*w;for(i32 x=0;x<w;x++)t[x]=0;for(i32 q=-r;q<=r;q++){i32 x0=q<0?-q:0,x1=q>0?w-q:w;for(i32 x=x0;x<x1;x++)t[x]+=a[x+q];for(i32 x=0;x<x0;x++)t[x]+=a[x];for(i32 x=x1;x<w;x++)t[x]+=a[x];}}
  for(i32 y=0;y<h;y++){float*o=d+y*w;for(i32 x=0;x<w;x++)o[x]=0;for(i32 q=-r;q<=r;q++){i32 z=y+q;z=z<0?-z:z;z=z>=h?2*h-2-z:z;z=z<0?0:z;const float*t=tmp+z*w;for(i32 x=0;x<w;x++)o[x]+=t[x];}for(i32 x=0;x<w;x++)o[x]*=k*k;}}
static i32 step2=2;static float K1=.5f,K2=.35f,VS=30;EXP(clean_tune) void clean_tune(i32 a,float b,float c,float d){step2=a;K1=b;K2=c;VS=d;}
#define IN 23
#define CH 5 /* color (without the color of the surface), the shadow on the ground, how solid (glass lets the background through) */
#define FT 8 /* albedo 3, normal 3, distance, coverage */
/* in: per pixel color A 3, color B 3, albedo 3, normal 3, distance, coverage, ground A, ground B  (means), half the difference between the two halves for albedo, normal, distance and coverage, how solid the surface is A, B, fog = 23 floats
   out: color 3, ground, coverage, how solid */
EXP(clean) i32 clean(i32 w,i32 h,u32 inp,u32 outp,float strength,i32 rad){
  const float*in=(const float*)inp;float*out=(float*)outp;i32 n=w*h;u32 keep=mark();
#define ARR(name,c) float*name=(float*)alloc((u32)(n*(c)*4));if(!name){release(keep);return 0;}
  ARR(lin,CH)ARR(tm,CH)ARR(var,CH)ARR(ft,FT)ARR(alb,3)ARR(D,1)ARR(D2,1)ARR(tmp,1)ARR(acc,CH)ARR(W,1)ARR(aa,4)ARR(fg,FT)ARR(fv,4)
  float zs=1e-6f;for(i32 i=0;i<n;i++)zs=fmax_(zs,in[i*IN+12]);
  /* a bright speck that only one half of the samples has is an accident: it is brought down to its neighbors */
  ARR(fix,2)for(int q=0;q<2;q++)for(i32 y=0;y<h;y++)for(i32 x=0;x<w;x++){i32 i=y*w+x;const float*p=in+i*IN;float a=lum(v3(p[q*3],p[q*3+1],p[q*3+2])),b=lum(v3(p[3-q*3],p[4-q*3],p[5-q*3])),m1=0,m2=0;
    for(i32 v=-1;v<=1;v++)for(i32 u=-1;u<=1;u++){i32 X=x+u,Y=y+v;if((!u&&!v)||X<0||Y<0||X>=w||Y>=h)continue;const float*z=in+(Y*w+X)*IN;float l=lum(v3(z[q*3],z[q*3+1],z[q*3+2]));if(l>m1){m2=m1;m1=l;}else if(l>m2)m2=l;}
    float lim=fmax_(m2,b*2)*1.1f+1e-4f;fix[q*n+i]=a>lim?lim/a:1;}
  for(i32 i=0;i<n;i++){const float*p=in+i*IN;for(int c=0;c<3;c++){ft[c*n+i]=p[6+c];ft[(3+c)*n+i]=p[9+c]*.5f;}ft[6*n+i]=p[12]/zs;ft[7*n+i]=p[13];fv[i]=p[16]*p[16];fv[n+i]=p[17]*p[17]*.25f;fv[2*n+i]=p[18]*p[18]/(zs*zs);fv[3*n+i]=p[19]*p[19];}
  /* the odd one out: a single spot whose surface was noted wrongly takes the value of its neighbors */
  for(int c=0;c<FT;c++){float*f=ft+c*n;const float*q=fv+(c<3?0:c<6?n:c<7?2*n:3*n);for(i32 i=0;i<n;i++)tmp[i]=f[i];for(i32 y=1;y<h-1;y++)for(i32 x=1;x<w-1;x++){i32 i=y*w+x;if(q[i]<1e-7f)continue;float a0=INF,a1=INF,b0=-INF,b1=-INF;for(i32 v=-1;v<=1;v++)for(i32 u=-1;u<=1;u++){if(!u&&!v)continue;float z=tmp[i+v*w+u];if(z<a0){a1=a0;a0=z;}else if(z<a1)a1=z;if(z>b0){b1=b0;b0=z;}else if(z>b1)b1=z;}f[i]=clamp(tmp[i],a1,b1);}}
  for(i32 i=0;i<n;i++){const float*p=in+i*IN;for(int c=0;c<3;c++){float a=fmax_(ft[c*n+i],.02f);alb[c*n+i]=a;float A=p[c]*fsqrt(fix[i])/a,B=p[3+c]*fsqrt(fix[n+i])/a;lin[c*n+i]=(A+B)*.5f;}
    float ma=fix[i]*fmax_(p[0]/alb[i],fmax_(p[1]/alb[n+i],p[2]/alb[2*n+i])),mb=fix[n+i]*fmax_(p[3]/alb[i],fmax_(p[4]/alb[n+i],p[5]/alb[2*n+i]));
    for(int c=0;c<3;c++){float A=p[c]*fix[i]/alb[c*n+i]/(1+ma),B=p[3+c]*fix[n+i]/alb[c*n+i]/(1+mb);tm[c*n+i]=(A+B)*.5f;float d=(A-B)*.5f;var[c*n+i]=d*d;}
    for(int c=0;c<2;c++){float A=p[c?20:14],B=p[c?21:15],d;lin[(3+c)*n+i]=(A+B)*.5f;if(!c){A=1-(1-A)*(1-p[13]*p[20]);B=1-(1-B)*(1-p[13]*p[21]);} /* a shadow behind something solid is not seen */ d=(A-B)*.5f;tm[(3+c)*n+i]=(A+B)*.5f;var[(3+c)*n+i]=d*d;}}
  for(int c=0;c<4;c++){box(fv+c*n,D,tmp,w,h,2);float*v=fv+c*n;for(i32 i=0;i<n;i++)v[i]=D[i];}
  /* two values say little about the noise of one pixel: the neighborhood is asked too */
  for(int c=0;c<CH;c++){box(var+c*n,D,tmp,w,h,3);float*v=var+c*n;for(i32 i=0;i<n;i++)v[i]=.15f*fmin_(v[i],4*D[i])+.85f*D[i]+(c>2?1e-4f:0);}
  /* how fast the features change on their own; slopes are no edges */
  for(int c=0;c<FT;c++){const float*f=ft+c*n;float*g=fg+c*n;for(i32 y=0;y<h;y++)for(i32 x=0;x<w;x++){i32 i=y*w+x;float gx=0,gy=0;if(x>0&&x<w-1){float a=f[i+1]-f[i],b=f[i]-f[i-1];gx=fmin_(fabs_(a),fabs_(b));}if(y>0&&y<h-1){float a=f[i+w]-f[i],b=f[i]-f[i-w];gy=fmin_(fabs_(a),fabs_(b));}g[i]=gx*gx+gy*gy;}}
  /* where the lens blurs, the color of the surface is noisy too: it gets a filter of its own, which only trusts colors as different as the noise explains */
  for(i32 i=0;i<n*4;i++)aa[i]=0;for(i32 i=0;i<n;i++)W[i]=0;
  for(i32 dy=-4;dy<=4;dy++)for(i32 dx=-4;dx<=4;dx++){if(dx<=-w||dx>=w||dy<=-h||dy>=h)continue;i32 x0=dx<0?-dx:0,x1=dx>0?w-dx:w,y0=dy<0?-dy:0,y1=dy>0?h-dy:h,o=dy*w+dx;for(i32 y=y0;y<y1;y++){float*restrict d=D+y*w;for(i32 x=x0;x<x1;x++)d[x]=0;
    for(int c=0;c<8;c++){const float*restrict a=ft+c*n+y*w,*restrict b=ft+c*n+y*w+o,*restrict va=fv+(c<3?0:c<6?n:c<7?2*n:3*n)+y*w,*restrict vb=fv+(c<3?0:c<6?n:c<7?2*n:3*n)+y*w+o;for(i32 x=x0;x<x1;x++){float q=a[x]-b[x],m=va[x]<vb[x]?va[x]:vb[x],e=(q*q-(va[x]+m))/(1e-6f+(va[x]+m)*1.2f);d[x]=d[x]>e?d[x]:e;}}
    float*restrict ww=W+y*w;for(i32 x=x0;x<x1;x++){d[x]=w8(d[x]);ww[x]+=d[x];}for(int c=0;c<4;c++){const float*restrict l=(c<3?alb+c*n:ft+7*n)+y*w+o;float*restrict a=aa+c*n+y*w;for(i32 x=x0;x<x1;x++)a[x]+=d[x]*l[x];}}}
  for(int c=0;c<4;c++)for(i32 i=0;i<n;i++)aa[c*n+i]/=W[i];
  int quiet[4];for(int f=0;f<4;f++){float m=0;for(i32 i=0;i<n;i++)m=fmax_(m,fv[f*n+i]);quiet[f]=m<1e-8f;}
  static const float kf[FT]={.02f,.02f,.02f,.035f,.035f,.035f,.02f,.05f};
  for(int pass=0;pass<2;pass++){
    /* the second time the result of the first is compared, which has little noise left */
    float k2=(pass?K2:K1)*strength;k2*=k2;i32 R=pass?(rad*3+2)/4:rad,st=pass?step2:1;
    for(int c=0;c<CH;c++)for(i32 i=0;i<n;i++)acc[c*n+i]=lin[c*n+i];for(i32 i=0;i<n;i++)W[i]=1;
    /* two spots are as alike seen from one as from the other: half of the pairs are enough, each serves both */
    for(i32 ey=0;ey<=R;ey++)for(i32 ex=ey?-R:1;ex<=R;ex++){i32 dx=ex*st,dy=ey*st;if(dx<=-w||dx>=w||dy>=h)continue;
      i32 x0=dx<0?-dx:0,x1=dx>0?w-dx:w,y1=h-dy,o=dy*w+dx;for(i32 i=0;i<n;i++)D[i]=0;
      for(int c=0;c<CH;c++){const float*t=tm+c*n,*v=var+c*n;for(i32 y=0;y<y1;y++){const float*restrict a=t+y*w,*restrict b=t+y*w+o,*restrict va=v+y*w,*restrict vb=v+y*w+o;float*restrict d=D+y*w;for(i32 x=x0;x<x1;x++){float q=a[x]-b[x],m=va[x]<vb[x]?va[x]:vb[x],u=va[x]+vb[x];d[x]+=(q*q-(u*.5f+m))/(1e-6f+k2*u);}}}
      box(D,D2,tmp,w,h,pass?1:2);
      for(i32 y=0;y<y1;y++){float*restrict d=D2+y*w;for(i32 x=x0;x<x1;x++)d[x]=d[x]*.25f;
        for(int c=0;c<FT;c++){const float*restrict a=ft+c*n+y*w,*restrict b=ft+c*n+y*w+o,*restrict g=fg+c*n+y*w,*restrict gb=fg+c*n+y*w+o;float k=1/(kf[c]*kf[c]*strength),near=(float)(dx*dx+dy*dy)*.75f*k;const int f=c<3?0:c<6?1:c<7?2:3;
          if(quiet[f])for(i32 x=x0;x<x1;x++){float q=a[x]-b[x],e=q*q*k/(1+(g[x]+gb[x])*near);d[x]=d[x]>e?d[x]:e;}
          else{const float*restrict va=fv+f*n+y*w,*restrict vb=fv+f*n+y*w+o;for(i32 x=x0;x<x1;x++){float q=a[x]-b[x],m=va[x]<vb[x]?va[x]:vb[x],u=va[x]+vb[x],e=(q*q-(u+m*2))*k/(1+u*k*.5f+(g[x]+gb[x])*near);d[x]=d[x]>e?d[x]:e;}}}
        float*restrict wa=W+y*w,*restrict wb=W+y*w+o;for(i32 x=x0;x<x1;x++){float e=d[x]<0?0:d[x];d[x]=w8(e);}for(i32 x=x0;x<x1;x++)wa[x]+=d[x];for(i32 x=x0;x<x1;x++)wb[x]+=d[x];
        for(int c=0;c<CH;c++){const float*restrict la=lin+c*n+y*w,*restrict lb=lin+c*n+y*w+o;float*restrict aa1=acc+c*n+y*w;for(i32 x=x0;x<x1;x++)aa1[x]+=d[x]*lb[x];float*restrict ab=acc+c*n+y*w+o;for(i32 x=x0;x<x1;x++)ab[x]+=d[x]*la[x];}}}
    for(int c=0;c<CH;c++)for(i32 i=0;i<n;i++)acc[c*n+i]/=W[i];
    if(!pass){ /* what is left of the noise: less the more was averaged */
      for(i32 i=0;i<n;i++){float m=fmax_(acc[i],fmax_(acc[n+i],acc[2*n+i]));for(int c=0;c<3;c++){lin[c*n+i]=acc[c*n+i];tm[c*n+i]=acc[c*n+i]/(1+m);}for(int c=3;c<CH;c++)lin[c*n+i]=acc[c*n+i];tm[4*n+i]=acc[4*n+i];tm[3*n+i]=1-(1-acc[3*n+i])*(1-ft[7*n+i]*acc[4*n+i]);float k=1/fmax_(1,fmin_(W[i]*.5f,VS));for(int c=0;c<CH;c++)var[c*n+i]=var[c*n+i]*k+2e-6f;}}
  }
  for(i32 i=0;i<n;i++){for(int c=0;c<3;c++)out[i*6+c]=acc[c*n+i]*aa[c*n+i];out[i*6+3]=acc[3*n+i];out[i*6+4]=aa[3*n+i];out[i*6+5]=acc[4*n+i];}
  release(keep);return 1;
}
