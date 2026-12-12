const assert = require('node:assert/strict');
const {inspect,coverage} = require('./ui-layout.cjs');
(async () => {
  const browser = await require('playwright').chromium.launch({executablePath:process.env.CAFFOOT_CHROMIUM_PATH});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844}});
    await page.setContent(`<style>body{margin:0}form{display:flex;gap:7px;width:300px;background:white}
      button{color:black;background:white;height:44px}</style><form><button>Save</button><button>Cancel</button></form>`);
    const fixture = {id:'sample',role:'editor',root:'form',required:'button',width:390,theme:'light',cap:580,
      rules:{':scope':{css:{gap:'7px'}},'button:first-child':{contrast:true,text:'Save',min:{height:44}}}};
    const read = async () => (await page.evaluate(inspect,fixture)).failures;
    assert.deepEqual(await read(),[]);
    await page.addStyleTag({content:'form{gap:0;width:590px}button{color:#aaa;height:38px}button+button{margin-left:-8px}'});
    await page.locator('button').first().evaluate(node => node.textContent='save');
    const failures = JSON.stringify(await read());
    for (const issue of ['maximum 580','no overlap','7px','contrast','Save','>= 44']) assert.ok(failures.includes(issue),failures);
    assert.equal(coverage(['sample'],new Set()).length,6);
    await page.locator('form').evaluate(node => node.remove());
    assert.match(JSON.stringify(await read()),/visible fixture/);
  } finally { await browser.close(); }
})();
