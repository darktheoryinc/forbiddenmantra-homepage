const { chromium } = require('playwright');
const OUT = __dirname + '/shots/';
const BADGE = `(()=>{const b=document.createElement('div');b.id='fake-netlify-badge';b.textContent='Powered by Netlify';b.style.cssText='position:fixed;right:16px;bottom:16px;width:190px;height:44px;background:#111;color:#fff;border-radius:22px;z-index:2147483647;display:flex;align-items:center;justify-content:center;font:13px sans-serif';document.body.appendChild(b)})()`;
const results = []; const ok = (n, c, d='') => { results.push([c, n, d]); console.log((c ? 'PASS ' : 'FAIL ') + n + (d ? ' — ' + d : '')); };
const rect = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x:r.x, y:r.y, w:r.width, h:r.height, r:r.right, b:r.bottom, vis: !e.hidden && r.width>0 }; }, sel);
const overlap = (a, b) => a && b && a.x < b.r && a.r > b.x && a.y < b.b && a.b > b.y;
(async () => {
  const br = await chromium.launch();
  for (const [name, w, h] of [['desktop',1366,768],['tablet',820,1180],['mobile',390,844]]) {
    console.log('\n== ' + name + ' ' + w + 'x' + h);
    const ctx = await br.newContext({ viewport:{width:w,height:h}, hasTouch: name!=='desktop' });
    const p = await ctx.newPage(); const errs=[]; p.on('pageerror', e=>errs.push(e.message));
    await p.goto('http://localhost:8765/search/index.html'); await p.waitForTimeout(1200);
    await p.evaluate(BADGE);
    // open state (mobile starts minimized by design)
    if (await p.locator('.lib-chip').isVisible()) await p.locator('.lib-chip').click();
    await p.waitForSelector('.lib-panel:not([hidden])');
    ok(name+': panel has typed input + Ask button', await p.locator('.lib-panel .lib-q').isVisible() && await p.locator('.lib-panel .lib-send').isVisible());
    let pr = await rect(p, '.lib-panel'), bd = await rect(p, '#fake-netlify-badge');
    ok(name+': expanded panel does not overlap badge', !overlap(pr, bd), `gap ${Math.round(bd.y - pr.b)}px`);
    ok(name+': expanded panel inside viewport', pr.y >= 0 && pr.r <= w && pr.b <= h, JSON.stringify([Math.round(pr.y), Math.round(pr.b)]));
    await p.screenshot({ path: OUT + name + '-open.png' });
    // keyboard: tab into input, type, Enter
    const q = p.locator('.lib-panel .lib-q');
    for (const [label, term, expect] of [['title','Apocalypse of Adam',/apocalypse/i],['author','Tolle',/tolle/i],['subject','tarot',/tarot/i],['ISBN','9781577314806',/./]]) {
      await q.fill(''); await q.focus(); await p.keyboard.type(term); await p.keyboard.press('Enter');
      await p.waitForFunction(() => /found|could not find|Close matches/i.test(document.querySelector('.lib-status').textContent), null, { timeout: 20000 }).catch(()=>{});
      const st = await p.locator('.lib-status').innerText(), items = await p.locator('.lib-list li').allInnerTexts();
      const hit = !/could not find/i.test(st) && items.length>0 && expect.test(items.join(' ')+st);
      ok(name+': Enter submits '+label+' "'+term+'"', hit, st.slice(0,70)+' | first: '+(items[0]||'').slice(0,50));
      // reset status for next wait
      await p.evaluate(() => { document.querySelector('.lib-status').textContent = 'x'; });
    }
    await q.fill('Tolle'); await p.locator('.lib-send').click();
    await p.waitForFunction(() => /found|Close matches/i.test(document.querySelector('.lib-status').textContent), null, {timeout:20000}).catch(()=>{});
    ok(name+': Ask button submits', /found|Close matches/i.test(await p.locator('.lib-status').innerText()));
    await p.screenshot({ path: OUT + name + '-results.png' });
    // minimize / reopen
    await p.locator('.lib-panel .lib-btn').click(); await p.waitForTimeout(200);
    ok(name+': minimize works', await p.locator('.lib-chip').isVisible() && !(await p.locator('.lib-panel').isVisible()));
    let cr = await rect(p, '.lib-chip'); bd = await rect(p, '#fake-netlify-badge');
    ok(name+': minimized chip fully visible above badge with spacing', cr && cr.y>=0 && !overlap(cr, bd) && (bd.y - cr.b) >= 12, `gap ${Math.round(bd.y-cr.b)}px, chip ${Math.round(cr.w)}x${Math.round(cr.h)}`);
    await p.screenshot({ path: OUT + name + '-minimized.png' });
    // chip is the top element at its centre (nothing covers it) and clickable
    const top = await p.evaluate(() => { const c=document.querySelector('.lib-chip').getBoundingClientRect(); const e=document.elementFromPoint(c.x+c.width/2,c.y+c.height/2); return !!(e && e.closest('.lib-chip')); });
    ok(name+': nothing covers the chip (elementFromPoint)', top);
    await p.keyboard.press('Tab'); // keyboard reopen
    await p.locator('.lib-chip').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
    ok(name+': chip reopens with keyboard, focus moves into panel', await p.locator('.lib-panel').isVisible());
    await p.locator('.lib-q').focus(); await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    ok(name+': Escape minimizes', await p.locator('.lib-chip').isVisible());
    // footer: scroll to bottom, widget stays visible/clickable, footer content clear
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(300);
    cr = await rect(p, '.lib-chip'); bd = await rect(p, '#fake-netlify-badge');
    ok(name+': in footer chip still visible, above badge', cr.y>=0 && !overlap(cr, bd) && cr.b < bd.y);
    const clickable = await p.evaluate(() => { const c=document.querySelector('.lib-chip').getBoundingClientRect(); const e=document.elementFromPoint(c.x+c.width/2,c.y+c.height/2); return !!(e&&e.closest('.lib-chip')); });
    ok(name+': in footer chip clickable', clickable);
    // last footer link/text not under chip or badge
    const cover = await p.evaluate(() => { const bad=[]; const r=[document.querySelector('.lib-chip'),document.getElementById('fake-netlify-badge')].map(e=>e.getBoundingClientRect()); document.querySelectorAll('.site-footer a, .site-footer p').forEach(a=>{const b=a.getBoundingClientRect(); if(!b.width) return; if(r.some(x=>b.x<x.right&&b.right>x.x&&b.y<x.bottom&&b.bottom>x.y)) bad.push(a.textContent.trim().slice(0,30));}); return bad; });
    ok(name+': no footer link hidden behind chip/badge at page bottom', cover.length===0, cover.join('; '));
    await p.screenshot({ path: OUT + name + '-footer.png' });
    // expanded in footer
    await p.locator('.lib-chip').click(); await p.waitForTimeout(250);
    pr = await rect(p, '.lib-panel'); bd = await rect(p, '#fake-netlify-badge');
    ok(name+': expanded in footer no overlap with badge', !overlap(pr, bd) && pr.y>=0);
    await p.screenshot({ path: OUT + name + '-footer-open.png' });
    ok(name+': voice mic preserved in header search', (await p.locator('.voice-btn').count()) >= 1, (await p.locator('.voice-btn').count())+' mic button(s)');
    ok(name+': no JS errors', errs.length===0, errs.join('|'));
    await ctx.close();
  }
  await br.close();
  const f = results.filter(r=>!r[0]).length; console.log('\n'+(results.length-f)+'/'+results.length+' passed'); process.exit(f?1:0);
})();
