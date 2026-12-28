// One character per stitch. Each palette layer is drawn as a single crisp SVG path.
const ink:Record<string,string>={
  k:'#30231f',w:'#fff6d9',c:'#e2c5a4',n:'#c39374',p:'#f19787',g:'#75ac61',l:'#bee481',
  y:'#ffda64',o:'#f49b46',r:'#c76336',b:'#72c4df',d:'#397490',s:'#8e8885',a:'#fbbe70',
};
const pixels={
  pear:[
    '......k..ggg','......kkggl.','.....oyyg...','....oyyyyo..','....owyyyo..','...owyyyyyo.',
    '..oyyyyyyyyo','.oyykyyykyyo','.oyypyyypyyo','.oyyykkkyyyo','..oyyyyyyyo.','...ooooooo..'],
  bun:[
    '...ww.......','..wpw...www.','..wpw..wwcww','..wpw..ww.cc','..wwwwww...',
    '.wwwwwwwwww.','.wwkwwwwkww.','.wpwwkpwwpw.','..wwwwwwww..','..ccwwwwcc..','.wwcwwwwcww.','.ccc....ccc.'],
  star:[
    '......y......','.....yyo.....','.....yyo.....','....yyyyo....','yyyyyyyyyyyyo',
    '.oyykyyykyyo.','..oyyykyyyo..','...oyyyyyo...','...oyyybbo...','..oyyyoybbo..','..oyo...oyo..','.oo.......oo.'],
  pea:[
    '............gg..','..ggggggggggg...','.glllglllglllg..','glwwlllwlllwllg.',
    'glkllllklllkllgg','gglllgglgglllgg.','.ggggggggggggg..','...ggggggggg....'],
  fish:[
    '......bbb.....yy','....bbbbbd...yyy','..bbwwbbbbd.yyy.','.bbbwbbbdbbdyy..',
    'bbkwbbbdbbbby...','bbbbbbbbdbbdyy..','.bbpbbbbbbd.yyy.','..dddddddd...yyy','.....dd.......yy'],
  seal:[
    '..........ww....','....wwwwww.ww..w','..wwwwwwwwwwwwwc','.wwwwwwwwwwwwwwc',
    '.wwkwwwwkwwwwww.','wwwwsswwwwwwwwc.','wwppkkwwppwwwcc.','.wwwwwwwwwwccc..','..cwwwccwwwwc...','..ccc....ccc....'],
  cat:[
    '..a.........a....','..aa.......aa....','..apa.aaaaapa....','..aaarararaaa....',
    '.aaaaaaraaaaaa...','.aaakaaaakaaaa...','.aawkwwwwkwaaa...','..wwwppwwwwaa..a.',
    '.kwwwwkkwwwka..a.','..awwwwwwwaaa..ra','..rawwwwwaaaa..aa','..aawwwwwaaaar.ra',
    '..rawwwwwaaaaaraa','..aawwwwwaaaaara.','.wwwaaaawwwaaa...','.cc.....cc.......'],
  asleep:[
    '..........aaaaa....','..a.....aaaararaa..','..aa..aa.aaaaarraa.','..apaaapaaaaaaaara.',
    '.aaararaaaaaaaaara.','.aaaaaaaaaaaaaaaaa.','.akkwaakkwaaaaaara.','wwwwwpwwwwwwaaraaa.',
    '.wwwwwwwwwwaararaa.','..cwwcwwcararaaaa..','....rrrrrrrrrrr....'],
  paw:['..ww.ww..','wwwwwwwww','wpwwwwwpw','.wwpppww.','..wpppw..','...ccc...'],
};
export function sprite(id:keyof typeof pixels){
  const rows=pixels[id],width=Math.max(...rows.map(row=>row.length));
  const paths:Record<string,string>={};
  rows.forEach((row,y)=>[...row].forEach((color,x)=>{
    if(ink[color])paths[color]=(paths[color]??'')+'M'+x+' '+y+'h1v1h-1z';
  }));
  return `<svg aria-hidden="true" shape-rendering="crispEdges" viewBox="0 0 ${width} ${rows.length}">${Object.entries(paths).map(([c,path])=>`<path fill="${ink[c]}" d="${path}"/>`).join('')}</svg>`;
}
