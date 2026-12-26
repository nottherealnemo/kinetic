/** Release contracts that must survive combining the complete catalog. */
export async function releaseTests({open,ev,key,click,center,check,cdp,until,ORIGIN}) {
  console.log('\n[release compatibility and narrow layouts]');
  for(const theme of ['light','dark']) for(const touch of [false,true]) {
    await cdp('Emulation.setTouchEmulationEnabled',{enabled:touch,maxTouchPoints:1});
    await open('pattern=sign-in-page',320,844,theme);
    check(`Sign-in at 320px ${theme}, ${touch?'touch':'mouse'} fits its gutters`,await ev('document.documentElement.scrollWidth <= innerWidth && document.querySelector(".si > .kx-card").getBoundingClientRect().right <= innerWidth - 15'));
  }
  await cdp('Emulation.setTouchEmulationEnabled',{enabled:false,maxTouchPoints:1});
  for(const theme of ['light','dark']) for(const width of [320,390]) {
    await open('component=date-picker&story=range',width,600,theme);
    await ev('Object.assign(document.querySelector(".kx-date-picker").style,{position:"fixed",bottom:"70px",left:"16px",width:(innerWidth-32)+"px"})');
    await click(...await center('.kx-date-picker-trigger'));
    const rect=await ev('(()=>{const p=document.querySelector(".kx-date-picker-popover").getBoundingClientRect(),f=document.activeElement.getBoundingClientRect();return {p:[p.top,p.bottom],f:[f.top,f.bottom],h:innerHeight}})()');
    check(`Date Picker ${width}px ${theme} flips above a fixed field and keeps focus visible`,rect.p[0]>=0&&rect.p[1]<=rect.h&&rect.f[0]>=0&&rect.f[1]<=rect.h,JSON.stringify(rect));
    await key('Escape');check('Escape restores the date trigger',await ev('document.activeElement.matches(".kx-date-picker-trigger")'));
  }
  await open('component=event-calendar&story=month',1024,900);
  const api=await ev(`(async()=>{const m=await import('${ORIGIN}/components/event-calendar/event-calendar.js');const host=document.createElement('div');host.id='modern-test';document.getElementById('stage').append(host);window.modern=m.createEventCalendar(host,{date:'2027-01-12',today:'2027-01-12',view:'month',events:[{id:'e1',title:'Sample review',date:'2027-01-12',start:'10:00',minutes:30}]});window.calendarOpen=[];host.addEventListener('kx-event-calendar-open',e=>calendarOpen.push(e.detail.id));return [typeof m.initCalendars,typeof m.setCalendarEvents,typeof m.createEventCalendar,!!document.querySelector('.kx-calendar[data-kx-wired]'),modern.focusEvent('e1')];})()`);
  check('Both Calendar APIs coexist and modern focusEvent finds the event',JSON.stringify(api)==='["function","function","function",true,true]',JSON.stringify(api));
  await key('Enter');check('Modern Calendar activates with Enter and reports its own event',await ev('calendarOpen.join() === "e1"'));
  await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await ev('modern.set({view:"day"})');
  await until('!!document.querySelector(".kx-event-calendar-day")');
  check('Modern Calendar changes view without animation under reduced motion',await ev('modern.view === "day" && !document.querySelector("#modern-test").getAnimations({subtree:true}).some(a=>a.playState === "running")'));
  await cdp('Emulation.setEmulatedMedia',{features:[]});

  await open('component=editable-table&story=log',1024,900);
  const edited=await ev(`(async()=>{const {createEditableTable}=await import('${ORIGIN}/components/editable-table/editable-table.js');const el=document.createElement('div');el.id='editable-test';document.getElementById('stage').append(el);window.edits=[];el.addEventListener('kx-editable-table-change',e=>edits.push(e.detail));window.editable=createEditableTable(el,{label:'Release table',columns:[{id:'text',name:'Text',type:'text'}],rows:[{id:'r1',cells:{text:'Start'}}]});return !!el.querySelector('textarea,input');})()`);
  check('Editable Table constructs independently from documented data',edited);
  await ev('document.querySelector("#editable-test textarea, #editable-test input:not([type=checkbox])").focus()');
  await cdp('Input.insertText',{text:' edited'});await key('Tab');
  check('Editable Table reports a cell edit and preserves the row identity',await ev('edits.some(e=>e.kind==="cell" && e.data.rows[0].id==="r1" && e.data.rows[0].cells.text.includes("edited"))'));

  await open('component=emoji-picker&story=common',390,900);
  await until('!!document.querySelector(".kx-emoji-picker-search")');
  await ev('window.emoji=[];document.addEventListener("kx-emoji-select",e=>emoji.push(e.detail));document.querySelector(".kx-emoji-picker-search").focus()');
  await cdp('Input.insertText',{text:'smile'});await key('ArrowDown');await key('Enter');
  check('Emoji search can select a named result with the keyboard',await ev('emoji.length === 1 && !!emoji[0].name && !!emoji[0].emoji'));

  await open('component=reactions&story=toggle',390,900);
  await ev('document.querySelector(".kx-reaction").focus()');await key('Enter');
  check('Reaction keyboard toggle updates its pressed state and count',await ev('document.querySelector(".kx-reaction").getAttribute("aria-pressed") === "false" && document.querySelector(".kx-reaction").textContent.includes("2")'));

  await open('component=transcript&story=waiting',390,900);
  const safe=await ev(`(async()=>{const {createTranscript}=await import('${ORIGIN}/components/transcript/transcript.js');const t=createTranscript(document.getElementById('tr2'));t.add({name:'Sample speaker',text:'<img src=x onerror=alert(1)>',done:true});return document.getElementById('tr2').textContent.includes('<img')&&!document.getElementById('tr2').querySelector('img');})()`);
  check('Transcript renders untrusted text as text and finishes loading',safe);

  await open('component=image-viewer&story=group',390,900);
  await click(...await center('.kx-attachment-image'));
  await until('!!document.querySelector(".kx-image-viewer[open]")');
  const before=await ev('document.querySelector(".kx-image-viewer-count").textContent');
  await key('ArrowRight');
  check('Image Viewer keyboard navigation advances within its group',await ev('document.querySelector(".kx-image-viewer-count").textContent')!==before);
  await click(...await center('[data-view="zoom"]'));
  check('Image Viewer can show the larger original at actual size',await ev('document.querySelector(".kx-image-viewer").hasAttribute("data-actual")'));
  let inside=true;for(let i=0;i<9;i++){await key('Tab');inside&&=await ev('!!document.activeElement.closest(".kx-image-viewer")')}
  check('Image Viewer keeps Tab within the modal',inside);
  await key('Escape');check('Image Viewer Escape restores the thumbnail link',await ev('document.activeElement.matches(".kx-attachment-image")'));

  await open('component=window-layers&story=windows',1024,900);
  await click(...await center('.kx-chat-launcher'));
  await click(...await center('[data-opens="#wl-form"]'));
  check('Opening a modal minimizes the older assistant panel',await ev('document.getElementById("wl-form").open && !document.getElementById("assistant").open'));
  await key('Escape');
  await click(...await center('[data-opens="#wl-ask"]'));
  await ev('document.getElementById("wl-form").showModal()');
  check('A must-answer dialog blocks another modal and preserves safe Cancel focus',await ev('document.getElementById("wl-ask").open && !document.getElementById("wl-form").open && document.activeElement.value === "cancel"'));
  await key('Escape');
}
