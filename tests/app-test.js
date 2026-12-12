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
  await p.route('**/*',async r=>{const u=new URL(r.request().url()),m=r.request().method();
    if(u.protocol==='file:')return r.continue();
    if(!u.pathname.includes('/rest/v1/weine'))return r.abort();
    if(m==='GET')return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(rows)});
    if(m==='PATCH'){const f=u.searchParams.get('id');let ids=[];
      if(f.startsWith('eq.'))ids=[+f.slice(3)];else ids=f.slice(4,-1).split(',').map(Number);
      const body=JSON.parse(r.request().postData());const out=ids.map(i=>Object.assign(byId(i),body));
      const single=(r.request().headers()['accept']||'').includes('vnd.pgrst.object');
      return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(single?out[0]:out)})}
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
    ok(errs.length===0,'keine JavaScript-Fehler '+errs.join(' | '));
  await b.close();console.log(fails?fails+' Fehler':'Alle Tests bestanden');process.exit(fails?1:0);
})();
