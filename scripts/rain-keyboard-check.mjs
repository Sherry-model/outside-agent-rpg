// Run from the project root after building: node --import tsx scripts/rain-keyboard-check.mjs
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {schedulerJourney} from '../tests/helpers/scheduler.ts';
import {createSave} from '../src/life/saves.ts';

const browser=await chromium.launch();
try {
  const page=await browser.newPage({offline:true});
  await page.goto(pathToFileURL('OUTSIDE.html').href);
  const key=k=>page.keyboard.press(k);
  const phase=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()).phase);
  for(const [seed,button,choice] of [[42,'ArrowLeft','sample'],[17,'ArrowRight','only']]){
    const ad=schedulerJourney(seed,'days_cat',{line:'c',overrides:{boot_message:'boot_check'}});
    await page.locator('[data-act=saves],[data-action=saves]').first().click();
    await page.locator('input[type=file]').setInputFiles({
      name:'ad.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(createSave(ad))),
    });
    await page.locator('dialog[open]').waitFor({state:'detached'});
    await key('4');
    await key(button);
    assert(await page.locator('[data-rain]:focus').count());
    const sample=page.locator('[data-pilot-choice$="_sample"]');
    assert.equal(await sample.isEnabled(),choice==='sample');
    await key('2');
    if(choice==='only'){
      assert.equal(await phase(),'event');
      await key('1');
    }
    assert.equal(await phase(),'resolution');
    assert.equal(await page.locator('[data-cart]').getAttribute('data-cart'),choice==='sample'?'inside':'outside');
  }
} finally { await browser.close(); }
