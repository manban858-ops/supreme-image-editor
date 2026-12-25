/* "ResizeObserver loop completed with undelivered notifications" is a harmless
   browser notice (layout simply settles on the next frame), but some hosts such
   as Google Sites show it as a red error. Swallow just that one message. */
(function(){const RO=/ResizeObserver loop/;
  window.addEventListener('error',e=>{if(RO.test(e&&e.message||'')){e.stopImmediatePropagation();e.preventDefault()}},true);
})();
/* Swaps icon placeholders in the page for real icons (kept out of the HTML so the page can forbid inline scripts). */
document.querySelectorAll("svg[data-ico]").forEach(function(s){s.outerHTML=window.ico(s.getAttribute("data-ico"))});
(function(){var m={inspectorPaneEl:"sliders-horizontal",scopesPaneEl:"activity",layersPaneEl:"layers",colorPaneEl:"palette",adjustPaneEl:"sun-medium",gradePaneEl:"swatch-book",histPaneEl:"history"};
document.querySelectorAll("#sideTabsEl button").forEach(function(b){var n=m[b.dataset.pane];if(n)b.style.setProperty("--ico",window.icoUrl(n))})})();
/* A window that covers the editor (Select and Mask, the UV editor…) owns the keyboard while it is open. This listener is the first one
   on the page, so the owner sees every key before any shortcut does and can keep it to itself. own = {down(e), up(e)} or null.
   first: panels that want the keys only while they have the focus (the timeline); each looks for itself. */
window.SupKeys={own:null,first:[]};
addEventListener('keydown',(e)=>{const K=window.SupKeys,o=K.own;if(o&&o.down){o.down(e);return}for(const f of K.first)if(!e.cancelBubble)f(e)},true);
addEventListener('keyup',(e)=>{const o=window.SupKeys.own;if(o&&o.up)o.up(e)},true);
/* Pictures are worked on in ordinary memory. A canvas that lives on the graphics card has to be sent back and forth in full whenever it
   meets one that doesn't (35 MB for a comic page, several times per brush movement), which made large pages crawl on computers with a
   graphics chip. Only the canvases on screen stay on the card, and they get just the part that changed. */
(function(){const P=HTMLCanvasElement.prototype,get=P.getContext;P.getContext=function(type,opt){
  if(type==='2d'&&!this._ctx2d){this._ctx2d=1;if(!this.isConnected&&!(opt&&('willReadFrequently' in opt||opt.desynchronized)))return get.call(this,type,Object.assign({},opt,{willReadFrequently:true}))}
  return get.apply(this,arguments)}})();
