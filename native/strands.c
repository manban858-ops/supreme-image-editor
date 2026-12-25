/* Every single hair from the leading strands around it.
   surf: points of the skin, tri: three of them per hair, ba: where between them; g: the leading strands (K points each, in the same space);
   gi, gw: the three nearest of them and how much each one counts; cut: how much of the length is there; o: places and widths, S per hair */
enum{CLUMP,CSHAPE,CURL,TURNS,FRIZZ,FFREQ,WROOT,WTIP,WVAR,STRAY,NHP};
INL V crom(const V*p,i32 K_,float x){ /* smooth way through the points of a strand */
  i32 i=(i32)x;if(i>K_-2)i=K_-2;if(i<0)i=0;float f=x-(float)i;V b=p[i],c=p[i+1],a=i>0?p[i-1]:sub(add(b,b),c),d=i+2<K_?p[i+2]:sub(add(c,c),b);float f2=f*f,f3=f2*f;
  float wa=-.5f*f3+f2-.5f*f,wb=1.5f*f3-2.5f*f2+1,wc=-1.5f*f3+2*f2+.5f*f,wd=.5f*f3-.5f*f2;return v3(a.x*wa+b.x*wb+c.x*wc+d.x*wd,a.y*wa+b.y*wb+c.y*wc+d.y*wd,a.z*wa+b.z*wb+c.z*wc+d.z*wd);}
EXP(fill) void fill(i32 nc,i32 S,const V*surf,const u32*tri,const float*ba,i32 K_,const V*g,const i32*gi,const float*gw,const float*cut,const float*q,u32 seed,float*o){
  float clump=q[CLUMP],curlR=q[CURL],fz=q[FRIZZ];
  for(i32 c=0;c<nc;c++){
    V A=surf[tri[c*3]],B_=surf[tri[c*3+1]],D=surf[tri[c*3+2]],R0=add(A,add(sc(sub(B_,A),ba[c*2]),sc(sub(D,A),ba[c*2+1])));const V*G[3];float w[3];for(i32 k=0;k<3;k++){w[k]=gw[c*3+k];G[k]=g+(w[k]>0?gi[c*3+k]:gi[c*3])*K_;}
    float ph=rnd(seed,(u32)gi[c*3],3)*2*PI+(rnd(seed,(u32)c,4)-.5f)*1.6f,fa=rnd(seed,(u32)c,5)*2*PI,fb=rnd(seed,(u32)c,6)*2*PI,fr=.7f+rnd(seed,(u32)c,7)*.7f,wv=1+(rnd(seed,(u32)c,8)*2-1)*q[WVAR],own_=1-(1-clump)*0,st=rnd(seed,(u32)c,9);(void)own_;
    /* a few hairs go their own way */float stray=st<q[STRAY]?1+2*rnd(seed,(u32)c,10):1,cl=clump*(st<q[STRAY]?.15f:.75f+.25f*rnd(seed,(u32)c,11));
    V last=R0,t0=v3(0,0,0),bn=v3(0,0,0);float run=0;
    for(i32 s=0;s<S;s++){float u=(float)s/(float)(S-1),x=u*cut[c]*(float)(K_-1);V p=R0;for(i32 k=0;k<3;k++)if(w[k]>0){V e=sub(crom(G[k],K_,x),G[k][0]);p=mad(p,e,w[k]);}
      if(cl>0){float m=cl*(1-exp_(-u*q[CSHAPE]));p=mix(p,crom(G[0],K_,x),m);}
      V t=s?sub(p,last):sub(crom(G[0],K_,.2f),G[0][0]);float l=len(t);last=p;t=l>1e-12f?sc(t,1/l):t0;if(s)run+=l;
      if(s==0){bn=unit(cross(t,fabs_(t.y)<.9f?v3(0,1,0):v3(1,0,0)));}else{bn=mad(bn,t,-dot(bn,t));bn=unit(bn);if(len2(bn)<.5f)bn=unit(cross(t,fabs_(t.y)<.9f?v3(0,1,0):v3(1,0,0)));}t0=t;V bt=cross(t,bn),off=v3(0,0,0);
      if(curlR>0&&s){float sn,cs,a=ph+run*q[TURNS]*2*PI,e=curlR*(1-exp_(-u*5));sincos_(a,&sn,&cs);off=add(off,add(sc(bn,cs*e),sc(bt,sn*e)));}
      if((fz>0||stray>1)&&s){float s1,c1,s2,c2,e=(fz*stray+(stray>1?.02f*q[WVAR]:0))*u,a=run*q[FFREQ]*fr;sincos_(a+fa,&s1,&c1);sincos_(a*1.73f+fb,&s2,&c2);off=add(off,add(sc(bn,(s1-.0f+c2*.6f)*e),sc(bt,(s2+c1*.6f)*e)));}
      p=add(p,off);float*z=o+(c*S+s)*4;z[0]=p.x;z[1]=p.y;z[2]=p.z;float um=u*u;z[3]=(q[WROOT]+(q[WTIP]-q[WROOT])*(um*.7f+u*.3f))*wv;}}}
