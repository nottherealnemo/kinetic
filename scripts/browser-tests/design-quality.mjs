/** Kinetic-specific regressions found during the design-quality review. */
export async function designQualityTests({open,ev,key,click,center,check,cdp,until,ORIGIN}) {
  console.log('\n[design quality and navigation state]');
  for(const theme of ['light','dark']) for(const width of [320,390,768,1440]) {
    await open('pattern=analytics-dashboard',width,1000,theme);
    check(`Analytics ${width}px ${theme} leads with labeled sample data, without a decorative hero`,await ev(`!!document.querySelector('[data-demo-notice]') && !document.querySelector('.kx-dashboard-hero') && document.querySelectorAll('.kx-dashboard-kpis .kx-stat-card').length===3 && document.documentElement.scrollWidth<=innerWidth`));
  }
  for(const [pattern,first,last] of [['project-record','pr-details','pr-team'],['settings-page','sp-p1','sp-p3']]) {
    await open('pattern='+pattern,390,900);
    await ev(`document.querySelector('[role=tab][aria-controls="${first}"]').focus()`);
    await key('End');
    check(`${pattern} keyboard tab writes its panel to the URL`,await ev(`new URL(location.href).searchParams.get('section')==='${last}' && !document.getElementById('${last}').hidden`));
    await open('pattern='+pattern+'&section='+last,390,900,'dark');
    check(`${pattern} restores a deep-linked panel`,await ev(`!document.getElementById('${last}').hidden && document.querySelector('[aria-controls="${last}"]').getAttribute('aria-selected')==='true'`));
    await click(...await center(`[role=tab][aria-controls="${first}"]`));
    await cdp('Runtime.evaluate',{expression:'history.back()'});
    await until(`!document.getElementById('${last}').hidden`);
    check(`${pattern} Back restores the panel and roving focus`,await ev(`!document.getElementById('${last}').hidden && document.activeElement.getAttribute('aria-controls')==='${last}'`));
    await open('pattern='+pattern+'&section=invalid',390,900);
    check(`${pattern} ignores an unknown panel id`,await ev(`!document.getElementById('${first}').hidden`));
  }
  await open('pattern=searchable-records&q=auth&owner=Minh%20Tran&status=live&sort=name&dir=ascending&page=2',390,1000);
  await until('document.querySelector("#rec-pages").dataset.kxWired === "true"');
  check('Record filters restore validated URL state and clamp the page',await ev(`document.querySelector('#rec-q').value==='auth' && document.querySelector('#rec-owner').value==='Minh Tran' && document.querySelector('#rec-status').value==='live' && document.querySelector('#rec-table').textContent.includes('auth-service') && new URL(location.href).searchParams.get('page')===null`));
  await ev(`document.querySelector('#rec-q').focus();document.querySelector('#rec-q').select()`);
  await cdp('Input.insertText',{text:'docs'});
  await until(`new URL(location.href).searchParams.get('q')==='docs'`);
  check('Typing a record search updates the URL after filtering',await ev(`new URL(location.href).searchParams.get('q')==='docs' && document.querySelector('#rec-table').textContent.includes('No projects')`));
  await cdp('Runtime.evaluate',{expression:'history.back()'});
  await until(`document.querySelector('#rec-q').value==='auth'`);
  check('Record Back restores controls and matching rows',await ev(`document.querySelector('#rec-q').value==='auth' && document.querySelector('#rec-table').textContent.includes('auth-service')`));
  await open('pattern=searchable-records&status=unknown&owner=unknown&sort=unknown&page=-4',390,1000);
  await until('document.querySelector("#rec-pages").dataset.kxWired === "true"');
  check('Record URL rejects unknown options and negative pages',await ev(`document.querySelector('#rec-owner').value==='' && document.querySelector('#rec-status').value==='' && document.querySelector('#rec-pages [aria-current]').textContent==='1'`));

  await open('pattern=team-members',390,1000);
  await until('!!document.querySelector(".kx-avatar")');
  check('Team-member avatars use one-letter initials',await ev(`[...document.querySelectorAll('.kx-avatar')].every(e=>e.textContent.trim().length===1)`));

  await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await cdp('Page.navigate',{url:ORIGIN+'/gallery/?filter=date%20picker&theme=dark#/'});
  await until(`document.querySelector('#page h1')?.textContent==='Kinetic component library'`);
  check('Gallery entry restores the catalog filter and accurate release version',await ev(`document.querySelector('#nav-search').value==='date picker' && document.querySelector('#page .page-meta').textContent.includes('0.2.0-rc.1') && !document.querySelector('.page-eyebrow')`));
  await ev(`document.querySelector('#nav-search').focus();document.querySelector('#nav-search').select()`);
  await cdp('Input.insertText',{text:'calendar'});
  await until(`new URL(location.href).searchParams.get('filter')==='calendar'`);
  check('Gallery filter writes a shareable URL and keeps typing focus',await ev(`new URL(location.href).searchParams.get('filter')==='calendar' && document.activeElement.id==='nav-search'`));
  await cdp('Emulation.setDeviceMetricsOverride',{width:320,height:1000,deviceScaleFactor:1,mobile:false});
  await click(...await center('#menu-toggle'));
  await ev(`document.querySelector('#nav-search').focus();document.querySelector('#nav-search').select()`);
  await cdp('Input.insertText',{text:'button'});
  await until(`new URL(location.href).searchParams.get('filter')==='button'`);
  check('Phone menu exposes the catalog filter for keyboard typing',await ev(`document.querySelector('#sidebar').getAttribute('data-open')==='true' && new URL(location.href).searchParams.get('filter')==='button' && document.activeElement.id==='nav-search'`));
  await cdp('Page.navigate',{url:ORIGIN+'/gallery/#/guides/build-screen'});
  await until(`!!document.querySelector('.doc-prose a[href="#/guides/design-quality"]')`);
  check('Documentation cross-links resolve inside the gallery',await ev(`!!document.querySelector('.doc-prose a[href="#/guides/design-quality"]')`));
  await click(...await center('.doc-prose a[href="#/guides/design-quality"]'));
  await until(`document.querySelector('#page h1')?.textContent==='Design quality'`);
  check('The design-quality guide opens from the walkthrough on a phone',await ev(`location.hash==='#/guides/design-quality' && document.querySelector('#page h1')?.textContent==='Design quality'`));
  check('Public rubric links retain their external origin',await ev(`!!document.querySelector('.doc-prose a[href="https://github.com/gwevans/skills/blob/main/skills/deslop-ui/SKILL.md"]')`));
}
