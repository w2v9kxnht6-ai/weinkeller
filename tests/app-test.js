// Test der Weinkeller-App mit erfundenen Testdaten (keine echten Daten, kein Netz).
// Aufruf: node tests/app-test.js   (braucht Playwright mit Chromium)
const {chromium,devices}=require('playwright');
const path=require('path');
const FILE='file://'+path.resolve(__dirname,'..','weinkeller-app2.html');
const Y=new Date().getFullYear();
let rows=[],id=1;
function add(o,n,pos){for(let i=0;i<n;i++)rows.push(Object.assign({id:id++,position:Array.isArray(pos)?pos[i]:pos,flaschengroesse:'0.75L',ring:null,notiz:null,wert_geprueft_am:null,kaufdatum:null,haendler:null},o))}
add({produzent:'Testgut A',weinname:'Rotwein Reserve',jahrgang:2020,weinart:'Rotwein',land:'Frankreich',region:'Bordeaux',rebsorten:['Merlot'],einkaufspreis:30,aktueller_wert:40,trinkreife_start:'2026',trinkreife_ende:'2040',ratings:'RP:91-93|JR:16'},3,['A1','OWC','OWC']);
rows[2].einkaufspreis=32; // unterschiedlicher EK in einer Gruppe
add({produzent:'Testgut B',weinname:'Weißwein',jahrgang:2024,weinart:'Weißwein',land:'Österreich',region:'Kamptal',rebsorten:['Grüner Veltliner'],einkaufspreis:10,aktueller_wert:12,trinkreife_start:'2025',trinkreife_ende:String(Y),kaufdatum:Y+'-03-01',haendler:'Weingut'},2,'Vor Regal');
add({produzent:'Testgut C',weinname:'Geschenk',jahrgang:2019,weinart:'Rotwein',land:'Italien',region:'Toskana',rebsorten:['Sangiovese'],einkaufspreis:0,aktueller_wert:60,trinkreife_start:'2022',trinkreife_ende:'2030',haendler:'Geschenk'},1,'B2');
add({produzent:'Testgut D',weinname:'Primeur',jahrgang:2025,weinart:'Rotwein',land:'Frankreich',region:'Bordeaux',rebsorten:['Merlot'],einkaufspreis:20,aktueller_wert:20,trinkreife_start:'2030',trinkreife_ende:'2045',kaufdatum:Y+'-06-01',haendler:'Millesima'},2,'LIEFERUNG');
add({produzent:'Testgut E',weinname:'Getrunken',jahrgang:2018,weinart:'Rotwein',land:'Österreich',region:'Neusiedlersee',rebsorten:['Zweigelt'],einkaufspreis:15,aktueller_wert:15,getrunken_am:Y+'-11-01',eigene_bewertung:null},1,'GETRUNKEN');
const byId=i=>rows.find(r=>r.id===i);
let fails=0;function ok(c,m){console.log((c?'OK   ':'FAIL ')+m);if(!c)fails++}
(async()=>{
  const b=await chromium.launch();const ctx=await b.newContext({...devices['iPhone 13']});const p=await ctx.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  const sess={access_token:'x',refresh_token:'y',token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+36000,user:{id:'u',email:'t@example.org',aud:'authenticated'}};
  await p.addInitScript(s=>localStorage.setItem('sb-cdxmdavnspgczenhgjmk-auth-token',s),JSON.stringify(sess));
  const T={weine:rows,anlaesse:[],anlass_flaschen:[]};let nid={anlaesse:1,anlass_flaschen:1};const uploads={};
  const pick=(tab,u)=>{const f=u.searchParams.get('id');if(!f)return T[tab];const ids=f.startsWith('eq.')?[+f.slice(3)]:f.slice(4,-1).split(',').map(Number);return T[tab].filter(r=>ids.includes(r.id))};
  await ctx.route('**/*',async r=>{const req=r.request(),u=new URL(req.url()),m=req.method();
    if(u.protocol==='file:')return r.continue();
    const single=(req.headers()['accept']||'').includes('vnd.pgrst.object');
    const send=(d,st)=>r.fulfill({status:st||200,contentType:'application/json',body:JSON.stringify(d)});
    if(u.pathname.startsWith('/storage/v1/object/sign/')){const path=decodeURIComponent(u.pathname.replace('/storage/v1/object/sign/',''));return send({signedURL:'/object/sign/'+path+'?token=t'})}
    if(u.pathname.startsWith('/storage/v1/object/')&&m==='POST'||m==='PUT'&&u.pathname.startsWith('/storage/v1/object/')){const path=decodeURIComponent(u.pathname.replace('/storage/v1/object/',''));uploads[path]=req.postDataBuffer()?req.postDataBuffer().toString('utf8'):'';return send({Key:path,Id:'x'})}
    if(u.pathname.startsWith('/storage/v1/'))return r.fulfill({status:200,contentType:'text/calendar',body:'BEGIN:VCALENDAR'});
    const mt=u.pathname.match(/\/rest\/v1\/(\w+)/);if(!mt||!T[mt[1]])return r.abort();const tab=mt[1];
    if(m==='GET')return send(T[tab]);
    if(m==='POST'){let b=JSON.parse(req.postData());const arr=Array.isArray(b)?b:[b];const out=arr.map(o=>{const row=Object.assign({id:nid[tab]++},tab==='anlaesse'?{status:'geplant',zeitplan_anpassung:{},weinkarte_pfad:null,kuehlschrank_temp:6,fahrer:0}:{reihenfolge:0,rolle:'normal',ergebnis:null,favorit:false,gang:null,servier_temp:null},o);T[tab].push(row);return row});return send(single?out[0]:out,201)}
    if(m==='PATCH'){const body=JSON.parse(req.postData());const out=pick(tab,u).map(x=>Object.assign(x,body));return send(single?out[0]:out)}
    if(m==='DELETE'){const del=pick(tab,u);T[tab]=T[tab].filter(x=>!del.includes(x));if(tab==='anlaesse')T.anlass_flaschen=T.anlass_flaschen.filter(x=>!del.some(d=>d.id===x.anlass_id));return r.fulfill({status:204,body:''})}
    return r.abort()});
  await p.goto(FILE);await p.waitForSelector('.row');
  // Legende und Sortierung
  await p.click('[data-act=legend]');ok(await p.isVisible('text=Jancis Robinson'),'Legende zeigt Kürzel');
  await p.click('[data-act=closesheet]');
  await p.click('[data-act=sort]');await p.click('[data-act=setsort][data-v="1"]');
  ok((await p.textContent('[data-act=sort]')).includes('Name'),'Sortierung per Auswahl');
  // Ring-Hinweis
  await p.click('.row:has-text("Testgut B")');
  ok(await p.isVisible('text=Vorschlag Ring Rosa'),'Ring-Vorschlag Rosa bei Trinkende '+Y);
  ok(await p.isVisible('text=Gekauft'),'Kaufdatum und Händler im Detail');
  await p.click('[data-act=sheet][data-v=edit]');
  ok((await p.inputValue('#f-ring'))==='Rosa','Vorschlag ins Formular übernommen');
  await p.check('#f-all');await p.click('#f-ok');await p.waitForTimeout(300);
  ok(byId(4).ring==='Rosa'&&byId(5).ring==='Rosa','Ring für beide Flaschen gespeichert');
  await p.click('[data-act=back]');
  // Blau ohne Grund wird abgelehnt
  await p.click('.row:has-text("Testgut A")');await p.click('[data-act=sheet][data-v=edit]');
  await p.click('[data-act=ringpick][data-v=Blau]');await p.click('#f-ok');
  ok(await p.isVisible('text=muss die Notiz'),'Blau ohne Grund abgelehnt');
  await p.fill('#f-notiz','Grund Blau: Test');await p.fill('#f-bis','2041+');await p.click('#f-ok');await p.waitForTimeout(300);
  ok(byId(1).ring==='Blau'&&byId(1).trinkreife_ende==='2041+'&&byId(2).ring===null,'Blau nur für gewählte Flasche');
  // Wert für Gruppe mit unterschiedlichem EK
  await p.click('[data-act=sheet][data-v=wert]');await p.fill('#f-wert','45,50');await p.fill('#f-quelle','Test');await p.click('#f-ok');await p.waitForTimeout(300);
  ok([1,2,3].every(i=>byId(i).aktueller_wert===45.5),'Wert für alle 3 Flaschen');
  ok(byId(3).wertsteigerung_absolut===13.5&&byId(1).wertsteigerung_absolut===15.5,'Wertsteigerung je EK richtig');
  await p.click('[data-act=back]');
  // Getrunken bearbeiten
  await p.click('[data-act=tab][data-v=getrunken]');await p.click('[data-act=genuss]');
  await p.fill('#f-pts','91');await p.fill('#f-note','Testnotiz');await p.click('#f-ok');await p.waitForTimeout(300);
  ok(byId(9).eigene_bewertung===91&&byId(9).genuss_notiz==='Testnotiz','Getrunken nachgetragen');
  // Übersicht: Budget und Geschenke
  await p.click('[data-act=tab][data-v=dash]');const t=await p.textContent('#app');
  ok(t.includes('Budget '+Y),'Budget sichtbar');
  ok(t.includes('ohne Geschenke'),'Einkauf ohne Geschenke');
  ok(/60 € von 1\s?\.?500 €/.test(t),'Budget-Summe (2×10 + 2×20 = 60 €)');
  // ---------- Anlässe (v2.10) ----------
  const tm=new Date();tm.setDate(tm.getDate()+1);const TM=tm.getFullYear()+'-'+String(tm.getMonth()+1).padStart(2,'0')+'-'+String(tm.getDate()).padStart(2,'0');
  await p.click('[data-act=annew]');
  await p.fill('#f-titel','Testprobe');await p.fill('#f-datum',TM);await p.fill('#f-zs','18:30');await p.fill('#f-zh','20:00');await p.fill('#f-pers','5');await p.fill('#f-fahr','2');await p.fill('#f-speise','Rind');
  await p.click('#f-ok');await p.waitForTimeout(300);
  ok(T.anlaesse.length===1&&T.anlaesse[0].personen===5&&T.anlaesse[0].zeit_start==='18:30','Anlass angelegt');
  ok(await p.isVisible('#anv h2:has-text("Testprobe")'),'Anlass-Ansicht geöffnet');
  await p.click('[data-act=anadd]');await p.fill('#anq','Testgut A');await p.waitForTimeout(100);
  await p.click('[data-act=anaddpick]');await p.waitForTimeout(300);
  ok(T.anlass_flaschen.length===1&&T.anlass_flaschen[0].wein_id===1&&T.anlass_flaschen[0].gang==='Hauptgang','Erreichbarste Flasche (A1, ID 1) als Hauptgang');
  await p.fill('#anq','Testgut B');await p.waitForTimeout(100);await p.click('[data-act=anaddpick]');await p.waitForTimeout(300);
  ok(T.anlass_flaschen.length===2&&T.anlass_flaschen[1].wein_id===4,'Weißwein hinzugefügt (ID 4)');
  await p.click('[data-act=closesheet]');
  ok(await p.isVisible('text=Weiß oder Rosé nach Rot'),'Warnung Reihenfolge');
  ok(await p.isVisible('text=Highlight (Blau)'),'Warnung Blau');
  ok(await p.isVisible('text=Menge: passt'),'Mengenrechner');
  await p.click('[data-act=anmv][data-id="2"][data-v="-1"]');await p.waitForTimeout(300);
  ok(T.anlass_flaschen.find(f=>f.id===2).reihenfolge===1&&T.anlass_flaschen.find(f=>f.id===1).reihenfolge===2,'Reihenfolge gespeichert');
  ok(!(await p.isVisible('text=Weiß oder Rosé nach Rot')),'Warnung nach Umsortieren weg');
  const plan=await p.textContent('#anv');
  ok(plan.includes('Weißwein 2024 in den Kühlschrank')&&plan.includes('15:4'),'Zeitplan: Weißwein in den Kühlschrank am Nachmittag');
  ok(!plan.includes('Rotwein Reserve 2020 in den Kühlschrank'),'Zeitplan: keine Kühlschritte unter 15 Minuten');
  await p.click('[data-act=anstep]:has-text("Weißwein 2024 in den Kühlschrank")');await p.fill('#f-time','15:00');await p.click('#f-ok');await p.waitForTimeout(300);
  ok(Object.values(T.anlaesse[0].zeitplan_anpassung).includes('15:00')&&(await p.isVisible('text=Zeit angepasst')),'Schritt verschoben');
  await p.click('[data-act=anics]');await p.waitForSelector('a.btn:has-text("In den Kalender")');const pop=ctx.waitForEvent('page');await p.click('a.btn:has-text("In den Kalender")');const pg=await pop;await p.waitForTimeout(300);
  const ics=uploads['weinkarten/kalender/anlass-1.ics']||'';
  ok(ics.includes('BEGIN:VEVENT')&&ics.includes('TRIGGER:PT0M')&&ics.includes('DTSTART:'+TM.replace(/-/g,'')+'T150000'),'Kalenderdatei mit Alarm und angepasster Zeit');
  ok(pg.url().includes('/object/sign/weinkarten/kalender/anlass-1.ics'),'Kalender über signierte Adresse geöffnet');await pg.close();
  await p.click('#anv [data-act=open][data-sel="4"]');ok(await p.isVisible('#dt .btl.on:has-text("ID 4")'),'Tipp auf Wein öffnet Wein-Detail mit der reservierten Flasche');
  await p.click('#dt [data-act=back]');await p.click('#anv [data-act=anf][data-id="2"]');ok(await p.isVisible('text=Serviertemperatur'),'✎ öffnet Gang und Temperatur');await p.click('[data-act=closesheet]');
  await p.click('[data-act=anback]');await p.click('[data-act=tab][data-v=keller]');
  ok(await p.isVisible('.banner:has-text("Testprobe")'),'Banner im Keller');
  await p.click('[data-act=filter][data-v=res]');
  ok((await p.locator('.row').count())===2&&(await p.isVisible('.tag:has-text("1 von 3")')),'Filter Reserviert und Etikett 1 von 3');
  await p.click('[data-act=filter][data-v=alle]');
  await p.click('.row:has-text("Testgut C")');await p.click('[data-act=reserve]');await p.check('#f-res');await p.click('#f-ok');await p.waitForTimeout(300);
  ok(T.anlass_flaschen.some(f=>f.wein_id===6&&f.rolle==='reserve'),'Reserve aus dem Wein-Detail');
  await p.click('[data-act=back]');await p.click('.banner');
  ok(await p.isVisible('text=Reserve bereithalten'),'Reserve im Zeitplan');
  await p.click('[data-act=anclose]');
  await p.click('[data-act=seg][data-id="1"][data-v=zurueck]');
  await p.fill('#pts-2','90');await p.fill('#note-2','frisch');await p.click('#cx-2 [data-act=fav]');
  await p.click('#f-ok');await p.waitForTimeout(500);
  ok(byId(4).position==='GETRUNKEN'&&byId(4).eigene_bewertung===90&&byId(4).getrunken_am===TM&&byId(4).ring===null,'Abschluss: getrunken mit Punkten und Anlassdatum');
  ok(byId(1).position==='A1'&&byId(6).position==='B2','Abschluss: zurück und Reserve bleiben liegen');
  ok(T.anlaesse[0].status==='abgeschlossen'&&T.anlass_flaschen.find(f=>f.id===2).favorit===true,'Anlass abgeschlossen, Favorit gespeichert');
  await p.click('[data-act=anback]');await p.click('[data-act=tab][data-v=getrunken]');
  ok(await p.isVisible('text=🏆 Favorit'),'Getrunken zeigt Anlass und Favorit');
  await p.click('[data-act=tab][data-v=trink]');await p.click('[data-act=tfilter][data-v=bp]');
  ok(await p.isVisible('.trow:has-text("Geschenk") >> text=beste Phase')&&!(await p.isVisible('.trow:has-text("Rotwein Reserve")')),'Beste Phase: Testgut C (2022–2030) ja, Testgut A (ab 2026) nein');
  await p.click('[data-act=tab][data-v=keller]');
  ok(await p.isVisible('.row:has-text("Testgut C") >> text=beste Phase')&&!(await p.isVisible('.row:has-text("Testgut A") >> text=beste Phase')),'Zeichen „beste Phase“ in der Kellerliste');
  await p.click('[data-act=fopen]');await p.click('[data-act=bptog]');await p.click('.sheet [data-act=fclose]');
  ok(await p.isVisible('.row:has-text("Testgut C")')&&!(await p.isVisible('.row:has-text("Testgut A")'))&&await p.isVisible('[data-act=bpclr]'),'Keller-Filter „Beste Phase“');
  await p.click('[data-act=bpclr]');
  ok(await p.isVisible('.row:has-text("Testgut A")'),'Keller-Filter „Beste Phase“ entfernt');
  await p.click('[data-act=legend]');await p.click('.sheet .x');
  ok(!(await p.isVisible('.sheet')),'Legende schließt über × oben');
  await p.click('[data-act=legend]');await p.mouse.click(195,20);
  ok(!(await p.isVisible('.sheet')),'Legende schließt bei Tipp daneben');
  await p.click('[data-act=legend]');await p.click('.sheet h2');
  ok(await p.isVisible('.sheet'),'Tipp in die Legende schließt nicht');
  await p.click('.sheet .x');
  await p.click('[data-act=tab][data-v=getrunken]');await p.click('.drow:has-text("Testgut E") .name');
  ok(await p.isVisible('text=Neusiedlersee')&&await p.isVisible('text=Getrunken bearbeiten')&&!(await p.isVisible('.actions [data-v=drink]')),'Getrunken: Detail mit Weindaten, ohne Austrinken');
  await p.click('[data-act=back]');
  ok(await p.isVisible('.drow:has-text("Testgut E")'),'Zurück zur Getrunken-Liste');
    ok(errs.length===0,'keine JavaScript-Fehler '+errs.join(' | '));
  await b.close();console.log(fails?fails+' Fehler':'Alle Tests bestanden');process.exit(fails?1:0);
})();
