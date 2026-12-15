import {runScript} from '../../agent-threejs-os/src/agents/script'
import {glb} from '../../agent-threejs-os/glb'
import fs from 'node:fs'
fs.mkdirSync('public/momiji',{recursive:true})
async function make(id:string,parts:string){
  const script='new Momiji '+id+'\ncolors #b72f25 #1c253a #efa949\n'+parts
  const {asset}=runScript(undefined,script)
  if(!process.argv.includes('--rev')||['wall','gate','hall','light','shrine'].includes(id))fs.writeFileSync('public/momiji/'+id+'.glb',Buffer.from(await glb(asset)))
  fs.writeFileSync('progress/momiji-'+id+'.json',JSON.stringify({s:'sh-momiji-'+id,from:'new',script,check:true}))
  console.log(id)
}
await make('gate',`
cyl#foot r=.48 h=.5 seg=6 at=2.88,.25,0 mirror=x c=1
cyl#pillar r=.34 h=5.76 seg=6 at=2.88,2.9,0 mirror=x c=0
cyl#gold r=.36 h=.1 seg=6 at=2.88,.6,0 mirror=x c=2
box#beam size=7.8,.33,.41 at=0,4.14,0 c=#eb5222
box#cap size=8.2,.39,.7 at=0,5.47,0 c=0
box#ridge size=8.45,.21,.9 at=0,5.76,0 c=1
box#wing size=1.48,.21,.9 at=4.85,5.88,0 roll=10 mirror=x c=1
box#wingbase size=1.22,.39,.7 at=4.61,5.57,0 roll=10 mirror=x c=0
box#seal size=.85,1.42,.55 at=0,4.79,0 c=2
box#insignia size=.71,1.26,.59 at=0,4.79,0 c=1
box#diamond size=.36,.36,.62 at=0,4.79,0 roll=45 c=2
`)
await make('wall',`
box#body size=4.86,2.32,.62 at=0,1.18,0 c=#efdbb1
box#foot size=4.88,.72,.74 at=0,.36,0 c=#696071
box#trim size=4.92,.1,.79 at=0,.74,0 c=#592731
box#rail size=4.93,.18,.79 at=0,2.26,0 c=#592731
box#cap size=5,.21,1.03 at=0,2.46,0 c=1
box#crown size=5,.14,.67 at=0,2.62,0 c=#696071
box#post size=.28,2.32,.81 at=2.34,1.2,0 mirror=x c=#592731
`)
await make('stone',`
box#plinth size=3,1,.95 at=0,.5,0 c=#696071
box#band size=3.08,.14,1.04 at=0,.21,0 c=1
box#flag size=1,.21,1.13 at=-1.05,1,0 n=3 step=1.05,0,0 c=#a4938a
`)
await make('tile','box#base size=1.99,.1,1.99 at=0,.05,0 c=#cfaf94')


const facade=(cb:(r:number)=>string)=>[0,90,180,270].map(cb).join('\n')
const box=(id:string,color:string|number,x:number,y:number,z:number,w:number,h:number,d:number,r=0)=>{
 const a=r*Math.PI/180
 return 'box#'+id+r+' size='+[w,h,d]+' at='+[x*Math.cos(a)+z*Math.sin(a),y,z*Math.cos(a)-x*Math.sin(a)].map(v=>v.toFixed(3))+' yaw='+r+' c='+color
}
await make('hall',`
box#floor size=5,1.08,5 at=0,.54,0 c=#77514c
box#deck size=5.16,.16,5.16 at=0,1.12,0 c=#be7743
box#trim size=5.14,.18,5.14 at=0,.32,0 c=#412531
box#beams size=5.28,.32,5.28 at=0,4.52,0 c=0
box#crown size=5.5,.22,5.5 at=0,4.72,0 c=#68303a
${facade(r=>[
 box('pillar',0,2.1,2.9,2.1,.42,3.32,.42,r),
 box('boot',1,2.1,1.55,2.1,.5,.7,.5,r),
 box('brace',2,2.1,1.95,2.1,.47,.12,.47,r),
 box('joint',2,2.1,4.18,2.1,.59,.22,.59,r),
 box('rafter',0,2.1,4.45,2.55,.47,.36,1.1,r),
 box('lintel',2,0,4.3,2.1,4,.1,.24,r),
 box('banister',0,1.48,1.75,2.17,.9,.7,.16,r),
 box('rail',1,1.42,2.14,2.17,1.03,.12,.25,r),
].join('\n'))}
`)
await make('roof',`
box#edge size=6.9,.13,6.9 at=0,.07,0 c=2
box#tiles size=7.12,.24,7.12 at=0,.23,0 c=1
box#slate size=6.52,.23,6.52 at=0,.44,0 c=#364057
box#shade size=5.61,.28,5.61 at=0,.67,0 c=1
box#slateB size=4.8,.29,4.8 at=0,.94,0 c=#364057
box#peak size=4.12,.32,4.12 at=0,1.23,0 c=1
${facade(r=>[
box('wing',1,3.12,.42,3.12,.91,.32,.91,r),
box('gold',2,3.35,.72,3.35,.28,.44,.28,r),
box('tip',1,3.36,.98,3.36,.17,.4,.17,r)
].join('\n'))}
`)
await make('shrine',`
box#base size=4.6,.68,4.6 at=0,.34,0 c=#5c4956
box#body size=4,3.6,4 at=0,2,0 c=#e7ae6b
box#skirt size=4.2,.6,4.2 at=0,.99,0 c=0
box#beams size=4.7,.3,4.7 at=0,3.69,0 c=#633036
box#trim size=4.76,.12,4.76 at=0,3.87,0 c=2
${facade(r=>[
box('column',0,2,2.29,2,.4,3.18,.4,r),
box('door',1,0,2.37,2,2.2,2.33,.27,r),
box('frame',0,0,2.4,2.16,2,2.15,.12,r),
box('seal',2,0,2.52,2.36,.25,.25,.25,r),
box('spine',1,0,2.34,2.24,.05,2,.05,r),
box('trim',2,0,1.4,2.17,2.055,.18,.23,r),
...Array.from({length:4},(_,i)=>box('bar'+i,0,(i<2?-1:1)*(1.2+.37*(i%2)),2.41,2.03,.09,2.45,.12,r))
].join('\n'))}
`)
await make('step',`
box#body size=3,.28,.55 at=0,.14,0 c=#a78c82
box#top size=3.08,.06,.57 at=0,.27,0 c=#e0bc99
`)
await make('spire',`
lathe#spire profile=0,0/1,0/1,.21/.53,.54/.2,1.49/.09,2.8/0,3 seg=5 c=2
cyl#band r=.46 h=.09 at=0,.82,0 n=5 step=0,.18,0 c=1
`)

await make('maple',`
lathe#stem profile=0,0/.6,0/.3,.6/.22,3.8/.12,4.4/0,4.6 seg=4 c=#482535
cyl#arm r=.16 h=2.92 roll=48 at=-1,2.95,0 c=#562738
cyl#arm2 r=.12 h=2.88 roll=-52 at=1.09,3.25,.04 c=#562738
cyl#arm3 r=.16 h=2.12 pitch=45 at=0,3.5,.7 c=#562738
cyl#arm4 r=.13 h=2.72 pitch=-55 at=0,3.55,-1.05 c=#562738
${[[0,5.6,0,2.4],[-1.95,4,0,1.96],[2,4.2,0,1.84],[0,4.45,1.8,1.68],[0,4.6,-1.86,1.73],[1.4,5.16,1,1.6],[-1.49,5,-1.28,1.6]].map(([x,y,z,r],i)=>[
'lathe#leaves'+i+' profile=0,0/'+(.68*r).toFixed(2)+',.09/'+r+',.5/'+(.82*r).toFixed(2)+',.95/0,1.6 seg=3 at='+[x,y-.45,z]+' c='+['#b32842','#922739','#ab182b'][i%3],
'lathe#top'+i+' profile=0,0/'+(.76*r).toFixed(2)+',.14/'+(.91*r).toFixed(2)+',.31/'+(.67*r).toFixed(2)+',.81/0,1.05 seg=3 at='+[x,y+.05,z]+' c='+['#ff8938','#e94024','#ed5322','#fe6c27'][i%4]
].join('\n')).join('\n')}
`)
await make('peak',`
lathe#mountain profile=0,0/1,0/.66,.43/.53,.48/.29,.78/.2,.8/.08,1/0,1 seg=4 c=#635070
lathe#snow profile=0,.8/.21,.8/.085,1.01/0,1.01 seg=4 c=#ffd7bf
`)
await make('sky','sphere#vault r=1 seg=6 at=0,0,0 c=2')
await make('lantern',`
lathe#base profile=0,0/.46,0/.46,.16/.3,.21/.24,.4/.14,.46/.14,1.14/.36,1.18/.36,1.3/0,1.3 seg=4 c=#5e4d59
cyl#light r=.28 h=.56 at=0,1.57,0 c=#ffcf56
cyl#frame r=.035 h=.6 at=.29,1.6,0 n=4 radial=y center=0,0,0 c=1
lathe#head profile=0,0/.53,0/.56,.08/.28,.17/.12,.37/.06,.48/0,.52 seg=4 at=0,1.86,0 c=1
sphere#cap r=.1 at=0,2.37,0 c=2
`)
await make('garden',`
box#bed size=4,.4,3.1 at=0,.2,0 c=#707084
box#moss size=3.78,.18,2.87 at=0,.42,0 c=#969646
lathe#rock profile=0,0/.76,0/.83,.54/.36,1/0,1 seg=3 at=1,.42,.49 c=#59516a
lathe#small profile=0,0/.48,0/.47,.2/.18,.52/0,.52 seg=3 at=.44,.44,1 c=#746682
sphere#bush r=.57 at=-1.24,.54,.48 seg=3 c=#6b7636
sphere#bud r=.36 at=-.78,.54,.93 seg=3 c=#a4a944
sphere#shrub r=.63 at=.86,.52,-.72 seg=3 c=#657133
sphere#plant r=.41 at=-1.26,.52,-.91 seg=3 c=#a2863e
`)
await make('paver',`
box#tile size=1.94,.085,1.94 at=0,.0425,0 c=#9e8275
box#inset size=1.84,.02,1.84 at=0,.085,0 c=#c5aa95
`)
await make('runner',`
box#tile size=1.94,.085,1.94 at=0,.0425,0 c=#967566
box#inset size=1.83,.02,1.83 at=0,.085,0 c=#d6b49b
box#side size=.085,.03,1.94 at=.8,.098,0 c=#a35a3d
box#gold size=.025,.03,1.94 at=.7,.098,0 c=2
box#diamond size=.17,.03,.17 at=.8,.099,0 yaw=45 c=#a35a3d
`)
await make('petal',`
box#leaf size=.092,.009,.052 at=0,.005,0 c=#f36a24 yaw=45
box#leaflet size=.08,.012,.05 at=.04,.011,0 c=#f8a032 yaw=-49
`)
await make('light',`
cyl#string r=.023 h=.62 at=0,1.1,0 c=1
lathe#paper profile=0,0/.18,0/.27,.12/.32,.4/.27,.68/.18,.8/0,.8 at=0,0,0 c=#ff5925 seg=6
cyl#band r=.21 h=.14 at=0,.055,0 n=2 step=0,.69,0 c=1
cyl#cord r=.326 h=.038 at=0,.405,0 c=#ffae4f
`)
await make('barrel',`
lathe#drum profile=0,0/.45,0/.51,.4/.45,.91/0,.91 seg=6 c=#edd2a1
cyl#band r=.49 h=.08 at=0,.105,0 n=2 step=0,.7,0 c=#432937
box#badge size=.26,.26,.045 at=0,.45,.51 yaw=0 roll=45 c=#c94026 mirror=z
cyl#cap r=.47 h=.055 at=0,.933,0 c=#a98f6c
`)


