export type PickFilm = { id:number; title:string; year:number | null };

// A 4:5 print made entirely with local fonts and drawing commands. No remote
// poster art is needed for the preview or the exported PNG.
export function drawPoster(canvas: HTMLCanvasElement, picks: PickFilm[]) {
  const ctx = canvas.getContext('2d')!;
  const tokens = getComputedStyle(document.documentElement);
  const color = (key:string) => tokens.getPropertyValue('--'+key).trim();
  const gold = color('brass-lit'), brass = color('brass'), ivory = color('ivory');
  const display = color('display'), mono = color('mono');
  const glow = ctx.createRadialGradient(540,0,80,540,150,1250);
  glow.addColorStop(0,color('line-lit'));
  glow.addColorStop(.48,color('curtain'));
  glow.addColorStop(1,color('ink'));
  ctx.fillStyle = glow;
  ctx.fillRect(0,0,1080,1350);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  function line(x:number,y:number,toX:number,toY:number,stroke=brass) {
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(toX,toY);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  function star(x:number,y:number,r:number) {
    ctx.beginPath();
    for(let a=0;a<8;a++) {
      const len = a%2 ? r*.27 : r;
      ctx.lineTo(x+Math.cos(a*Math.PI/4)*len,y+Math.sin(a*Math.PI/4)*len);
    }
    ctx.fillStyle = gold;
    ctx.fill();
  }
  ctx.strokeStyle = brass;
  ctx.lineWidth = 3;
  ctx.strokeRect(33,33,1014,1284);
  ctx.lineWidth = 1;
  ctx.strokeRect(44,44,992,1262);
  for(const x of [44,1036]) for(const y of [44,1306]) star(x,y,19);
  ctx.save();
  ctx.globalAlpha = .23;
  for (let x=62;x<=1018;x+=24) line(540,337,x,55);
  ctx.restore();
  ctx.fillStyle = gold;
  ctx.font = '600 30px '+mono;
  ctx.fillText('T H E   F U L L   P I C T U R E',540,119);
  ctx.font = '550 148px '+display;
  ctx.fillStyle = ivory;
  ctx.fillText('My Top Five',540,241,880);
  line(98,350,389,350);
  line(691,350,982,350);
  star(425,350,17);
  star(655,350,17);
  ctx.font = '400 46px '+mono;
  ctx.fillText('2026',540,350);
  ctx.textAlign = 'left';

  for (let i=0;i<5;i++) {
    const y = 470 + i*160;
    ctx.fillStyle = brass;
    ctx.font = '400 45px '+mono;
    ctx.fillText('0'+(i+1),104,y);
    line(194,y-37,194,y+37);
    const film = picks[i];
    if (film) {
      ctx.fillStyle = ivory;
      // Choose the largest size that fits in two lines, including long subtitles.
      let size = 58, lines:string[];
      do {
        ctx.font = '500 '+size+'px '+display;
        lines=[''];
        for(const word of film.title.split(' ')) {
          const last=lines.length-1;
          const joined = (lines[last]+' '+word).trim();
          if (lines[last] && ctx.measureText(joined).width>748) lines.push(word);
          else lines[last]=joined;
        }
        size-=2;
      } while (lines.length>2 && size>=16);
      lines.forEach((text,j) => ctx.fillText(text,232,y+(j-(lines.length-1)/2)*(size+7),748));
    } else {
      ctx.fillStyle = color('muted');
      ctx.font = '400 31px '+mono;
      ctx.fillText('Your pick',232,y);
    }
    if(i<4) line(98,y+80,982,y+80,color('line-lit'));
  }
  line(98,1195,982,1195);
  ctx.fillStyle = gold;
  ctx.textAlign = 'center';
  ctx.font = '400 29px '+mono;
  ctx.fillText('thefullpicture.app/wrapped/2026',540,1250);
}
