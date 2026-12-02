import*as S from'node:fs';
const E=process.env,I=E.MAKEFUN_INPUT_DIR??'/input',O=E.MAKEFUN_OUTPUT_DIR??'/output',mn=Math.min,mx=Math.max,[V,NU,DV,NA,RF,NM,CI]='#VALUE! #NUM! #DIV/0! #N/A #REF! #NAME? #CIRC!'.split(' ').map(e=>({e})),Q=v=>v&&v.e,TOK=/\s*(?:(\d+(?:\.\d+)?)|("(?:[^"]|"")*")|(\$?[A-Z]\$?[1-9]\d{0,2}(?::\$?[A-Z]\$?[1-9]\d{0,2})?)(?![A-Za-z0-9_.(])|([A-Za-z_][A-Za-z0-9_.]*)|(<>|<=|>=|[-+*/^&=<>%(),]))/y,co=s=>[s.charCodeAt(0)-64,+s.slice(1)];
const parse=s=>{const T=[];let m,i=0;TOK.lastIndex=0;
while(m=TOK.exec(s))T.push(m[5]?m[5]:m[1]?['l',+m[1]]:m[2]?['l',m[2].slice(1,-1).replaceAll('""','"')]:m[3]?['r',m[3].replaceAll('$','')]:['w',m[4].toUpperCase()]);
const op=v=>T[i]==v,bin=(nx,os)=>()=>{let a=nx();while(os.includes(T[i]))a=['b',T[i++],a,nx()];return a;};
function pr(){const t=T[i++],y=t[0];if(y=='l')return t;
if(y=='r'){const p=t[1].split(':'),a=co(p[0]);if(p.length<2)return['c',a[0],a[1]];const b=co(p[1]);return['g',mn(a[0],b[0]),mn(a[1],b[1]),mx(a[0],b[0]),mx(a[1],b[1])];}
if(y=='w'){if(!op('('))return t[1]=='TRUE'?['l',!0]:t[1]=='FALSE'?['l',!1]:['?'];i++;const a=[];if(!op(')')){a.push(cm());while(op(','))i++,a.push(cm());}i++;return['f',t[1],a];}
const e=cm();return i++,e;}
function un(){return op('-')?(i++,['n',un()]):op('+')?(i++,['p',un()]):pr();}
function pc(){let a=un();while(op('%'))a=['%',a],i++;return a;}
const cm=bin(bin(bin(bin(bin(pc,'^'),'*/'),'+-'),'&'),'= <> <= >=');return cm();};
const nm=(n,s,r)=>{const k=n[0];if(k=='c')s.push(n);else if(k=='g')r.push(n);else for(const a of k=='b'?[n[2],n[3]]:k=='f'?n[2]:'np%'.includes(k)?[n[1]]:[])nm(a,s,r);};
const wb=text=>{const C=new Map(),FS=[];
for(const L of text.split('\n'))if(L){const t=L.indexOf('\t'),rf=L.slice(0,t),s=L.slice(t+1),c=rf.charCodeAt(0)-64,r=+rf.slice(1),x={c,r,ref:rf,f:s[0]=='='};if(x.f)x.a=parse(s.slice(1)),FS.push(x);else x.v=s[0]=="'"?s.slice(1):s=='TRUE'||s=='FALSE'?s=='TRUE':/^-?\d+(\.\d+)?$/.test(s)?+s:s;C.set(r*32+c,x);}
for(const f of FS){const s=[],r=[],o=new Set();nm(f.a,s,r);s.forEach(q=>{const g=C.get(q[2]*32+q[1]);g&&g.f&&o.add(g);});r.forEach(q=>FS.forEach(g=>g.c>=q[1]&&g.c<=q[3]&&g.r>=q[2]&&g.r<=q[4]&&o.add(g)));f.d=o;}
for(const f of FS){const seen=[],st=[...f.d];while(st.length){const g=st.pop();if(g==f){f.cy=1;break;}if(!seen.includes(g))seen.push(g),st.push(...g.d);}}
const cv=(c,r)=>{const x=C.get(r*32+c);return!x?null:!x.f?x.v:x.cy?CI:'v'in x?x.v:x.v=ev(x.a)??0;},NT=/^\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\s*(%?)\s*$/,nb=v=>typeof v=='number',tN=v=>nb(v)?v:v===null?0:Q(v)?v:typeof v=='boolean'?+v:(m=>m?m[2]?+m[1]/100:+m[1]:V)(NT.exec(v)),tS=v=>typeof v=='string'?v:v===null?'':Q(v)?v:typeof v=='boolean'?v?'TRUE':'FALSE':+v.toPrecision(15)+'',tB=v=>typeof v=='boolean'?v:Q(v)?v:v===null?!1:nb(v)?v!==0:(u=>u=='TRUE'?!0:u=='FALSE'?!1:V)(v.toUpperCase()),fin=x=>isFinite(x)?x:NU,rk=v=>nb(v)?0:typeof v=='string'?1:2;
function ord(a,b){if(a===null&&b===null)return 0;if(a===null)a=nb(b)?0:typeof b=='string'?'':!1;if(b===null)b=nb(a)?0:typeof a=='string'?'':!1;const x=rk(a),y=rk(b);return x<y?-1:x>y?1:x==1?(a=a.toLowerCase(),b=b.toLowerCase(),a<b?-1:a>b?1:0):+a<+b?-1:+a>+b?1:0;}
const rc=n=>n[0]=='g'?n:n[0]=='c'?['g',n[1],n[2],n[1],n[2]]:null,all=q=>{const o=[];for(let r=q[2];r<=q[4];r++)for(let c=q[1];c<=q[3];c++)o.push(cv(c,r));return o;};
const nums=a=>{const o=[];for(const x of a){const q=rc(x);for(const v of q?all(q):[tN(ev(x))]){if(Q(v))return v;if(q?nb(v):1)o.push(v);}}return o;};
const look=(v,l,t)=>{let f=-1;const rv=rk(v);for(let k=0;k<l.length;k++){const x=l[k];if(x!==null&&!Q(x)&&rk(x)==rv){const o=ord(x,v);if(!t){if(!o)return k;}else if(t>0?o<=0:o>=0)f=k;else break;}}return f;};
const wi=n=>(v=>Q(v)?v:Math.trunc(v))(tN(ev(n))),sm=x=>x.reduce((s,y)=>s+y,0),ag=(a,f)=>{const x=nums(a);return Q(x)?x:f(x);},ck=(a,l,h)=>a.length>=l&&a.length<=h,vt=a=>{const v=ev(a[0]);if(Q(v)||v===null)return Q(v)?v:NA;const q=rc(a[1]);return q?[v,q]:V;},side=(a,l)=>!ck(a,1,2)?V:(t=>Q(t)?t:(n=>Q(n)?n:n<0?V:l?t.slice(0,n):n===0?'':t.slice(-n))(a.length==2?wi(a[1]):1))(tS(ev(a[0]))),part=(a,k)=>a.length!=1?V:(n=>Q(n)?n:(n=Math.floor(n),n<61||n>2958465?NU:new Date((n-25569)*864e5)[['getUTCFullYear','getUTCMonth','getUTCDate'][k]]()+(k==1)))(tN(ev(a[0])));
const FN={
SUM:a=>ag(a,x=>fin(sm(x))),
AVERAGE:a=>ag(a,x=>x.length?fin(sm(x)/x.length):DV),
MIN:a=>ag(a,x=>x.reduce((m,y)=>y<m?y:m,x[0]??0)),
MAX:a=>ag(a,x=>x.reduce((m,y)=>y>m?y:m,x[0]??0)),
COUNT:a=>a.reduce((n,x)=>{if(rc(x))return n+all(rc(x)).filter(nb).length;const v=ev(x);return n+(nb(v)||typeof v=='boolean'||typeof v=='string'&&!Q(tN(v))?1:0);},0),
IF:a=>!ck(a,2,3)?V:(c=>Q(c)?c:c?ev(a[1]):a.length==3?ev(a[2]):!1)(tB(ev(a[0]))),
VLOOKUP:a=>{if(!ck(a,3,4))return V;const r=vt(a);if(Q(r))return r;const[v,q]=r,col=wi(a[2]);if(Q(col))return col;const ap=a.length==4?tB(ev(a[3])):!0;if(Q(ap))return ap;if(col<1)return V;if(col>q[3]-q[1]+1)return RF;const k=look(v,all(['g',q[1],q[2],q[1],q[4]]),ap?1:0);return k<0?NA:cv(q[1]+col-1,q[2]+k);},
INDEX:a=>{if(!ck(a,2,3))return V;const q=rc(a[0]);if(!q)return V;let[row,col]=[wi(a[1]),1];if(Q(row))return row;if(a.length==3){col=wi(a[2]);if(Q(col))return col;}else if(q[2]==q[4]&&q[3]>q[1])[col,row]=[row,1];if(row<1||col<1)return V;if(row>q[4]-q[2]+1||col>q[3]-q[1]+1)return RF;return cv(q[1]+col-1,q[2]+row-1);},
MATCH:a=>{if(!ck(a,2,3))return V;const r=vt(a);if(Q(r))return r;const[v,q]=r;let t=1;if(a.length==3){t=wi(a[2]);if(Q(t))return t;t=Math.sign(t);}if(q[2]!=q[4]&&q[1]!=q[3])return NA;const k=look(v,all(q),t);return k<0?NA:k+1;},
CONCAT:a=>{let s='';for(const x of a)for(const v of rc(x)?all(rc(x)):[ev(x)]){const t=tS(v);if(Q(t))return t;s+=t;}return s;},
LEFT:a=>side(a,!0),RIGHT:a=>side(a,!1),
LEN:a=>a.length!=1?V:(t=>Q(t)?t:t.length)(tS(ev(a[0]))),
DATE:a=>{if(a.length!=3)return V;const p=a.map(wi),e=p.find(Q);if(e)return e;const[y,m,d]=p;if(y<1900||y>9999)return NU;const s=Date.UTC(y,m-1,d)/864e5+25569;return s<61||s>2958465||s!==s&&isFinite(m)&&isFinite(d)?NU:s;},
YEAR:a=>part(a,0),MONTH:a=>part(a,1),DAY:a=>part(a,2)},AR={'+':(x,y)=>fin(x+y),'-':(x,y)=>fin(x-y),'*':(x,y)=>fin(x*y),'/':(x,y)=>y===0?DV:fin(x/y),'^':(x,y)=>x===0&&y===0?NU:x===0&&y<0?DV:fin(Math.pow(x,y))};
const ev=n=>{const k=n[0];if(k=='l')return n[1];if(k=='c')return cv(n[1],n[2]);if(k=='g')return V;if(k=='?')return NM;if('np%'.includes(k))return k=='p'?ev(n[1]):(x=>Q(x)?x:k=='n'?-x:x/100)(tN(ev(n[1])));if(k=='f')return n[1]in FN?FN[n[1]](n[2]):NM;
const op=n[1],a=ev(n[2]),b=ev(n[3]);
if(op=='&'){const s=tS(a),t=tS(b);return Q(s)?s:Q(t)?t:s+t;}
if('=<>'.includes(op[0])){if(Q(a)||Q(b))return Q(a)?a:b;const o=ord(a,b);return op=='='?o==0:op=='<>'?o!=0:op=='<'?o<0:op=='>'?o>0:op=='<='?o<=0:o>=0;}
const x=tN(a);if(Q(x))return x;const y=tN(b);return Q(y)?y:AR[op](x,y);};
return FS.map(f=>f.ref+'\t'+(v=>Q(v)?v.e:typeof v=='boolean'?v?'TRUE':'FALSE':typeof v=='string'?JSON.stringify(v):String(v))(cv(f.c,f.r))+'\n').join('');};
for(const id of S.readdirSync(I)){const p=I+'/'+id+'/workbook.txt',d=O+'/'+id;if(S.existsSync(p)){S.mkdirSync(d,{recursive:!0});S.writeFileSync(d+'/values.txt',wb(S.readFileSync(p,'utf8')));}}
