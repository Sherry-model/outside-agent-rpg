// A still from the shared camera, before the prediction. No roll or draft input.
export function drawTable(canvas:HTMLCanvasElement){
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  canvas.width=320;canvas.height=86;
  const rect=(x:number,y:number,w:number,h:number,color:string)=>{
    ctx.fillStyle=color;ctx.fillRect(x,y,w,h);
  };
  const oval=(x:number,y:number,w:number,h:number,color:string)=>{
    for(let dy=-h;dy<=h;dy++){
      const r=Math.round(w*Math.sqrt(1-(dy/(h+.2))**2));
      rect(x-r,y+dy,2*r+1,1,color);
    }
  };
  const ink='#11191b';
  // A timber ledge above the strip of floor.
  rect(0,0,320,86,'#242f2c');
  rect(0,0,320,12,'#182321');
  rect(0,8,320,2,'#344239');
  rect(0,13,320,24,'#876648');
  for(const y of [14,20,28,35])rect(0,y,320,1,y===35?'#e3b778':'#634836');
  for(let i=0;i<45;i++)rect(i*73%320,15+i*13%20,4+i%16,1,i%2?'#745337':'#a88151');
  rect(0,36,320,8,'#593c2d');rect(0,37,320,2,'#a57245');
  rect(0,44,320,4,ink);
  rect(0,64,320,2,ink);rect(0,66,320,20,'#38433b');
  for(let i=0;i<22;i++)rect(i*67%320,67+i*7%19,6+i%15,1,'#455044');
  for(const x of [27,277]){
    oval(x+7,75,21,2,'#222a26');
    rect(x,45,16,30,'#30251e');rect(x+2,48,9,24,'#674631');
    rect(x+3,49,2,23,'#90603c');rect(x,45,16,6,'#271f1a');
  }
  // Flat red cap. The lip crosses the front edge at its widest point.
  oval(91,34,27,4,'#503426');
  for(let y=31;y<=36;y++)oval(82,y,22,7,'#70282a');
  for(let x=-20;x<=20;x+=4){
    const y=30+Math.round(7*Math.sqrt(1-(x/22)**2));
    rect(82+x,y,2,5,'#c34839');
  }
  oval(82,30,22,7,'#fe9769');oval(82,30,20,6,'#df4935');
  oval(82,30,15,4,'#ad3029');oval(82,30,14,3,'#ed5840');
  rect(66,26,9,1,'#ffdb9e');rect(62,29,3,2,'#ffb477');
  // Upright blue cap with a toothed rim and recessed centre.
  oval(243,34,21,2,'#513727');
  oval(242,19,15,15,'#183855');
  for(let i=0;i<20;i++){
    const a=i*Math.PI/10;
    rect(237+Math.round(15*Math.cos(a)),18+Math.round(15*Math.sin(a)),3,3,i>10?'#a6d8e2':'#4684bc');
  }
  oval(238,19,15,15,'#5da6e1');oval(238,19,13,13,'#234581');
  oval(238,20,12,12,'#2b70b4');oval(238,19,9,9,'#356cb0');
  rect(232,8,8,1,'#a8e3f8');rect(229,10,3,1,'#80c3ed');
  // Parked in the centre. The tray is folded flush between the wheels.
  oval(160,79,38,4,'#1c2723');
  for(const x of [134,177]){
    rect(x,65,9,14,ink);rect(x+1,68,7,7,'#35413e');
    rect(x+2,69,2,5,'#687362');
  }
  rect(136,57,48,15,ink);rect(139,53,42,19,ink);
  rect(138,58,44,10,'#93a28c');rect(141,54,38,14,'#c7cbb0');
  rect(144,54,32,2,'#f3e8bf');rect(145,58,30,9,'#233431');
  for(const x of [151,166])rect(x,60,3,5,'#a1f0ce');
  rect(140,68,40,3,'#54675e');rect(143,71,34,6,ink);
  rect(146,72,28,2,'#dbac67');rect(149,74,22,1,'#856243');
}
