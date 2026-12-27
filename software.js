// Reduced-cost particle renderer for browsers without hardware acceleration.
export function startCPU(canvas,buffers){
 const ctx=canvas.getContext('2d',{alpha:false});
 const {sin,cos,abs,min,max,sqrt,PI}=Math;
 const samples=buffers.map(buffer=>{
   const pos=new Uint16Array(buffer),v=new Uint8Array(buffer);
   let a=new Float32Array(buffer.byteLength);
   for(let i=0;i<a.length;i+=8){
     a[i]=(pos[i/2]-32768)/56000;a[i+1]=(pos[i/2+1]-32768)/56000;
     a[i+2]=v[i+4]/255-.5;a[i+3]=(v[i+5]/255)**1.48;
     let angle=(v[i+6]/255-.5)*2*PI;
     a[i+4]=cos(angle);a[i+5]=sin(angle);a[i+6]=v[i+7]/255;a[i+7]=Math.random()*6.28;
   }return a;
 });
 let w,h,ratio,bg,scale,num,ambient;
 function resize(width,height){
   scale=min(1.5,devicePixelRatio,1480/width);
   w=canvas.width=Math.round(width*scale);h=canvas.height=Math.round(height*scale);ratio=w/h;
   bg=ctx.createRadialGradient(w*.5,h*.42,0,w*.5,h*.42,h*.78);
   bg.addColorStop(0,'#07111d');bg.addColorStop(1,'#010306');
   const compact=ratio<1.05;
   const x=w*(compact?.5:.738),y=h*(compact?.255:.50);
   const span=compact?min(w*.74,h*.365):min(w*.441,h*.745);
   ambient=ctx.createRadialGradient(x,y,0,x,y,span*.83);
   ambient.addColorStop(0,'rgba(8,18,32,.95)');
   ambient.addColorStop(.55,'rgba(6,16,31,.69)');
   ambient.addColorStop(1,'rgba(1,4,7,0)');
   num=min(118000,Math.round(w*h*.27));
 }
 function paint(t,chapter,opacity,scatter,portrait=Number(chapter===1)){
   const ch=chapter===0?0:chapter-1,stacked=ratio<1.05;
   const a=samples[min(1,ch)],mob=min(1,max(0,(1.16-ratio)*2.3));
   const normal=min(w*.91,h*.782),trim=stacked?min(w*.74,h*.365):min(w*.441,h*.745);
   const span=ch===0?normal+(trim-normal)*portrait:min(w*.91,h*1.58)*(1-mob)+1.17*w*mob;
   const ox=(ch===0?.5+(stacked?0:.238)*portrait:.781-.159*mob)*w;
   const oy=(ch===0?.403+(stacked?-.148:.097)*portrait:.81+.071*mob)*h;
   const base=min(w*1.27,h)/850*sqrt(208000/num)*(ch?1:min(1.05,max(.63,span/normal)));
   let sx=.032*sin(t*.285),sy=.015*cos(t*.317);
   ctx.fillStyle='#a4cafa';
   for(let i=0;i<num;i++){
     const k=i*8,b=a[k+7],c=samples[0][k+7],d=samples[1][k+7],p=c/6.29;
     let x,y,v,size=base*(.76+.13*d);
     if(ch<2){
       let amp=(.0016+.002*cos(b))*sin(t*(.73+p)+d);
       let u=a[k]+a[k+2]*sx+amp*a[k+4]+.002*sin(a[k+1]*6+t*.49);
       let z=a[k+1]+a[k+2]*sy+amp*a[k+5]+.0017*cos(a[k]*6+t*.71);
       v=(.021+a[k+3])*(.83+.28*sin(t*.94+c)+.26*sin(6*u+t));
       if(i%9===0){
         u+=.17*p*p*cos(d+t*.21)+p*p*.078;z+=.11*p*p*sin(d+t*.21);v*=.65;
       }
       x=ox+(u+portrait*(.087*z+.091*a[k+2]))*span;y=oy+(z-.087*portrait*u)*span*(ch?.99:.94);
       if(ch){v*=.9+.28*cos(t*.49+a[k+6]*20);size*=1.58-.37*mob}
     } else if(ch===2) {
       let j=i%4;
       if(i%10>=7){
         let u=(p+.135*t)%1;
         const dest=[.26,.45,.70,.55][j];
         x=w*(.25+([.86,.70,.84,.58][j]-.25)*u);
         y=h*((1-u)*(.69+.058*mob)+u*(dest*(1-mob*.39)+.32*mob)-sin(PI*u**.73)*(.146+.016*sin(t*.44+j)+.007*cos(d)));
         v=.14+.27*sin(PI*u)**4;size*=.77;
         if(i%7===1){x+=cos(d)*.064*h*p;y+=sin(d)*.044*h*p}
       } else{
         let u=i/num,z=.67+.14*p+.084*sin(7*u+1.6*p+1.2)+.063*sin(10*u-2*p-.7)+.047*cos(5*p+7*u+.2*t);
         x=w*u;y=h*((.69+(z-.69)*min(1,abs(u-.25)*5+abs(p-.52)))*(1-mob*.41)+.38*mob+.008*cos(d));v=.11+.14*p;
       }
     }else{
       let j=i%4,u=(p+.03*t)%1,phase=j*.64+.34*sin(.45*t+j);
       let z=[.53-.22*u,.7-.35*u,.43+.16*u,.9][j]+(j===3?.038:.108)*sin(10*u+phase)+.041*cos(u*16+phase+.28*t)+.048*sin(d+u*9+t*.4)*cos(j+8*u)+.017*cos(d);
       x=w*u;y=h*(z*(1-.34*mob)+.3*mob);v=.1+.2*sin(d)**2;
       if(i%12===0)y+=h*.037*cos(c);
       size*=.85;
     }
     x+=scatter*cos(c)*w*.14;y+=scatter*sin(d)*h*.16;
     if(x<0||x>w||y<0||y>h)continue;
     ctx.globalAlpha=min(1,opacity*v);ctx.fillRect(x,y,size,size);
   }
 }
 function render(t,from,to,u){
   ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
   ctx.globalCompositeOperation='lighter';
   const f=u*u*(3-2*u);
   const glow=from===to?Number(to===1):from===1?1-f:to===1?f:0;
   if(glow>0){
     ctx.globalAlpha=glow;ctx.fillStyle=ambient;ctx.fillRect(0,0,w,h);
   }
   if(max(from,to)<2)paint(t,0,1,0,from+(to-from)*f);
   else {
     if(f<1)paint(t,from,1-f,f);
     if(f>0)paint(t,to,f,1-f);
   }
 }
 return {resize,render};
}
