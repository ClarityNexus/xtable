import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * 执行 Node 与 jsdom 冒烟夹具，收集完整消费端的直接 CJS 加载失败
 * @param {Pick<import('./package-prepare.mjs').InstalledVerificationContext, 'consumer' | 'sharedConsumer' | 'pluginConsumer' | 'isolatedPlugins' | 'localePackages' | 'domains' | 'pluginNames' | 'dependencies'>} context - 完整模式创建的消费端、插件信息和安装依赖
 * @returns {{name: string, error: string}[]} 直接 CJS 加载失败的包名及标准错误文本，其他检查失败时抛出异常
 */
export function verifyRuntime({
  consumer,
  sharedConsumer,
  pluginConsumer,
  isolatedPlugins,
  localePackages,
  domains,
  pluginNames,
  dependencies,
}) {
  for (const { directory, domain, exportName } of isolatedPlugins) {
    const id = `@claritynexus/plugin-${domain}`;

    const others = [
      'xtable',
      ...domains.map((item) => `plugin-${item}`),
      'plugin-master-detail',
    ].filter((name) => name !== `plugin-${domain}`);

    writeFileSync(
      resolve(directory, 'smoke.mjs'),
      `import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
const require=createRequire(import.meta.url);
for(const name of ${JSON.stringify(others)}) {
 assert.throws(()=>import.meta.resolve('@claritynexus/'+name),{code:'ERR_MODULE_NOT_FOUND'});
 assert.throws(()=>require.resolve('@claritynexus/'+name),{code:'MODULE_NOT_FOUND'});
}
const dom=new JSDOM('<!doctype html><html><body></body></html>',{pretendToBeVisual:true});
for(const name of ['window','document','navigator','Element','HTMLElement','SVGElement','Node','MutationObserver','getComputedStyle','requestAnimationFrame','cancelAnimationFrame']) Object.defineProperty(globalThis,name,{configurable:true,writable:true,value:typeof dom.window[name]==='function'&&['getComputedStyle','requestAnimationFrame','cancelAnimationFrame'].includes(name)?dom.window[name].bind(dom.window):dom.window[name]});
globalThis.ResizeObserver=class {observe(){}unobserve(){}disconnect(){}};
try {
 const esm=await import('${id}');const cjs=require('${id}');
 for(const api of [esm,cjs]) {
  const plugin=api.${exportName};assert.equal(plugin.apiVersion,1);assert.equal(typeof plugin.setup,'function');assert.equal(typeof plugin.name,'string');
  switch(${JSON.stringify(domain)}) {
   case 'pivot': {const result=api.buildPivot({rows:['region'],values:[{field:'amount',aggregate:'sum'}]},[{region:'East',amount:1}],[{prop:'region'},{prop:'amount'}]);assert.ok(result.rows.length);break;}
   case 'range': assert.equal(api.summarizeRanges([{rowStart:0,rowEnd:0,columnStart:0,columnEnd:0,keys:['amount']}],[{amount:2}],[{prop:'amount'}]).sum,2);break;
   case 'find': assert.equal(api.replaceFindText('East','East','West'),'West');break;
   case 'format': assert.ok(api.applyRules([],1,{min:0,max:2,counts:new Map()}));break;
   case 'sparkline': assert.ok(api.Sparkline);break;
   case 'export': assert.ok(api.generateCsv({columns:[{prop:'amount'}],data:[{amount:2}]}).includes('2'));break;
   case 'master-detail': {const session=api.createMasterDetailSession({detailColumns:[{prop:'sku'}],detailFetcher:()=>[{sku:'A'}]});assert.equal(typeof session.expand,'function');break;}
  }
 }
 assert.equal(esm.${exportName}.name,cjs.${exportName}.name);
 assert.deepEqual(Object.keys(esm).filter(key=>key!=='default').sort(),Object.keys(cjs).filter(key=>key!=='default'&&key!=='__esModule').sort());
} finally {dom.window.close();}
`,
    );
    execFileSync('node', ['smoke.mjs'], { cwd: directory, stdio: 'inherit' });
    writeFileSync(
      resolve(directory, 'bundle.mjs'),
      `import {${exportName}} from '${id}';console.log(${exportName}.name);`,
    );
    writeFileSync(
      resolve(directory, 'vite.config.mjs'),
      `export default {build:{lib:{entry:'bundle.mjs',formats:['es','cjs'],fileName:format=>'bundle.'+(format==='es'?'mjs':'cjs')},minify:false}};`,
    );
    execFileSync(
      'pnpm',
      ['exec', 'vite', 'build', '--config', 'vite.config.mjs'],
      {
        cwd: directory,
        stdio: 'inherit',
      },
    );
    console.log(
      `[consumer] Single ${domain} plugin: isolated jsdom ESM/CJS and bundle passed: ${directory}`,
    );
  }

  execFileSync(
    'node',
    [
      '--input-type=module',
      '-e',
      `import assert from 'node:assert/strict'; import {createRequire} from 'node:module'; const require=createRequire(import.meta.url); for(const name of ${JSON.stringify(localePackages)}) { for(const locale of ['zh-cn','en-us','it-it']) { const id='@claritynexus/'+name+'/locales/'+locale; const es=(await import(id)).default; const cjs=require(id); assert.deepEqual(es,cjs.default || cjs); assert.ok(es.clarity.xtable); if(name==='shared'||name==='xtable') assert.equal(es.clarity.xtable.pivot,undefined); } }`,
    ],
    { cwd: consumer, stdio: 'inherit' },
  );
  console.log(
    `[consumer] ${localePackages.length} package locale subpaths: ESM/CJS passed`,
  );
  writeFileSync(
    resolve(sharedConsumer, 'smoke.mjs'),
    `import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {JSDOM} from 'jsdom';
const require=createRequire(import.meta.url);
assert.throws(()=>import.meta.resolve('@claritynexus/xtable'),{code:'ERR_MODULE_NOT_FOUND'});
const dom=new JSDOM('<!doctype html><html><body></body></html>',{pretendToBeVisual:true});
for(const name of ['window','document','navigator','Element','HTMLElement','SVGElement','Node','MutationObserver','getComputedStyle','requestAnimationFrame','cancelAnimationFrame']) Object.defineProperty(globalThis,name,{configurable:true,writable:true,value:['getComputedStyle','requestAnimationFrame','cancelAnimationFrame'].includes(name)?dom.window[name].bind(dom.window):dom.window[name]});
const observers=[];
globalThis.ResizeObserver=class {constructor(callback){this.callback=callback;this.targets=new Set();observers.push(this);}observe(target){this.targets.add(target);}unobserve(target){this.targets.delete(target);}disconnect(){this.targets.clear();}};
const shared=await import('@claritynexus/shared');
const cjs=require('@claritynexus/shared');
for(const name of ['Scrollbar','useVirtualScroll','useInfiniteScroll','FenwickTree','createTableActionRuntime']) {assert.ok(shared[name],name);assert.equal(typeof cjs[name],typeof shared[name],name);}
for(const api of [shared,cjs]) {
 let state={filters:{},sorts:{},rules:[],pivot:null};const audit=[];
  let context={actorId:'packed-user',resourceId:'packed-source',dataVersion:'v1'};
  const runtime=api.createTableActionRuntime({getState:()=>state,getContext:()=>context,setState:value=>{state=value;},authorize:()=>true,audit:event=>audit.push(event)});
 const before=structuredClone(state);
 const token=runtime.preview({id:'packed-shared',source:'template',intent:'configure',confidence:1,actions:[{type:'setFilters',filters:{region:['East']}},{type:'setSorts',sorts:{amount:'descending'}},{type:'setFormatRules',rules:[{field:'amount',op:'gt',value:0}]},{type:'setPivot',pivot:{rows:['region'],values:[{field:'amount',aggregate:'sum'}]}}]});
 assert.deepEqual(state,before);assert.equal(token.diff.length,4);
  const receipt=await runtime.apply(token);assert.deepEqual(state,token.after);
  assert.deepEqual(audit[0].context,context);context={...context,dataVersion:'v2'};
  await assert.rejects(()=>runtime.rollback(receipt),/context is stale/);context.dataVersion='v1';
 await runtime.rollback(receipt);assert.deepEqual(state,before);assert.deepEqual(audit.map(event=>event.operation),['apply','rollback']);
 await assert.rejects(()=>runtime.apply(token),/already applied/);
}
for(const api of [shared,cjs]) {const tree=new api.FenwickTree(0);tree.rebuild([40,80]);tree.update(1,10);assert.equal(tree.query(2),130);assert.equal(tree.range(2,2),80);assert.equal(tree.find(51),1);}
const utilEsm=await import('@claritynexus/shared/utils/column-key');
const utilCjs=require('@claritynexus/shared/utils/column-key');
assert.equal(utilEsm.getColumnKey({prop:'amount'},0),'amount');
assert.equal(utilCjs.getColumnKey({prop:'amount'},0),'amount');
const {FenwickTree:UtilTree}=await import('@claritynexus/shared/utils/fenwick-tree');
const utilTree=new UtilTree(0);utilTree.rebuild([10,20]);assert.equal(utilTree.query(2),30);
const {createApp,h,nextTick,ref}=await import('vue');
const host=document.createElement('div');document.body.append(host);
const wrapper=document.createElement('section');
wrapper.innerHTML='<div class="generic-viewport"><div class="generic-spacer"><div class="generic-content"><article data-v-index="0">Arbitrary content</article></div></div></div>';
document.body.append(wrapper);
const viewport=wrapper.querySelector('.generic-viewport');
const content=wrapper.querySelector('.generic-content');
const row=content.querySelector('article');
let scrollHeight=4000;
Object.defineProperties(viewport,{clientHeight:{value:100},clientWidth:{value:120},scrollHeight:{get:()=>scrollHeight},scrollWidth:{value:600}});
const containerRef=ref(viewport);
const data=ref(Array.from({length:100},(_,id)=>({id,label:'Item '+id})));
const disabled=ref(false);
let virtual,infinite,loads=0;
const app=createApp({setup(){
 virtual=shared.useVirtualScroll({wrapperRef:ref(wrapper),data,isVirtualScrollY:ref(true),isVirtualScrollX:ref(true),virtualColumnWidths:ref([100,100,100,100,100,100]),itemHeight:ref(40),buffer:ref(40),columnBuffer:0,scrollContainer:'.generic-viewport',actualContainer:'.generic-spacer',translateContainer:'.generic-content'});
 infinite=shared.useInfiniteScroll({infiniteScroll:ref(true),infiniteDistance:ref(10),infiniteDisabled:disabled,onLoadMore:()=>loads++});
 return ()=>h(shared.Scrollbar,{containerRef,contentSelectors:['.generic-content'],reverseHorizontalScrollbar:true});
}});
try {
 app.mount(host);await nextTick();await nextTick();
 const vThumb=host.querySelector('.clarity-xtable--scrollbar-v-thumb');
 const hThumb=host.querySelector('.clarity-xtable--scrollbar-h-thumb');
 assert.ok(vThumb);assert.ok(hThumb);
 assert.equal(host.querySelector('.clarity-xtable--scrollbar-h-track').style.top,'0px');
 assert.ok(observers.some(observer=>observer.targets.has(viewport)));
 assert.ok(observers.some(observer=>observer.targets.has(content)));
 viewport.scrollTop=800;viewport.scrollLeft=200;viewport.dispatchEvent(new dom.window.Event('scroll'));await nextTick();
 assert.ok(parseFloat(vThumb.style.top)>0);assert.ok(parseFloat(hThumb.style.left)>0);
 scrollHeight=200;
 for(const observer of observers) if(observer.targets.has(content)) observer.callback([{target:content}]);
 await nextTick();assert.ok(parseFloat(vThumb.style.height)>20);
 assert.equal(wrapper.querySelector('.generic-spacer').style.height,'4000px');
 virtual.observeRowElement(row);
 assert.ok(observers.some(observer=>observer.targets.has(row)));
 virtual.unobserveRowElement(row);
 assert.ok(!observers.some(observer=>observer.targets.has(row)));
 await new Promise(resolve=>setTimeout(resolve,350));
 virtual.scrollY(20);assert.equal(viewport.scrollTop,800);
 virtual.syncScrollPositionFromDom();await nextTick();
 assert.equal(virtual.isVirtualized.value,true);
 assert.ok(virtual.startY.value>0);assert.ok(virtual.list.value.length<100);
 assert.equal(virtual.list.value[0].id,virtual.startY.value);
 assert.ok(virtual.startX.value>0);assert.equal(virtual.getColumnLeft(2),200);
 assert.equal(content.style.position,'relative');
 assert.ok(content.style.top && content.style.top !== '0px');
 assert.ok(!content.style.transform);
 assert.ok(!content.style.marginTop);
 infinite.handleInfiniteScroll(700,800,100,false);infinite.handleInfiniteScroll(700,800,100,false);
 assert.equal(loads,1);assert.equal(infinite.isLoadingMore.value,true);
 disabled.value=true;await nextTick();assert.equal(infinite.isLoadingMore.value,false);
} finally {app.unmount();host.remove();wrapper.remove();}
assert.ok(observers.every(observer=>observer.targets.size===0),'Unmount must remove shared observer targets');
dom.window.close();
console.log('[consumer] Shared-only ESM/CJS exports, generic DOM scrollbar/virtual scrolling and cleanup passed');`,
  );
  execFileSync('node', ['smoke.mjs'], {
    cwd: sharedConsumer,
    stdio: 'inherit',
  });
  writeFileSync(
    resolve(pluginConsumer, 'smoke.mjs'),
    `import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
const dom = new JSDOM('<!doctype html><html><body></body></html>');
for(const name of ['window','document','navigator','Element','HTMLElement','SVGElement','Node']) Object.defineProperty(globalThis,name,{configurable:true,writable:true,value:dom.window[name]});
const shared=await import('@claritynexus/shared');
assert.equal(shared.flattenLeafColumns([{prop:'amount'}]).length,1);
const {createApp,h,nextTick}=await import('vue');
const host=document.createElement('div');document.body.append(host);
const selections=[];
const app=createApp({render:()=>h('div',[
 h(shared.Empty,{text:'No records'}),
 h(shared.Typography,{content:'Shared text',strong:true,ellipsis:true}),
 h(shared.ContextMenu,{visible:true,items:[{key:'copy',label:'Copy'},{key:'disabled',label:'Disabled',disabled:true}],onSelect:item=>selections.push(item.key)})
])});
try {
 app.mount(host);await nextTick();
 assert.ok(host.textContent.includes('No records'));
 assert.equal(host.querySelector('strong').textContent,'Shared text');
 const buttons=document.querySelectorAll('[role="menuitem"]');
 buttons[0].click();buttons[1].click();
 assert.deepEqual(selections,['copy']);
 assert.equal(buttons[1].disabled,true);
} finally {app.unmount();host.remove();}
assert.equal(document.querySelector('[role="menu"]'),null);
for(const [domain,name] of ${JSON.stringify([...domains.map((domain, index) => [domain, `${pluginNames[index]}Plugin`]), ['master-detail', 'MasterDetailPlugin']])}) {
 const plugin=(await import('@claritynexus/plugin-'+domain))[name];
 assert.equal(plugin.apiVersion,1);
 assert.ok(plugin.name);
}
dom.window.close();`,
  );
  execFileSync('node', ['smoke.mjs'], {
    cwd: pluginConsumer,
    stdio: 'inherit',
  });
  for (const name of Object.keys(dependencies).filter(
    (dependency) =>
      dependency.startsWith('@claritynexus/') &&
      dependency !== '@claritynexus/xtable',
  ))
    execFileSync('node', ['-e', `require(${JSON.stringify(name)})`], {
      cwd: pluginConsumer,
      stdio: 'inherit',
    });
  writeFileSync(
    resolve(consumer, 'smoke.mjs'),
    `import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
const dom = new JSDOM('<!doctype html><html><body></body></html>',{pretendToBeVisual:true,url:'http://localhost/'});
for(const name of ['window','document','navigator','Element','HTMLElement','SVGElement','Node','MutationObserver','getComputedStyle','requestAnimationFrame','cancelAnimationFrame']) Object.defineProperty(globalThis,name,{configurable:true,writable:true,value:typeof dom.window[name] === 'function' && ['getComputedStyle','requestAnimationFrame','cancelAnimationFrame'].includes(name) ? dom.window[name].bind(dom.window) : dom.window[name]});
globalThis.ResizeObserver = class {observe(){} unobserve(){} disconnect(){}};
const {createApp,h,nextTick,ref} = await import('vue');
const {UI_ADAPTER_KEY,createTableActionRuntime} = await import('@claritynexus/shared');
const {createUiAdapterFixture} = await import('./ui-adapter.mjs');
const xtable = await import('@claritynexus/xtable');
const {createRequire}=await import('node:module');
const xtableCjs=createRequire(import.meta.url)('@claritynexus/xtable');
const {XTable} = xtable;
for(const api of [xtable,xtableCjs]) {
 const host=document.createElement('div');document.body.append(host);
 const table=ref();const state=ref({filters:{},sorts:{},rules:[]});const audit=[];
 const app=createApp({render:()=>h(XTable,{ref:table,data:[{id:1,region:'A',amount:2},{id:2,region:'B',amount:3}],columns:[{prop:'region',filterable:true},{prop:'amount'}],rowKey:'id',filterOptionValues:state.value.filters,sortOrders:state.value.sorts,cellRules:state.value.rules})});
 app.provide(UI_ADAPTER_KEY,createUiAdapterFixture());
 try {
  const actionHost=api.createTableActionHost(table,{state,authorize:()=>true,audit:event=>audit.push(event)});
  await assert.rejects(()=>actionHost.setState({filters:{},sorts:{},rules:[]}),/not mounted/);
  app.mount(host);await nextTick();assert.equal(table.value.getFilteredAndSortedData().length,2);
  const runtime=createTableActionRuntime(actionHost);
  const token=runtime.preview({id:'packed-host',source:'template',intent:'filter',confidence:1,actions:[{type:'setFilters',filters:{region:['A']}}]});
  assert.equal(table.value.getFilteredAndSortedData().length,2);
  const receipt=await runtime.apply(token);assert.deepEqual(table.value.getFilteredAndSortedData().map(row=>row.id),[1]);
  await runtime.rollback(receipt);assert.equal(table.value.getFilteredAndSortedData().length,2);
  assert.deepEqual(audit.map(event=>event.operation),['apply','rollback']);
 } finally {app.unmount();host.remove();}
}
const definitions = await Promise.all(${JSON.stringify(domains)}.map(async (domain,index) => (await import('@claritynexus/plugin-'+domain))[${JSON.stringify(pluginNames.map((name) => `${name}Plugin`))}[index]]));
for(const plugins of [[], ...definitions.map(plugin=>[plugin]),definitions,[...definitions].reverse()]) {
 const host = document.createElement('div');document.body.append(host);
 const table = ref();
 const app = createApp({render:()=>h(XTable,{ref:table,plugins,data:[{id:1,region:'A',amount:2},{id:2,region:'A',amount:3}],columns:[{prop:'region'},{prop:'amount'}],rowKey:'id',pivot:{rows:['region'],values:[{id:'sales',field:'amount'}],totals:false},cellRange:true,find:true})});
 app.provide(UI_ADAPTER_KEY,createUiAdapterFixture());app.mount(host);await nextTick();assert.ok(host.querySelector('.clarity-xtable'));
 const installed = new Set(plugins.map(plugin=>plugin.name));
 for(const [name,method] of [['clarity.pivot','getPivotChartData'],['clarity.export','downloadXlsx']]) assert.equal(typeof table.value[method],installed.has(name)?'function':'undefined',method);
 const rows = table.value.getFilteredAndSortedData();
 assert.equal(rows.length,installed.has('clarity.pivot')?1:2);
 if(installed.has('clarity.pivot')) assert.equal(table.value.getPivotChartData().points[0].value,5);
 app.unmount();host.remove();
}
dom.window.close();
console.log('[consumer] ESM jsdom core, six standalone plugins and both combination orders passed');
`,
  );
  execFileSync('node', ['smoke.mjs'], { cwd: consumer, stdio: 'inherit' });
  const cjsFailures = [];

  for (const name of Object.keys(dependencies).filter((dependency) =>
    dependency.startsWith('@claritynexus/'),
  )) {
    try {
      execFileSync('node', ['-e', `require(${JSON.stringify(name)})`], {
        cwd: consumer,
        stdio: 'pipe',
      });
    } catch (error) {
      cjsFailures.push({ name, error: String(error.stderr) });
    }
  }

  return cjsFailures;
}
