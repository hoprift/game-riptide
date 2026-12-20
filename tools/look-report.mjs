import fs from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
const out='progress/riptide-look/',src='../agent-threejs-os/progress/riptide-look/'
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'))
const models=read(src+'report.json'),samples=read(out+'paired.json')
const names={hafen:'Cala Sol',nordkai:'Nordkai',sirocco:'Sirocco',momiji:'Momiji',frostwerk:'Frostwerk',pelagos:'Pelagos',zephyr:'Zephyr'}
let rows='',summary='',docs='# Riptide · Umgebungen und Modelle\n\nAusgangsstand 7e0d5c0, Forma 1.3, KERN 0.38 für Grafik und 0.37.0-riptide.1 für die bestehende Spiellogik. [Interaktiver Vergleich](index.html)\n\n'
docs+='Alle Welten wurden mit save, world_performance (measure), game_diff und game_sync mit expectedPinned übernommen. Die Nummern in der Tabelle sind Weltrevisionen. Das Serverpaket enthält dieselben Starts und Kollisionsboxen. Momiji 10 korrigiert nach dem ersten Sync auf 9 die Petal-Revision im Effektmarker.\n\n'
docs+='| Welt | Revision | Profil | Props | Draw Calls im Export | Dreiecke im Export |\n|---|---|---|---:|---:|---:|\n'
const used=new Set()
for(const [id,p] of Object.entries(samples)){
 const world=read('public/worlds/'+id+'/world.json')
 const perf=id==='momiji'?read(src+'leaves.json').perf:read(src+id+'-performance.json')
 const diff=read(src+id+'-diff.json')
 assert.equal(world.revision,perf.revision)
 docs+='| '+world.id+' | '+diff.from+' → '+world.revision+' | '+world.environment.style.preset+' | '+world.props.length+' | '+perf.measured.drawCalls+' | '+perf.measured.triangles+' |\n'
 for(const prop of world.props){
  const x=models.find(m=>m.id===prop.ref.asset)
  if(x){assert.equal(prop.ref.revision,x.next);used.add(x.id)}
  else assert.ok(['sky','sky-d5jun2'].includes(prop.id))
 }
 const metrics=series=>{
  const ts=series.flatMap(x=>x.times).sort((a,b)=>a-b)
  assert.equal(ts.length,72)
  const fmt=v=>v.toFixed(2).replace('.',',')
  return [fmt((ts[35]+ts[36])/2),fmt(ts[68]),series[0].calls,series[0].triangles.toLocaleString('de-DE')]
 }
 const a=metrics(p.before),b=metrics(p.after)
 const line=[names[id],...a.map((v,i)=>v+' → '+b[i])]
 rows+='<tr><td>'+line.join('</td><td>')+'</td></tr>'
 summary+='| '+line.join(' | ')+' |\n'
}
assert.equal(used.size,51)
docs+='\n## Messung im Spielrenderer\n\n| Karte | Median ms | P95 ms | Draw Calls | Dreiecke |\n|---|---:|---:|---:|---:|\n'+summary
docs+='\nJe 72 Bilder pro Karte und Fassung mit Schatten und synchronem readPixels, High, 960 × 540, RTX 4060 Ti, Chromium. Drei Paare im selben Browser in der Reihenfolge alt, neu, neu, alt, alt, neu. Jeweils acht Aufwärmbilder und 24 Messbilder. Die letzte Bildstatistik enthält auch Schatten und Postprocessing und ist daher größer als die Exportstatistik. Das Ergebnis misst den Renderer ohne Matchlogik. Einzelne lange Frames und parallel laufende Programme können vor allem das 95. Perzentil beeinflussen. Siehe [Rohdaten](paired.json).\n\n'
docs+='## Umfang und Grenzen\n\nDie Beleuchtung, Farbstimmung und Fernmodelle wurden auf die Karten abgestimmt. Bei schon detaillierten Modellen wie dem Leuchtturm blieb die Grundform erhalten. Neue Geometrie umfasst unter anderem Griffe, Verschlüsse, profilierte Kanten, Brunnenringe und Torwappen. Die Sirocco-Palme nutzt die vorhandene Revision 4. Die beiden Shader-Kuppeln von Momiji und Frostwerk bleiben bei Revision 1.\n\n'
docs+='Die Grundflächen sind gebaute Kartenflächen. KERN shadeLandscape bearbeitet ihre Materialien. Die beiden Meerflächen verwenden die vorhandenen Forma-Blöcke mit eigenem Material und einem Wellen-Shader. Pelagos behält die Unterwasserprojektion. Keine neue Höhenkarte und keine Änderung der Laufwege. Die 2.354 importierten Hafen-Meshes bleiben Entwürfe, darunter 1.350 Blüten- und Blattinstanzen mit Wind, 1.001 weitere Polyeder und drei Restmeshes. Sie sind keine freigegebenen Bibliotheksmodelle. Dynamische Zielgruppen behalten ihre Bindungen. Das Zusammenlegen der ähnlichen Materialslots würde unter anderem die Vegetation mit der Architektur mischen. Die Sirocco-Kisten und Momiji-Ahorne sind die größten wiederholten Posten. Die Weltpakete instanzieren die Nahmodelle. Die drei geprüften Bibliotheksstufen bedeuten keinen automatischen LOD-Wechsel im Match. Bei einigen Fernmodellen bleibt die Dreieckszahl gleich, beim Gepäckwagen steigt sie durch die Vereinfachung um acht.\n\n'
docs+='## Bibliothek\n\nDie Spalte Quelle bezeichnet die zur Bearbeitung verwendete Forma-Revision. Alle 153 Stufen wurden gebaut, auditiert und als GLB zurückgelesen. Die Maßänderungen bleiben bei maximal vier Zentimetern pro Achse.\n\n| Modell | Asset-ID | Pin alt | Quelle | Pin neu | Nah / Mittel / Fern |\n|---|---|---:|---:|---:|---:|\n'
for(const x of models)docs+='| '+[x.name,x.id,x.rev,x.source,x.next,x.levels.map(l=>l.triangles).join(' / ')].join(' | ')+' |\n'
const labels=[]
for(let i=0;i<models.length;i+=5)labels.push(models.slice(i,i+5).map(x=>x.name).join(' · '))
for(const name of ['reference',...labels.map((_,i)=>'study'+i*5)])fs.copyFileSync('../agent-threejs-os/output/riptide-look/'+name+'.png',out+name+'.png')
fs.writeFileSync(out+'models.md',docs)
fs.writeFileSync(out+'index.html',fs.readFileSync(out+'template.txt','utf8').replace('ROWS',rows).replace('LABELS',JSON.stringify(labels)))
console.log(summary)
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH})
try{
 const page=await browser.newPage()
 await page.goto(pathToFileURL(out+'index.html').href)
 for(const mode of ['overview-','','match']){
  await page.selectOption('#view',mode)
  for(const button of await page.locator('#maps button').all()){
   await button.click()
   await page.evaluate(()=>Promise.all(Array.from(document.querySelectorAll('figure img'),img=>img.decode())))
  }
 }
 console.log('21 views OK')
}finally{await browser.close()}
