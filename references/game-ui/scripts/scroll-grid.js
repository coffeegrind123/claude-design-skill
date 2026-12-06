// scroll-grid.js — load more tiles on a screens grid (set=1 / scrn= / text= / hex= / tag= views).
// Paste into mcp__browser__execute_javascript with timeout=110. Edit PAGES. Run extract-grid.js after.
// The site scrolls <body>, not the window, so the scroll tool and window.scrollTo do nothing here.
// Each page appends ~50 tiles. Returns {pages, before, after, done}; done=true means the grid ended.
(async function(){
  var PAGES = 4;   // <<< EDIT (pages of ~50 tiles each)
  var PAGE_TIMEOUT_MS = 10000;

  var sleep = function(ms){ return new Promise(function(r){ setTimeout(r, ms); }); };
  var count = function(){
    var ids = {};
    document.querySelectorAll('[data-imageid]').forEach(function(n){ ids[n.getAttribute('data-imageid')] = 1; });
    return Object.keys(ids).length;
  };
  var scroller = document.body.scrollHeight > document.body.clientHeight + 50 ? document.body : document.scrollingElement;

  // Tiles are rendered by script after the page settles; wait for the first ones.
  for (var w = 0; w < 50 && count() === 0; w++) { await sleep(200); }

  var before = count(), pages = 0, done = false;
  for (var p = 0; p < PAGES; p++) {
    var n = count();
    scroller.scrollTop = scroller.scrollHeight;
    var t0 = Date.now();
    while (count() === n && Date.now() - t0 < PAGE_TIMEOUT_MS) { await sleep(250); }
    if (count() === n) { done = true; break; }
    pages++;
  }
  return JSON.stringify({pages: pages, before: before, after: count(), done: done});
})()
