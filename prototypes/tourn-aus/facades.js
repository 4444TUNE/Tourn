// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does building your rig in the shed, then feeling it get through sand and a creek where the stock setup failed, make you want to keep building and touring?
// Date: 2026-12-24
//
// facades.js: what the towns' buildings are made of. towns.js says where each house, shop and tower stands; this file
// gives them brick, weatherboard, roof iron and tiles, curtained windows, doors, shopfronts and signs, all painted in
// code into one array texture (one layer a material), so a whole street of different houses is still one draw. Also the
// parts that make a street look lived in: gutters, verandahs, solar panels, sheds, and close by the letterboxes, bins,
// garden beds, air conditioners and clothes lines. Sign words are generic trades, no real businesses.
// The geometry half is pure (a buffer with quad, tri and blob comes in), so tests run it without a browser.
'use strict';

const Facades = (() => {
  function hash2(i, j) {
    let h = (Math.floor(i) * 374761393 + Math.floor(j) * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  /** Items sit at fractional metres: a stable random number from an item and a slot. */
  const rnd = (o, i) => hash2(Math.round(o.a * 10) + i * 7919, Math.round(o.b * 10) + i * 104729);

  // ---- the layers --------------------------------------------------------------------------------------------------
  // tile: metres one repeat covers [across, up]. bump: metres between the texture's lowest and highest. kind: what the
  // alpha channel is: 0 height; 1 glass (1 = glass, untinted, lit at night when the quad asks); 2 a grid of 8 x 8
  // windows, a third of them lit at night; 3 height, and the low parts (mortar, a door's frame) keep their own colour.
  const T8 = Math.PI * 2;
  const LAYERS = [
    { id: 'plain', tile: [1, 1], rough: 0.82, metal: 0.04, bump: 0, kind: 0, noise: 0, draw() {} },
    { id: 'brick', tile: [0.96, 0.688], rough: 0.92, metal: 0, bump: 0.012, kind: 3, noise: 0.14, draw(a, h, S, r) {
      a.fillStyle = '#a89d8d'; a.fillRect(0, 0, S, S); h.fillStyle = '#000'; h.fillRect(0, 0, S, S);
      const w = S / 4, c = S / 8, m = Math.max(1.5, S * 0.011);
      for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) {
        const x = i * w + (j % 2 ? w / 2 : 0), id = (i + 4) % 4, v = 0.7 + 0.3 * hash2(id * 5 + 1, j * 3 + 2), wm = hash2(id + 9, j + 4) * 0.1;
        a.fillStyle = 'rgb(' + [v, v * (0.97 - wm * 0.6), v * (0.94 - wm)].map(q => Math.round(q * 255)).join(',') + ')';
        a.fillRect(x + m / 2, j * c + m / 2, w - m, c - m); h.fillStyle = '#fff'; h.fillRect(x + m / 2, j * c + m / 2, w - m, c - m);
        if (r() < 0.3) { a.fillStyle = 'rgba(40,30,25,0.18)'; a.fillRect(x + m + r() * w * 0.4, j * c + m, w * 0.3, c * 0.5); }
      }
    } },
    { id: 'render', tile: [2.8, 2.8], rough: 0.95, metal: 0, bump: 0.004, kind: 0, noise: 0.05, draw(a, h, S, r) {
      a.fillStyle = '#f2f1ee'; a.fillRect(0, 0, S, S);
      for (let i = 0; i < 26; i++) { a.fillStyle = r() < 0.5 ? 'rgba(120,112,98,0.035)' : 'rgba(255,255,255,0.05)'; a.beginPath(); a.ellipse(r() * S, r() * S, S * (0.05 + 0.13 * r()), S * (0.04 + 0.1 * r()), r() * 3, 0, T8); a.fill(); }
      for (let i = 0; i < S * 3; i++) { h.fillStyle = r() < 0.5 ? '#6a6a6a' : '#a0a0a0'; h.fillRect(r() * S, r() * S, S / 170, S / 170); }
    } },
    { id: 'boards', tile: [2.4, 1.44], rough: 0.75, metal: 0, bump: 0.018, kind: 0, noise: 0.03, draw(a, h, S, r) {
      const c = S / 8;
      for (let j = 0; j < 8; j++) {
        const v = 238 + Math.floor(r() * 14); a.fillStyle = 'rgb(' + v + ',' + v + ',' + (v - 3) + ')'; a.fillRect(0, j * c, S, c);
        a.fillStyle = 'rgba(30,30,34,0.42)'; a.fillRect(0, j * c, S, c * 0.1); a.fillStyle = 'rgba(30,30,34,0.12)'; a.fillRect(0, j * c + c * 0.1, S, c * 0.14);
        const g = h.createLinearGradient(0, j * c, 0, j * c + c); g.addColorStop(0, '#202020'); g.addColorStop(0.1, '#303030'); g.addColorStop(1, '#ffffff'); h.fillStyle = g; h.fillRect(0, j * c, S, c);
        const x = Math.floor(r() * S); a.fillStyle = 'rgba(40,40,44,0.35)'; a.fillRect(x, j * c, Math.max(1, S / 360), c);   // a butt joint
      }
    } },
    { id: 'iron', tile: [0.76, 2.7], rough: 0.5, metal: 0.25, bump: 0.03, kind: 0, noise: 0.03, draw(a, h, S, r) {
      const p = S / 4; a.fillStyle = '#eceae6'; a.fillRect(0, 0, S, S); h.fillStyle = '#202020'; h.fillRect(0, 0, S, S);
      for (let i = 0; i < 4; i++) {
        const x = i * p + p * 0.38, g = h.createLinearGradient(x - p * 0.13, 0, x + p * 0.37, 0);
        g.addColorStop(0, '#202020'); g.addColorStop(0.32, '#ffffff'); g.addColorStop(0.68, '#ffffff'); g.addColorStop(1, '#202020'); h.fillStyle = g; h.fillRect(x - p * 0.13, 0, p * 0.5, S);
        a.fillStyle = 'rgba(20,20,24,0.2)'; a.fillRect(x - p * 0.12, 0, p * 0.1, S); a.fillStyle = 'rgba(255,255,255,0.45)'; a.fillRect(x + p * 0.05, 0, p * 0.14, S);
        for (let j = 0; j < 3; j++) { a.fillStyle = 'rgba(30,30,30,0.7)'; a.fillRect(x + p * 0.1, (j + 0.5) * S / 3, p * 0.05, S / 200); }   // the screws
      }
      for (let i = 0; i < 10; i++) { a.fillStyle = 'rgba(70,50,36,0.05)'; a.fillRect(r() * S, 0, S * 0.03 * r(), S); }
    } },
    { id: 'tile', tile: [1.32, 1.36], rough: 0.85, metal: 0, bump: 0.05, kind: 0, noise: 0.08, draw(a, h, S, r) {
      const n = 4, w = S / n;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const v = 0.76 + 0.22 * hash2(i * 3 + 5, j * 7 + 1), x = i * w, y = j * w;   // the canvas is drawn top up: y grows down the slope
        a.fillStyle = 'rgb(' + [v, v * 0.985, v * 0.97].map(q => Math.round(q * 255)).join(',') + ')'; a.fillRect(x, y, w, w);
        const g = h.createLinearGradient(x, 0, x + w, 0); for (const [t, c] of [[0, 40], [0.12, 150], [0.27, 230], [0.42, 150], [0.55, 70], [0.78, 110], [0.92, 60], [1, 40]]) g.addColorStop(t, 'rgb(' + c + ',' + c + ',' + c + ')');
        h.fillStyle = g; h.fillRect(x, y, w, w); h.fillStyle = 'rgba(0,0,0,0.55)'; h.fillRect(x, y, w, w * 0.12);
        a.fillStyle = 'rgba(15,12,12,0.5)'; a.fillRect(x, y, w, w * 0.07); a.fillStyle = 'rgba(15,12,12,0.22)'; a.fillRect(x, y, w * 0.05, w); a.fillStyle = 'rgba(255,255,255,0.12)'; a.fillRect(x + w * 0.2, y + w * 0.1, w * 0.14, w * 0.88);
      }
      for (let i = 0; i < 40; i++) { a.fillStyle = 'rgba(120,125,95,0.14)'; a.beginPath(); a.arc(r() * S, r() * S, S * 0.012 * (0.4 + r()), 0, T8); a.fill(); }   // lichen
    } },
    { id: 'roller', tile: [1, 1], rough: 0.6, metal: 0.15, bump: 0.03, kind: 0, noise: 0.02, draw(a, h, S) {   // a sectional garage door, the whole of it
      a.fillStyle = '#eeeeec'; a.fillRect(0, 0, S, S); h.fillStyle = '#c0c0c0'; h.fillRect(0, 0, S, S);
      for (let j = 0; j < 4; j++) {
        a.fillStyle = 'rgba(10,10,12,0.55)'; a.fillRect(0, j * S / 4, S, S / 130); h.fillStyle = '#000'; h.fillRect(0, j * S / 4, S, S / 110);
        for (let i = 0; i < 6; i++) { const x = (i + 0.12) * S / 6, y = (j + 0.2) * S / 4, w = S / 6 * 0.76, hh = S / 4 * 0.6; a.fillStyle = 'rgba(10,10,14,0.13)'; a.fillRect(x, y, w, hh); a.fillStyle = 'rgba(255,255,255,0.75)'; a.fillRect(x + w * 0.05, y + hh * 0.08, w * 0.92, hh * 0.9); h.fillStyle = '#404040'; h.fillRect(x, y, w, hh); h.fillStyle = '#a8a8a8'; h.fillRect(x + w * 0.07, y + hh * 0.1, w * 0.86, hh * 0.8); }
      }
      const g = a.createLinearGradient(0, 0, 0, S * 0.12); g.addColorStop(0, 'rgba(0,0,0,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); a.fillStyle = g; a.fillRect(0, 0, S, S * 0.12);
      a.fillStyle = 'rgba(30,30,30,0.8)'; a.fillRect(S * 0.47, S * 0.86, S * 0.06, S * 0.012);
    } },
    { id: 'winA', tile: [1, 1], rough: 0.5, metal: 0.1, bump: 0, kind: 1, noise: 0.02, draw: (a, h, S, r) => pane(a, h, S, r, 2, 'curtain') },
    { id: 'winB', tile: [1, 1], rough: 0.5, metal: 0.1, bump: 0, kind: 1, noise: 0.02, draw: (a, h, S, r) => pane(a, h, S, r, 3, 'blind') },
    { id: 'door', tile: [1, 1], rough: 0.6, metal: 0, bump: 0.02, kind: 3, noise: 0.03, draw(a, h, S) {
      a.fillStyle = '#e8e5dd'; a.fillRect(0, 0, S, S); h.fillStyle = '#000'; h.fillRect(0, 0, S, S);   // the frame keeps its own white
      const x0 = S * 0.09, w = S * 0.82, y0 = S * 0.045; a.fillStyle = '#f0f0f0'; a.fillRect(x0, y0, w, S - y0); h.fillStyle = '#e0e0e0'; h.fillRect(x0, y0, w, S - y0);
      for (const [px, py, pw, ph] of [[0.12, 0.05, 0.32, 0.4], [0.56, 0.05, 0.32, 0.4], [0.12, 0.52, 0.32, 0.4], [0.56, 0.52, 0.32, 0.4]]) {
        const X = x0 + px * w, Y = y0 + py * S * 0.95, W = pw * w, H = ph * S * 0.95; a.fillStyle = 'rgba(0,0,0,0.38)'; a.fillRect(X, Y, W, H); a.fillStyle = '#f4f4f4'; a.fillRect(X + W * 0.09, Y + H * 0.04, W * 0.86, H * 0.93); h.fillStyle = '#b0b0b0'; h.fillRect(X, Y, W, H);
      }
      a.fillStyle = 'rgba(0,0,0,0.5)'; a.fillRect(x0, y0, w, S * 0.02); a.fillRect(x0, y0, S * 0.012, S);
      a.fillStyle = '#c9ccd0'; a.fillRect(x0 + w * 0.88, S * 0.5, w * 0.06, S * 0.05); h.fillStyle = '#000'; h.fillRect(x0 + w * 0.88, S * 0.5, w * 0.06, S * 0.05);
    } },
    { id: 'fence', tile: [2.35, 1.8], rough: 0.6, metal: 0.15, bump: 0.03, kind: 0, noise: 0.03, draw(a, h, S) {   // steel sheet fencing between posts
      a.fillStyle = '#e6e6e4'; a.fillRect(0, 0, S, S); h.fillStyle = '#606060'; h.fillRect(0, 0, S, S);
      for (let i = 0; i < 12; i++) { const x = (i + 0.2) * S / 12; a.fillStyle = 'rgba(0,0,0,0.2)'; a.fillRect(x, 0, S * 0.012, S); a.fillStyle = 'rgba(255,255,255,0.35)'; a.fillRect(x + S * 0.02, 0, S * 0.012, S); h.fillStyle = '#d0d0d0'; h.fillRect(x + S * 0.006, 0, S * 0.032, S); }
      a.fillStyle = '#d2d2d0'; a.fillRect(0, 0, S, S * 0.045); a.fillRect(0, S * 0.95, S, S * 0.05); a.fillRect(0, 0, S * 0.03, S); h.fillStyle = '#fff'; h.fillRect(0, 0, S, S * 0.045); h.fillRect(0, S * 0.95, S, S * 0.05); h.fillRect(0, 0, S * 0.03, S);
      a.fillStyle = 'rgba(0,0,0,0.3)'; a.fillRect(0, S * 0.045, S, S * 0.01); a.fillRect(S * 0.03, 0, S * 0.006, S);
    } },
    { id: 'concrete', tile: [3, 3], rough: 0.95, metal: 0, bump: 0.006, kind: 0, noise: 0.07, draw(a, h, S, r) {
      a.fillStyle = '#e4e2dc'; a.fillRect(0, 0, S, S);
      for (let i = 0; i < 60; i++) { a.fillStyle = r() < 0.6 ? 'rgba(60,56,48,0.05)' : 'rgba(255,255,255,0.06)'; a.beginPath(); a.ellipse(r() * S, r() * S, S * 0.1 * r(), S * 0.07 * r(), r() * 3, 0, T8); a.fill(); }
      a.fillStyle = 'rgba(40,38,34,0.45)'; a.fillRect(0, 0, S, S / 130); a.fillRect(0, 0, S / 130, S); h.fillStyle = '#000'; h.fillRect(0, 0, S, S / 100); h.fillRect(0, 0, S / 100, S);   // joints
      a.fillStyle = 'rgba(35,30,26,0.10)'; a.beginPath(); a.arc(S * 0.62, S * 0.4, S * 0.05, 0, T8); a.fill();   // an oil spot
    } },
    { id: 'bays', tile: [2.9, 7.4], rough: 0.92, metal: 0, bump: 0, kind: 3, noise: 0.16, draw(a, h, S, r) {   // angled parking: v runs from the road to the kerb
      a.fillStyle = '#ffffff'; a.fillRect(0, 0, S, S);
      for (let i = 0; i < 500; i++) { a.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.2)'; a.fillRect(r() * S, r() * S, S * 0.012, S * 0.005); }
      for (let i = 0; i < 5; i++) { a.fillStyle = 'rgba(0,0,0,0.2)'; a.beginPath(); a.ellipse(S * (0.35 + 0.35 * r()), S * (0.15 + 0.3 * r()), S * 0.05, S * 0.022, 0, 0, T8); a.fill(); }   // drips where the engines stand
      h.fillStyle = '#fff'; h.fillRect(0, 0, S, S);   // the lines keep their own white: low in the height layer
      const w = S * 0.036; for (const dx of [-S, 0, S]) for (const [g, c] of [[a, '#d9d8d2'], [h, '#000']]) { g.fillStyle = c; g.beginPath(); g.moveTo(dx + S * 0.1, 0); g.lineTo(dx + S * 0.1 + w, 0); g.lineTo(dx + S * 0.1 + w - S * 0.95, S * 0.7); g.lineTo(dx + S * 0.1 - S * 0.95, S * 0.7); g.fill(); }
    } },
    { id: 'lawn', tile: [3.4, 3.4], rough: 1, metal: 0, bump: 0.02, kind: 0, noise: 0.2, draw(a, h, S, r) {
      a.fillStyle = '#b9bea4'; a.fillRect(0, 0, S, S);
      for (let i = 0; i < 90; i++) { const v = r(), x = r() * S, y = r() * S, w = S * (0.04 + 0.1 * r()); a.fillStyle = v < 0.5 ? 'rgba(58,70,34,0.13)' : v < 0.8 ? 'rgba(255,250,205,0.13)' : 'rgba(205,170,105,0.17)'; for (const [dx, dy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { a.beginPath(); a.ellipse(x + dx, y + dy, w, w * 0.7, 0, 0, T8); a.fill(); } }
      for (let i = 0; i < 4200; i++) { const v = r(); a.strokeStyle = v < 0.5 ? 'rgba(48,58,26,0.5)' : v < 0.82 ? 'rgba(252,255,215,0.42)' : 'rgba(228,196,128,0.5)'; a.lineWidth = S / 420; const x = r() * S, y = r() * S; a.beginPath(); a.moveTo(x, y); a.lineTo(x + (r() - 0.5) * S * 0.022, y - S * 0.026 * r()); a.stroke(); h.strokeStyle = v < 0.5 ? '#303030' : '#e0e0e0'; h.lineWidth = S / 300; h.beginPath(); h.moveTo(x, y); h.lineTo(x + (r() - 0.5) * S * 0.02, y - S * 0.02); h.stroke(); }
    } },
    { id: 'leaf', tile: [0.9, 0.9], rough: 0.8, metal: 0, bump: 0.07, kind: 0, noise: 0.1, draw(a, h, S, r) {
      a.fillStyle = '#585c4c'; a.fillRect(0, 0, S, S); h.fillStyle = '#000'; h.fillRect(0, 0, S, S);
      for (let i = 0; i < 700; i++) { const v = 0.55 + 0.45 * (i / 700) * (0.7 + 0.3 * r()), x = r() * S, y = r() * S, t = r() * T8, l = S * (0.018 + 0.02 * r()); for (const [g, c] of [[a, 'rgb(' + Math.round(255 * v) + ',' + Math.round(255 * v) + ',' + Math.round(225 * v) + ')'], [h, 'rgb(' + Math.round(255 * i / 700) + ',' + Math.round(255 * i / 700) + ',' + Math.round(255 * i / 700) + ')']]) { g.fillStyle = c; for (const [dx, dy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) { if (x + dx < -l || x + dx > S + l || y + dy < -l || y + dy > S + l) continue; g.beginPath(); g.ellipse(x + dx, y + dy, l, l * 0.42, t, 0, T8); g.fill(); } } }
    } },
    { id: 'shopA', tile: [1, 1], rough: 0.6, metal: 0.05, bump: 0, kind: 1, noise: 0.03, draw: (a, h, S, r) => shopfront(a, h, S, r, 'goods') },
    { id: 'shopB', tile: [1, 1], rough: 0.6, metal: 0.05, bump: 0, kind: 1, noise: 0.03, draw: (a, h, S, r) => shopfront(a, h, S, r, 'plain') },
    { id: 'signs', tile: [1, 1], rough: 0.7, metal: 0, bump: 0, kind: 0, noise: 0.02, draw(a, h, S) {
      SIGNS.forEach(([word, bg, fg], i) => {
        const w = S / 2, hh = S / 8, x = (i % 2) * w, y = Math.floor(i / 2) * hh; a.fillStyle = bg; a.fillRect(x, y, w, hh);
        a.fillStyle = 'rgba(255,255,255,0.12)'; a.fillRect(x, y, w, hh * 0.08); a.fillStyle = 'rgba(0,0,0,0.2)'; a.fillRect(x, y + hh * 0.92, w, hh * 0.08);
        let px = hh * 0.6; a.font = '800 ' + px + 'px "Arial Narrow", Arial, sans-serif'; const m = a.measureText(word).width, room = w * 0.88; if (m > room) { px *= room / m; a.font = '800 ' + px + 'px "Arial Narrow", Arial, sans-serif'; }
        a.fillStyle = fg; a.textAlign = 'center'; a.textBaseline = 'middle'; a.fillText(word, x + w / 2, y + hh * 0.53);
      });
    } },
    { id: 'solar', tile: [1.05, 1.72], rough: 0.18, metal: 0.5, bump: 0, kind: 0, noise: 0.03, draw(a, h, S) {
      a.fillStyle = '#c4c8cc'; a.fillRect(0, 0, S, S); const m = S * 0.022;
      const g = a.createLinearGradient(0, 0, S, S); g.addColorStop(0, '#26364f'); g.addColorStop(0.5, '#1a2740'); g.addColorStop(1, '#2b3d58'); a.fillStyle = g; a.fillRect(m, m, S - 2 * m, S - 2 * m);
      a.fillStyle = 'rgba(190,205,220,0.35)'; for (let i = 1; i < 6; i++) a.fillRect(m + i * (S - 2 * m) / 6, m, S / 300, S - 2 * m); for (let j = 1; j < 10; j++) a.fillRect(m, m + j * (S - 2 * m) / 10, S - 2 * m, S / 300);
    } },
    { id: 'grid', tile: [25.6, 27.2], rough: 0.7, metal: 0.05, bump: 0, kind: 2, noise: 0.03, draw(a, h, S, r) {   // punched windows in a wall
      a.fillStyle = '#efeeea'; a.fillRect(0, 0, S, S); h.fillStyle = '#000'; h.fillRect(0, 0, S, S); const c = S / 8;
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
        const x = i * c + c * 0.13, y = j * c + c * 0.17, w = c * 0.74, hh = c * 0.6; a.fillStyle = 'rgba(0,0,0,0.45)'; a.fillRect(x - c * 0.02, y - c * 0.03, w + c * 0.03, hh + c * 0.04);
        glassFill(a, x, y, w, hh, r); h.fillStyle = '#fff'; h.fillRect(x, y, w, hh);
        const b = r(); if (b < 0.55) { a.fillStyle = 'rgba(205,200,188,' + (0.35 + 0.4 * r()).toFixed(2) + ')'; a.fillRect(x, y, w, hh * (0.15 + 0.6 * r())); }   // a blind part way down
        a.fillStyle = '#d7d6d2'; h.fillStyle = '#000'; a.fillRect(x + w * 0.48, y, w * 0.04, hh); h.fillRect(x + w * 0.48, y, w * 0.04, hh); a.fillStyle = 'rgba(255,255,255,0.5)'; a.fillRect(x - c * 0.02, y + hh, w + c * 0.04, c * 0.03);
      }
    } },
    { id: 'curtain', tile: [25.6, 27.2], rough: 0.35, metal: 0.35, bump: 0, kind: 2, noise: 0.02, draw(a, h, S, r) {   // a glass tower: thin mullions, tinted spandrels
      a.fillStyle = '#b9c0c4'; a.fillRect(0, 0, S, S); h.fillStyle = '#000'; h.fillRect(0, 0, S, S); const c = S / 8;
      for (let j = 0; j < 8; j++) {
        a.fillStyle = 'rgba(70,84,94,0.75)'; a.fillRect(0, j * c, S, c * 0.24);   // the spandrel, tinted by the tower's colour
        for (let i = 0; i < 8; i++) { const x = i * c, y = j * c + c * 0.24, w = c, hh = c * 0.76; glassFill(a, x, y, w, hh, r, true); h.fillStyle = '#fff'; h.fillRect(x, y, w, hh); if (r() < 0.3) { a.fillStyle = 'rgba(210,214,212,0.16)'; a.fillRect(x, y, w, hh * (0.2 + 0.5 * r())); } }
      }
      for (let i = 0; i < 16; i++) { a.fillStyle = i % 2 ? 'rgba(150,162,170,0.55)' : '#c4ccd0'; const w = i % 2 ? c * 0.02 : c * 0.045; a.fillRect(i * c / 2, 0, w, S); h.fillStyle = '#000'; h.fillRect(i * c / 2, 0, w, S); }
      a.fillStyle = 'rgba(210,218,222,0.7)'; for (let j = 0; j < 8; j++) { a.fillRect(0, j * c, S, c * 0.025); a.fillRect(0, j * c + c * 0.235, S, c * 0.02); }
    } },
  ];
  const ID = {}; LAYERS.forEach((l, i) => { ID[l.id] = i; });
  /** Generic trades, no real businesses: [word, board colour, letter colour]; two to a row of the sign layer. */
  const SIGNS = [
    ['BAKERY', '#7d2f22', '#f7e6bf'], ['NEWSAGENCY', '#1f4e79', '#ffffff'], ['BUTCHER', '#a5262a', '#ffffff'], ['CHEMIST', '#1d6b57', '#ffffff'],
    ['HARDWARE', '#2f3a40', '#f2b632'], ['TACKLE & BAIT', '#17556b', '#f4efdc'], ['PIZZA', '#1f6a3a', '#ffffff'], ['CAFE', '#3a2a22', '#efdcc0'],
    ['OP SHOP', '#6d3f79', '#ffffff'], ['SURF SHOP', '#1d7f94', '#fff3c9'], ['BOTTLE SHOP', '#27324a', '#f6d86b'], ['GIFTS', '#c06a4a', '#fff6e6'],
    ['TYRES & BATTERIES', '#d3a21c', '#1c1c1c'], ['FISH & CHIPS', '#245a8d', '#ffffff'], ['REAL ESTATE', '#e9e4d6', '#8e2f1c'], ['GROCER', '#3e6b2f', '#fdf6dc'],
  ];
  /** Dark glass with the sky in its upper half and a diagonal streak. */
  function glassFill(a, x, y, w, h, r, bright) {
    const g = a.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, bright ? '#7f98a8' : '#5c7081'); g.addColorStop(0.45, bright ? '#4e6575' : '#35434f'); g.addColorStop(1, bright ? '#33434f' : '#1e272e');
    a.fillStyle = g; a.fillRect(x, y, w, h); a.save(); a.beginPath(); a.rect(x, y, w, h); a.clip(); a.fillStyle = 'rgba(220,235,245,0.10)'; const s = x + w * (0.1 + 0.5 * r()); a.beginPath(); a.moveTo(s, y + h); a.lineTo(s + w * 0.2, y + h); a.lineTo(s + w * 0.55, y); a.lineTo(s + w * 0.35, y); a.fill(); a.restore();
  }
  /** One whole house window: its frame (tinted by the quad's colour), n sashes, and curtains or a blind behind the glass. */
  function pane(a, h, S, r, n, what) {
    a.fillStyle = '#f4f4f2'; a.fillRect(0, 0, S, S); h.fillStyle = '#000'; h.fillRect(0, 0, S, S);
    const m = S * 0.045, y0 = m * 1.3, H = S - m * 2.3; glassFill(a, m, y0, S - 2 * m, H, r); h.fillStyle = '#fff'; h.fillRect(m, y0, S - 2 * m, H);
    if (what === 'curtain') for (const [x, w] of [[m, S * 0.2], [S - m - S * 0.17, S * 0.17]]) for (let i = 0; i < 9; i++) { const v = i % 2 ? 150 : 118; a.fillStyle = 'rgba(' + v + ',' + (v - 6) + ',' + (v - 18) + ',0.85)'; a.fillRect(x + i * w / 9, y0, w / 9 + 1, H); }
    else for (let y = 0; y < H * 0.52; y += S * 0.032) { a.fillStyle = 'rgba(176,174,166,0.75)'; a.fillRect(m, y0 + y, S - 2 * m, S * 0.022); }
    const g = a.createLinearGradient(0, y0, 0, y0 + H * 0.3); g.addColorStop(0, 'rgba(0,0,0,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); a.fillStyle = g; a.fillRect(m, y0, S - 2 * m, H * 0.3);   // the reveal's shadow
    for (let i = 1; i < n; i++) { const x = m + i * (S - 2 * m) / n - m * 0.35; a.fillStyle = '#ecebe8'; a.fillRect(x, y0, m * 0.7, H); a.fillStyle = 'rgba(0,0,0,0.35)'; a.fillRect(x + m * 0.7, y0, m * 0.15, H); h.fillStyle = '#000'; h.fillRect(x, y0, m * 0.7, H); }
    a.fillStyle = 'rgba(0,0,0,0.3)'; a.fillRect(m * 0.85, y0, m * 0.15, H); a.fillRect(m, S - m, S - 2 * m, m * 0.12);
  }
  /** One bay of a shopfront: a stall riser (tinted), glass with shelves or a counter behind it, and a door. */
  function shopfront(a, h, S, r, what) {
    a.fillStyle = '#e9e8e4'; a.fillRect(0, 0, S, S); h.fillStyle = '#000'; h.fillRect(0, 0, S, S);
    const y0 = S * 0.05, H = S * 0.73, bays = [[0.03, 0.62], [0.7, 0.27]];
    bays.forEach(([bx, bw], k) => {
      const x = bx * S, w = bw * S, hh = k ? S * 0.93 : H; glassFill(a, x, y0, w, hh, r); h.fillStyle = '#fff'; h.fillRect(x, y0, w, hh);
      a.save(); a.beginPath(); a.rect(x, y0, w, hh); a.clip();
      if (!k && what === 'goods') for (let j = 0; j < 3; j++) { const y = y0 + hh * (0.38 + j * 0.22); for (let i = 0; i < 14; i++) { const q = r(); a.fillStyle = q < 0.25 ? 'rgba(190,80,55,0.6)' : q < 0.5 ? 'rgba(215,175,80,0.6)' : q < 0.75 ? 'rgba(95,140,150,0.6)' : 'rgba(215,210,195,0.6)'; const bh = hh * (0.05 + 0.09 * r()); a.fillRect(x + i * w / 14 + 2, y - bh, w / 14 * 0.75, bh); } a.fillStyle = 'rgba(200,195,180,0.5)'; a.fillRect(x, y, w, hh * 0.015); }
      else if (!k) { a.fillStyle = 'rgba(200,190,170,0.35)'; a.fillRect(x, y0 + hh * 0.72, w, hh * 0.28); a.fillStyle = 'rgba(240,225,190,0.35)'; for (let i = 0; i < 4; i++) a.fillRect(x + (i + 0.4) * w / 4, y0 + hh * 0.12, w * 0.04, hh * 0.05); }
      a.restore();
      const g = a.createLinearGradient(0, y0, 0, y0 + hh * 0.25); g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); a.fillStyle = g; a.fillRect(x, y0, w, hh * 0.25);
      a.fillStyle = '#dcdbd6'; h.fillStyle = '#000'; if (!k) { a.fillRect(x + w * 0.49, y0, w * 0.02, hh); h.fillRect(x + w * 0.49, y0, w * 0.02, hh); } else { a.fillRect(x + w * 0.1, y0 + hh * 0.5, w * 0.06, hh * 0.14); h.fillRect(x + w * 0.1, y0 + hh * 0.5, w * 0.06, hh * 0.14); a.fillRect(x, y0 + hh * 0.2, w, hh * 0.015); h.fillRect(x, y0 + hh * 0.2, w, hh * 0.015); }
    });
    if (what === 'goods') { a.fillStyle = '#d8452e'; a.fillRect(S * 0.08, S * 0.12, S * 0.13, S * 0.1); h.fillStyle = '#000'; h.fillRect(S * 0.08, S * 0.12, S * 0.13, S * 0.1); a.fillStyle = '#fff'; a.font = '800 ' + S * 0.05 + 'px Arial, sans-serif'; a.textAlign = 'center'; a.textBaseline = 'middle'; a.fillText('SALE', S * 0.145, S * 0.17); }
    a.fillStyle = 'rgba(0,0,0,0.16)'; a.fillRect(S * 0.03, S * 0.8, S * 0.62, S * 0.012);
  }

  // ---- the texture and its shader (browser only) -------------------------------------------------------------------
  /** Paints every layer at S x S pixels into one sRGB array texture, its alpha the height or the glass. */
  function makeTexture(S) {
    const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c.getContext('2d', { willReadFrequently: true }); };
    const a = mk(), h = mk(), N = LAYERS.length, data = new Uint8Array(S * S * 4 * N);
    LAYERS.forEach((l, k) => {
      let q = 1234567 + k * 99991; const r = () => { q = Math.imul(q ^ (q >>> 15), 1 | q); q ^= q + Math.imul(q ^ (q >>> 7), 61 | q); return ((q ^ (q >>> 14)) >>> 0) / 4294967296; };
      let n = 987654321 + k; const rn = () => { n ^= n << 13; n ^= n >>> 17; n ^= n << 5; return (n >>> 0) / 4294967296; };
      a.globalAlpha = h.globalAlpha = 1; a.fillStyle = '#fff'; a.fillRect(0, 0, S, S); h.fillStyle = '#808080'; h.fillRect(0, 0, S, S);
      l.draw(a, h, S, r);
      const A = a.getImageData(0, 0, S, S).data, H = h.getImageData(0, 0, S, S).data, base = k * S * S * 4;
      for (let y = 0; y < S; y++) { let s = y * S * 4, d = base + (S - 1 - y) * S * 4;   // row 0 of a layer is its bottom
        for (let x = 0; x < S; x++, s += 4, d += 4) { const m = l.noise ? 1 + l.noise * (rn() - 0.5) : 1; data[d] = Math.min(255, A[s] * m); data[d + 1] = Math.min(255, A[s + 1] * m); data[d + 2] = Math.min(255, A[s + 2] * m); data[d + 3] = H[s]; } }
    });
    const t = new THREE.DataArrayTexture(data, S, S, N);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
    return t;
  }
  const uNight = { value: 0 };
  /** The shader of a material that draws from the array: tints by the vertex colour, bumps from the heights, makes
   *  glass glossy and lights windows at night. haze: world.js's fog patch, run first. */
  function patch(m, tex, bump, haze) {
    const N = LAYERS.length, lay = LAYERS.map(l => new THREE.Vector4(l.rough, l.metal, bump ? l.bump : 0, l.kind));
    m.onBeforeCompile = (sh) => {
      if (haze) haze(sh);
      sh.uniforms.tFac = { value: tex }; sh.uniforms.uLay = { value: lay }; sh.uniforms.uNight = uNight;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aT; varying vec3 vT;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvT = aT;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vT; uniform highp sampler2DArray tFac; uniform vec4 uLay[' + N + ']; uniform float uNight;\nfloat fHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }')
        .replace('#include <color_fragment>', /* glsl */`
          int fL = int(vT.z + 0.02); vec4 fLay = uLay[fL]; vec4 fT = texture(tFac, vec3(vT.xy, float(fL)));
          float fGlass = (fLay.w > 0.5 && fLay.w < 2.5) ? fT.a : 0.0, fOwn = fLay.w > 2.5 ? 1.0 - smoothstep(0.1, 0.5, fT.a) : fGlass;
          diffuseColor.rgb *= fT.rgb * mix(vColor.rgb, vec3(1.0), fOwn);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(fLay.x, 0.12, fGlass);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(fLay.y, 0.35, fGlass);')
        .replace('#include <normal_fragment_maps>', bump ? /* glsl */`#include <normal_fragment_maps>
          if (fLay.z > 0.0) {
            vec2 fdx = dFdx(vT.xy), fdy = dFdy(vT.xy); float fh = fT.a, hx = texture(tFac, vec3(vT.xy + fdx, float(fL))).a - fh, hy = texture(tFac, vec3(vT.xy + fdy, float(fL))).a - fh;
            vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float fd = dot(sx, r1);
            normal = normalize(abs(fd) * normal - sign(fd) * fLay.z * (hx * r1 + hy * r2));
          }` : '#include <normal_fragment_maps>')
        .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
          if (fGlass > 0.0 && uNight > 0.0) {
            float on = step(0.12, fract(vT.z + 0.02)) * mix(0.35, 1.15, fract(vT.y * 0.999)) * (0.6 + 0.5 * fHash(floor(vT.xx * 0.999) + floor(vColor.rg * 61.0))); vec3 lc = vec3(1.0, 0.72, 0.38);
            if (fLay.w > 1.5) { float hh = fHash(floor(vT.xy * 8.0) + floor(vColor.rg * 61.0)); on = step(hh, 0.36); lc = hh < 0.12 ? vec3(1.0, 0.89, 0.62) : hh < 0.24 ? vec3(1.0, 0.68, 0.28) : vec3(0.62, 0.77, 1.0); }
            totalEmissiveRadiance += uNight * fGlass * on * lc * (0.45 + 0.9 * fT.rgb);
          }`);
    };
    m.customProgramCacheKey = () => 'facade' + (bump ? 1 : 0);
    return m;
  }
  /** How dark it is, 0 by day to 1 at night: the lit windows glow by it. */
  function setNight(n) { uNight.value = n * 0.95; }

  // ---- building one mesh -------------------------------------------------------------------------------------------
  const colCache = new Map();
  /** A CSS colour as linear [r, g, b], cached (parsing one for every face of a suburb took longer than the faces). */
  function lin(css) { let c = colCache.get(css); if (!c) { const C = new THREE.Color().setStyle(css); c = [C.r, C.g, C.b]; colCache.set(css, c); } return c; }
  /** Collects faces for one merged mesh in two groups (0 solid things, 1 slabs laid on the ground), relative to
   *  (ox, oz) so far-off towns keep their precision. */
  function Buf(ox, oz) {
    const g = [0, 1].map(() => ({ pos: [], nor: [], col: [], t: [], idx: [] }));
    /** A face: p its four corners in order round it, n its outward normal, uvs one [u, v] a corner (texture repeats),
     *  L its layer (plus 0.25: a window lit at night), foot darkens the first two corners (the foot of a wall). */
    function quad(gi, p, n, col, uvs, L = 0, foot = 1) {
      const G = g[gi], v = G.pos.length / 3, c = lin(col);
      for (let i = 0; i < 4; i++) { const k = i < 2 ? foot : 1; G.pos.push(p[i][0] - ox, p[i][1], p[i][2] - oz); G.nor.push(n[0], n[1], n[2]); G.col.push(c[0] * k, c[1] * k, c[2] * k); G.t.push(uvs ? uvs[i][0] : 0, uvs ? uvs[i][1] : 0, L); }
      const e1 = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], e2 = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
      const cx = e1[1] * e2[2] - e1[2] * e2[1], cy = e1[2] * e2[0] - e1[0] * e2[2], cz = e1[0] * e2[1] - e1[1] * e2[0];
      if (cx * n[0] + cy * n[1] + cz * n[2] >= 0) G.idx.push(v, v + 1, v + 2, v, v + 2, v + 3); else G.idx.push(v, v + 2, v + 1, v, v + 3, v + 2);
    }
    /** A triangle; n its normal (left out: worked out, facing up). uvs as quad. */
    function tri(gi, p, col, uvs, L = 0, n = null) {
      const G = g[gi], v = G.pos.length / 3, c = lin(col), m = triNormal(p), want = n || (m[1] < 0 ? [-m[0], -m[1], -m[2]] : m);
      for (let i = 0; i < 3; i++) { G.pos.push(p[i][0] - ox, p[i][1], p[i][2] - oz); G.nor.push(want[0], want[1], want[2]); G.col.push(c[0], c[1], c[2]); G.t.push(uvs ? uvs[i][0] : 0, uvs ? uvs[i][1] : 0, L); }
      if (m[0] * want[0] + m[1] * want[1] + m[2] * want[2] >= 0) G.idx.push(v, v + 1, v + 2); else G.idx.push(v, v + 2, v + 1);
    }
    /** A rounded shrub at (x, y, z): r across, h tall, with smooth normals. */
    function blob(x, y, z, r, h, col, L, seed, K = 6) {
      const G = g[0], v = G.pos.length / 3, c = lin(col), rings = [[0.0, 0.72, 0.55], [0.5, 1, 0.9], [0.85, 0.62, 1.1]];
      const put = (px, py, pz, nx, ny, nz, k, u, w) => { const l = Math.hypot(nx, ny, nz) || 1; G.pos.push(px - ox, py, pz - oz); G.nor.push(nx / l, ny / l, nz / l); G.col.push(c[0] * k, c[1] * k, c[2] * k); G.t.push(u, w, L); };
      rings.forEach(([t, q, k], j) => { for (let i = 0; i <= K; i++) { const a = i / K * Math.PI * 2, w = q * r * (0.82 + 0.36 * hash2(seed + (i % K) * 13, j * 7 + 3)), s = Math.sin(a), e = Math.cos(a); put(x + e * w, y + t * h, z + s * w, e, (t - 0.35) * 1.4, s, k, i / K * 5 * r, t * h * 1.4); } });
      put(x, y + h, z, 0, 1, 0, 1.2, 2.5 * r, h * 1.6);
      for (let j = 0; j < 2; j++) for (let i = 0; i < K; i++) { const p = v + j * (K + 1) + i, q = p + K + 1; G.idx.push(p, q, p + 1, p + 1, q, q + 1); }
      for (let i = 0; i < K; i++) { const p = v + 2 * (K + 1) + i; G.idx.push(p, v + 3 * (K + 1), p + 1); }
    }
    function mesh(name, mats) {
      let nv = 0, ni = 0; for (const G of g) { nv += G.pos.length / 3; ni += G.idx.length; }
      if (!nv) return null;
      // typed arrays filled in place: a big city's chunk has too many numbers to spread into one push
      const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), t = new Float32Array(nv * 3);
      const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), geo = new THREE.BufferGeometry();
      let base = 0, start = 0;
      g.forEach((G, gi) => {
        pos.set(G.pos, base * 3); nor.set(G.nor, base * 3); col.set(G.col, base * 3); t.set(G.t, base * 3);
        for (let i = 0; i < G.idx.length; i++) idx[start + i] = G.idx[i] + base;
        if (G.idx.length) geo.addGroup(start, G.idx.length, gi);
        start += G.idx.length; base += G.pos.length / 3;
      });
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('aT', new THREE.BufferAttribute(t, 3));
      geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, mats); m.name = name; m.castShadow = true; m.receiveShadow = true;
      return m;
    }
    return { quad, tri, blob, mesh };
  }
  function triNormal(p) {
    const e1 = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], e2 = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(n[0], n[1], n[2]) || 1;
    return [n[0] / l, n[1] / l, n[2] / l];
  }

  // ---- shapes, on a building's own frame -----------------------------------------------------------------------------
  const UP = [0, 1, 0], DOWN = [0, -1, 0];
  /** A building's own frame: s runs along its front from the middle, out runs from its front wall toward the street
   *  (negative: back through the house). P(s, out, y) is a point in the world; n faces the street, sN along s. */
  function frame(pl, o, sgn, alongU) {
    const hw = (alongU ? o.w : o.d) / 2, hd = (alongU ? o.d : o.w) / 2, k = sgn;
    const n = alongU ? [k * pl.vx, 0, k * pl.vz] : [k * pl.ux, 0, k * pl.uz], sN = alongU ? [pl.ux, 0, pl.uz] : [pl.vx, 0, pl.vz];
    const P = (s, out, y) => { const a = alongU ? o.a + s : o.a + k * (hd + out), b = alongU ? o.b + k * (hd + out) : o.b + s; return [pl.ox + a * pl.ux + b * pl.vx, y, pl.oz + a * pl.uz + b * pl.vz]; };
    return { P, n, sN, nB: [-n[0], 0, -n[2]], sB: [-sN[0], 0, -sN[2]], hw, hd, D: hd * 2, alongU, k };
  }
  /** The frame of a house, garage or shed: it faces the side of the block it stands on. */
  const houseFrame = (pl, o) => frame(pl, o, o.face === 'n' || o.face === 'e' ? 1 : -1, o.face === 'n' || o.face === 's');
  /** The frame of a shop: it faces the main road (towns.js: the shops on the high side of it face down toward it). */
  const shopFrame = (pl, o) => frame(pl, o, o.face === 'n' ? -1 : 1, true);
  /** An upright face from A to B (points), y0 to y1, facing n. uv: null for its layer's real size, or [u0, v0, u1, v1];
   *  text reads the right way round. */
  function wall(q, A, B, y0, y1, n, col, L = 0, uv = null, foot = 1) {
    let a = A, b = B; if ((b[0] - a[0]) * n[2] - (b[2] - a[2]) * n[0] < 0) { a = B; b = A; }
    const t = LAYERS[Math.floor(L)].tile, len = Math.hypot(b[0] - a[0], b[2] - a[2]), [u0, v0, u1, v1] = uv || [0, 0, len / t[0], (y1 - y0) / t[1]];
    q.quad(0, [[a[0], y0, a[2]], [b[0], y0, b[2]], [b[0], y1, b[2]], [a[0], y1, a[2]]], n, col, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], L, foot);
  }
  const FIT = [0, 0, 1, 1];
  /** A flat face over s0..s1, out0..out1 at height y (a slab's top, a soffit); up or down. */
  function flat(q, F, s0, s1, o0, o1, y, col, L = 0, up = true, gi = 0) {
    const t = LAYERS[Math.floor(L)].tile, w = (s1 - s0) / t[0], d = (o1 - o0) / t[1];
    q.quad(gi, [F.P(s0, o0, y), F.P(s1, o0, y), F.P(s1, o1, y), F.P(s0, o1, y)], up ? UP : DOWN, col, [[0, 0], [w, 0], [w, d], [0, d]], L);
  }
  /** A box on the frame: its front, two ends, back (unless noBack) and top. */
  function box(q, F, s0, s1, o0, o1, y0, y1, col, L = 0, opt = {}) {
    const c = opt.topCol || col, tl = opt.topL === undefined ? 0 : opt.topL;
    wall(q, F.P(s0, o1, 0), F.P(s1, o1, 0), y0, y1, F.n, col, L, opt.uv); if (!opt.noBack) wall(q, F.P(s0, o0, 0), F.P(s1, o0, 0), y0, y1, F.nB, col, L, opt.uv);
    wall(q, F.P(s1, o0, 0), F.P(s1, o1, 0), y0, y1, F.sN, col, L, opt.uv); wall(q, F.P(s0, o0, 0), F.P(s0, o1, 0), y0, y1, F.sB, col, L, opt.uv);
    if (!opt.noTop) flat(q, F, s0, s1, o0, o1, y1, c, tl);
  }
  /** A sloping roof face with its iron or tiles running up the slope: pts, three or four corners, the first two its eave. */
  function slope(q, pts, col, L) {
    const n0 = triNormal(pts), n = n0[1] < 0 ? n0.map(v => -v) : n0, t = LAYERS[L].tile, p0 = pts[0];
    const e = [pts[1][0] - p0[0], 0, pts[1][2] - p0[2]], el = Math.hypot(e[0], e[2]) || 1, sy = Math.sqrt(Math.max(1e-6, 1 - n[1] * n[1]));
    const uv = pts.map(p => [((p[0] - p0[0]) * e[0] + (p[2] - p0[2]) * e[2]) / el / t[0], (p[1] - p0[1]) / sy / t[1]]);
    if (pts.length === 4) q.quad(0, pts, n, col, uv, L); else q.tri(0, pts, col, uv, L, n);
  }

  // ---- houses --------------------------------------------------------------------------------------------------------
  const GUTTERS = ['#e8e4da', '#d9d3c4', '#4a4f55', '#3c3d3f', '#c9bfa9'], FRAMES = ['#f2f0ea', '#f2f0ea', '#e6dfce', '#3a3d40', '#6d5a48'], DOORS = ['#7a3b2e', '#2f4a5a', '#39503f', '#5a3d2b', '#c9c2b2', '#a8862f', '#2c2e31'];
  const GREENS = ['#5d6f3a', '#6f7d44', '#4c5f38', '#7b8450', '#68763f'], BLOOMS = ['#a8566a', '#8f4f86', '#c4803a', '#b34a3a'], LAWNS = ['#6f8042', '#7c8a4b', '#8a8f55', '#9a9458'];
  const EAVE = 0.45, VDEEP = 1.7;
  /** True for a wall colour that reads as brick (strong and warm); the pale ones are render or weatherboard. */
  function isBrick(css) { const v = parseInt(css.slice(1), 16), r = v >> 16, b = v & 255; return r - b > 58; }
  /** How a house is finished, the same every time you pass: its walls, roof, front, frames and what stands about it. */
  function styleOf(o) {
    const r = (i) => rnd(o, i), brick = isBrick(o.wall), old = r(3) < 0.35;
    return {
      wallL: brick ? ID.brick : r(1) < (o.lane ? 0.75 : 0.4) ? ID.boards : ID.render,
      roofL: r(2) < (brick ? 0.55 : 0.2) ? ID.tile : ID.iron, gable: r(4) < 0.3,
      front: r(5) < 0.34 ? 'verandah' : r(5) < 0.72 ? 'porch' : 'plain', gutter: GUTTERS[Math.floor(r(6) * GUTTERS.length)], frame: FRAMES[Math.floor(r(7) * FRAMES.length)], door: DOORS[Math.floor(r(8) * DOORS.length)],
      win: r(9) < 0.5 ? ID.winA : ID.winB, solar: r(10) < 0.33, lawn: !o.lane && r(11) < 0.62, lawnCol: LAWNS[Math.floor(r(12) * LAWNS.length)], chimney: old && r(13) < 0.4, ac: r(14) < 0.7, hoist: r(15) < 0.6, bins: r(16) < 0.75, bed: r(17) < 0.8,
    };
  }
  /** The house's floor and the foot of its walls, from the ground under it. */
  const levels = (o) => { const fl = o.hi + 0.15; return { fl, base: o.lo - 0.4, top: fl + o.h }; };
  /** Where the front of a house has windows and its door, along s: [middle, width] each. */
  const fronts = (F) => [[-F.hw * 0.55, Math.min(2.6, F.hw * 0.6)], [F.hw * 0.5, Math.min(2.2, F.hw * 0.5)]];
  /** The driveway's middle along s, from the lot's own point (null when the item has none, as in a test fixture). */
  const driveS = (F, o) => (o.da === undefined ? null : F.alongU ? o.da - o.a : o.db - o.b);

  /** A house: walls and roof from far off; with detail its gutters, windows, door, verandah or porch, solar panels and
   *  front lawn. ground(x, z) gives the lie of the land for what is laid on it. */
  function house(q, pl, o, detail, ground) {
    const F = houseFrame(pl, o), st = styleOf(o), { fl, base, top } = levels(o), { hw, hd, D } = F, foot = 0.72;
    for (const [A, B, n] of [[F.P(-hw, 0, 0), F.P(hw, 0, 0), F.n], [F.P(-hw, -D, 0), F.P(hw, -D, 0), F.nB], [F.P(hw, -D, 0), F.P(hw, 0, 0), F.sN], [F.P(-hw, -D, 0), F.P(-hw, 0, 0), F.sB]]) wall(q, A, B, base, top, n, o.wall, st.wallL, null, foot);
    // the roof: a hip, or a gable with its ridge along the longer side; boxed eaves underneath
    const E = EAVE, s1 = hw + E, o0 = -D - E, o1 = E, half = Math.min(s1, hd + E), rise = o.pitch * half, ry = top + rise, mid = -D / 2, C = o.roof;
    const e = [F.P(-s1, o1, top), F.P(s1, o1, top), F.P(s1, o0, top), F.P(-s1, o0, top)];   // front left, front right, back right, back left
    if (s1 >= hd + E) {
      const k = st.gable ? s1 : s1 - (hd + E), r0 = F.P(-k, mid, ry), r1 = F.P(k, mid, ry);
      slope(q, [e[0], e[1], r1, r0], C, st.roofL); slope(q, [e[2], e[3], r0, r1], C, st.roofL);
      if (!st.gable) { slope(q, [e[1], e[2], r1], C, st.roofL); slope(q, [e[3], e[0], r0], C, st.roofL); }
      else { gableEnd(q, e[1], e[2], r1, F.sN, o, st); gableEnd(q, e[3], e[0], r0, F.sB, o, st); }
    } else {
      const k = st.gable ? hd + E : hd + E - s1, r0 = F.P(0, mid + k, ry), r1 = F.P(0, mid - k, ry);
      slope(q, [e[1], e[2], r1, r0], C, st.roofL); slope(q, [e[3], e[0], r0, r1], C, st.roofL);
      if (!st.gable) { slope(q, [e[0], e[1], r0], C, st.roofL); slope(q, [e[2], e[3], r1], C, st.roofL); }
      else { gableEnd(q, e[0], e[1], r0, F.n, o, st); gableEnd(q, e[2], e[3], r1, F.nB, o, st); }
    }
    flat(q, F, -s1, s1, o0, o1, top - 0.005, '#dedad0', 0, false);
    if (!detail) return;
    // gutters all round, just proud of the eaves
    const g0 = top - 0.15, g1 = top + 0.05, G = E + 0.02, gs = hw + G;
    wall(q, F.P(-gs, G, 0), F.P(gs, G, 0), g0, g1, F.n, st.gutter); wall(q, F.P(-gs, -D - G, 0), F.P(gs, -D - G, 0), g0, g1, F.nB, st.gutter);
    wall(q, F.P(gs, -D - G, 0), F.P(gs, G, 0), g0, g1, F.sN, st.gutter); wall(q, F.P(-gs, -D - G, 0), F.P(-gs, G, 0), g0, g1, F.sB, st.gutter);
    // the front: two windows and the door
    fronts(F).forEach(([s, w], i) => wall(q, F.P(s - w / 2, 0.03, 0), F.P(s + w / 2, 0.03, 0), fl + 0.85, fl + 2.15, F.n, st.frame, st.win + (rnd(o, 20 + i) < 0.55 ? 0.25 : 0), FIT));
    wall(q, F.P(-0.55, 0.03, 0), F.P(0.55, 0.03, 0), fl, fl + 2.15, F.n, st.door, ID.door, FIT);
    if (st.front !== 'plain') {
      const w = st.front === 'verandah' ? hw : 1.5, dp = st.front === 'verandah' ? VDEEP : 1.4, y1 = top - 0.12, y0 = top - 0.5, post = '#ece8de';
      slope(q, [F.P(-w - 0.15, dp + 0.15, y0), F.P(w + 0.15, dp + 0.15, y0), F.P(w + 0.15, 0, y1), F.P(-w - 0.15, 0, y1)], C, ID.iron);
      q.quad(0, [F.P(-w - 0.15, dp + 0.15, y0 - 0.02), F.P(w + 0.15, dp + 0.15, y0 - 0.02), F.P(w + 0.15, 0, y1 - 0.02), F.P(-w - 0.15, 0, y1 - 0.02)], DOWN, '#d6d0c2');
      wall(q, F.P(-w - 0.15, dp + 0.16, 0), F.P(w + 0.15, dp + 0.16, 0), y0 - 0.16, y0 + 0.03, F.n, st.gutter);
      for (const sd of [-1, 1]) q.tri(0, [F.P(sd * (w + 0.15), 0, y1), F.P(sd * (w + 0.15), 0, y0 - 0.02), F.P(sd * (w + 0.15), dp + 0.15, y0 - 0.02)], '#d6d0c2', null, 0, sd > 0 ? F.sN : F.sB);
      flat(q, F, -w, w, 0, dp, fl - 0.01, '#bdb8ac', ID.concrete); wall(q, F.P(-w, dp, 0), F.P(w, dp, 0), base, fl - 0.01, F.n, '#a9a498', ID.concrete);
      for (const sd of [-1, 1]) wall(q, F.P(sd * w, 0, 0), F.P(sd * w, dp, 0), base, fl - 0.01, sd > 0 ? F.sN : F.sB, '#a9a498', ID.concrete);
      const np = st.front === 'verandah' ? Math.max(2, Math.round(w * 2 / 3.2)) : 1;
      for (let i = 0; i <= np; i++) { const s = -w + 0.08 + i * (2 * w - 0.16) / np; box(q, F, s - 0.06, s + 0.06, dp - 0.14, dp - 0.02, fl - 0.01, y0, post, 0, { noTop: true, noBack: true }); }
    }
    if (st.solar && !st.gable) solar(q, F, o, e, ry, mid);
    if (st.chimney) box(q, F, hw * 0.35, hw * 0.35 + 0.75, mid - 0.9, mid - 0.3, top, ry + 0.7, '#96664f', ID.brick, { topCol: '#5a5048' });
    if (st.lawn && o.set) {   // the front lawn, from the footpath's edge to the house, stopping at the driveway
      const ds = driveS(F, o), L0 = -o.F / 2, sh = ds === null ? 0 : Math.sign(ds), midLot = ds === null ? 0 : ds - sh * (o.F / 2 - 1.9), a0 = ds !== null && sh < 0 ? ds + 1.6 : midLot + L0 + 0.1, a1 = ds !== null && sh > 0 ? ds - 1.6 : midLot - L0 - 0.1;
      lay(q, F, a0, a1, 0.1, o.set - 0.1, 0.05, st.lawnCol, ID.lawn, ground, 7);
    }
  }
  /** The triangle under a gable's end, boarded, with its barge boards' pale edge. */
  function gableEnd(q, a, b, r, n, o, st) {
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]), t = LAYERS[ID.boards].tile, h = r[1] - a[1];
    q.tri(0, [a, b, r], st.wallL === ID.brick ? '#dcd6c8' : o.wall, [[0, 0], [len / t[0], 0], [len / 2 / t[0], h / t[1]]], ID.boards, n);
    for (const [p, e] of [[a, r], [b, r]]) { const k = 0.03, up = 0.02, dn = 0.2; q.quad(0, [[p[0] + n[0] * k, p[1] - dn, p[2] + n[2] * k], [e[0] + n[0] * k, e[1] - dn, e[2] + n[2] * k], [e[0] + n[0] * k, e[1] + up, e[2] + n[2] * k], [p[0] + n[0] * k, p[1] + up, p[2] + n[2] * k]], n, st.gutter); }
  }
  /** A rack of solar panels on the roof face that looks most to the north (the sun's side here), when there is room. */
  function solar(q, F, o, e, ry, mid) {
    const { hw, hd, D } = F, s1 = hw + EAVE, wide = s1 >= hd + EAVE; if (!wide) return;
    const north = -F.n[2] >= 0, k = s1 - (hd + EAVE); if (Math.abs(F.n[2]) < 0.5 || k < 1.1) return;   // z runs south; the long faces only
    const n = Math.min(6, Math.floor(2 * k / 1.05) + 1), w = n * 1.05 / 2, top = e[0][1], half = hd + EAVE, sl = Math.hypot(half, ry - top), t0 = 0.28, t1 = t0 + 1.72 * (sl > 5.2 ? 2 : 1) / sl;
    const at = (s, t) => { const out = north ? EAVE - half * t : -D - EAVE + half * t; return F.P(s, out, top + (ry - top) * t + 0.09); };
    const p = [at(-w, t0), at(w, t0), at(w, t1), at(-w, t1)], nn = triNormal(p); q.quad(0, p, nn[1] < 0 ? nn.map(v => -v) : nn, '#ffffff', [[0, 0], [n, 0], [n, sl > 5.2 ? 2 : 1], [0, sl > 5.2 ? 2 : 1]], ID.solar);
  }
  /** Lays a rectangle over the ground in pieces no longer than step, lift above it. fitV: 1 or -1 fits the texture
   *  once across its depth, that way up. */
  function lay(q, F, s0, s1, o0, o1, lift, col, L, ground, step, fitV = 0) {
    if (s1 - s0 < 0.3 || o1 - o0 < 0.3) return;
    const na = Math.max(1, Math.ceil((s1 - s0) / step)), nb = Math.max(1, Math.ceil((o1 - o0) / step)), t = LAYERS[L].tile;
    for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) {
      const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([x, y]) => { const s = s0 + (s1 - s0) * x / na, u = o0 + (o1 - o0) * y / nb, p = F.P(s, u, 0); p[1] = ground(p[0], p[2]) + lift; return { p, uv: [(s - s0) / t[0], fitV ? (fitV > 0 ? y / nb : 1 - y / nb) : (u - o0) / t[1]] }; });
      q.quad(1, c.map(k => k.p), UP, col, c.map(k => k.uv), L);
    }
  }

  /** The close-up things about a house (drawn within config townNearM): sills, side and back windows, downpipes, an air
   *  conditioner, bins, garden beds, the letterbox and a clothes line out the back. Nothing stands on the driveway,
   *  where a car parks, or in front of the door. */
  function houseNear(q, pl, o, ground) {
    const F = houseFrame(pl, o), st = styleOf(o), { fl, base, top } = levels(o), { hw, D } = F, ds = driveS(F, o), dside = ds === null ? 1 : Math.sign(ds) || 1;
    const gy = (s, out) => { const p = F.P(s, out, 0); return ground(p[0], p[2]); };
    for (const [s, w] of fronts(F)) box(q, F, s - w / 2 - 0.06, s + w / 2 + 0.06, 0, 0.1, fl + 0.77, fl + 0.85, st.wallL === ID.brick ? '#a58d78' : '#e6e1d5', 0, { noBack: true });
    // the back: a glass slider, a window; a window or two down each side
    wall(q, F.P(-1.1, -D - 0.03, 0), F.P(1.1, -D - 0.03, 0), fl, fl + 2.15, F.nB, st.frame, ID.winA + (rnd(o, 31) < 0.6 ? 0.25 : 0), FIT);
    if (hw > 3.4) wall(q, F.P(hw * 0.6 - 0.7, -D - 0.03, 0), F.P(hw * 0.6 + 0.7, -D - 0.03, 0), fl + 1.0, fl + 2.1, F.nB, st.frame, ID.winB + (rnd(o, 32) < 0.4 ? 0.25 : 0), FIT);
    for (const sd of [-1, 1]) { if (o.gar && sd === dside) continue; for (const t of [0.3, 0.72]) wall(q, F.P(sd * (hw + 0.03), -D * t - 0.6, 0), F.P(sd * (hw + 0.03), -D * t + 0.6, 0), fl + 1.0, fl + 2.1, sd > 0 ? F.sN : F.sB, st.frame, st.win + (rnd(o, 33 + sd) < 0.4 ? 0.25 : 0), FIT); }
    for (const sd of [-1, 1]) box(q, F, sd * (hw - 0.12) - 0.04, sd * (hw - 0.12) + 0.04, 0, 0.09, base, top - 0.1, st.gutter, 0, { noTop: true, noBack: true });
    // down the narrow side, away from the driveway: the air conditioner and the bins
    const off = -dside * (hw + 0.42);
    if (st.ac) { const u = -D * 0.5, y = gy(off, u) + 0.12; box(q, F, off - 0.18, off + 0.18, u - 0.45, u + 0.45, y, y + 0.68, '#e3e1da', ID.iron, { topCol: '#d6d4cc' }); }
    if (st.bins) [['#2f4a38', '#8f2f28'], ['#2f4a38', '#c9a52c']].forEach(([body, lid], i) => { const u = -1.0 - i * 0.72, y = gy(off, u); box(q, F, off - 0.27, off + 0.27, u - 0.29, u + 0.29, y, y + 0.95, body, 0, { noTop: true }); box(q, F, off - 0.29, off + 0.29, u - 0.31, u + 0.31, y + 0.95, y + 1.04, lid, 0); });
    // garden beds along the front, clear of the door's path and the driveway
    if (st.bed) {
      const u0 = st.front === 'verandah' ? VDEEP + 0.15 : 0.12, u1 = u0 + 0.95;
      for (const sd of [-1, 1]) {
        const a = sd * (st.front === 'porch' ? 1.8 : 1.0), b = sd * (ds !== null && sd === dside ? Math.min(hw - 0.1, Math.abs(ds) - 2.1) : hw - 0.1); if (sd * (b - a) < 1.2) continue; const s0 = Math.min(a, b), s1 = Math.max(a, b);
        lay(q, F, s0, s1, u0, u1, 0.09, '#6b4a36', ID.lawn, ground, 6);
        const n = Math.min(6, Math.max(2, Math.round((s1 - s0) / 1.05)));
        for (let i = 0; i < n; i++) { const r = rnd(o, 40 + i * 3 + sd), s = s0 + (i + 0.5) * (s1 - s0) / n, u = (u0 + u1) / 2 + (r - 0.5) * 0.2, p = F.P(s, u, 0), w = 0.32 + 0.22 * r; q.blob(p[0], gy(s, u) - 0.02, p[2], w, 0.45 + 0.6 * rnd(o, 60 + i + sd), r < 0.2 ? BLOOMS[Math.floor(rnd(o, 70 + i) * BLOOMS.length)] : GREENS[Math.floor(rnd(o, 80 + i) * GREENS.length)], ID.leaf, Math.round(r * 1e5)); }
      }
    }
    if (o.set && ds !== null) {   // the letterbox, at the footpath beside the driveway
      const s = ds - dside * 1.95, u = o.set - 0.35, y = gy(s, u), c = rnd(o, 90) < 0.5 ? '#3a3d40' : '#e6e1d5'; if (rnd(o, 91) < 0.45) box(q, F, s - 0.2, s + 0.2, u - 0.2, u + 0.2, y - 0.1, y + 1.0, o.wall, st.wallL, { topCol: '#cfc9bc' });
      else { box(q, F, s - 0.04, s + 0.04, u - 0.04, u + 0.04, y - 0.1, y + 0.85, c, 0, { noTop: true }); box(q, F, s - 0.15, s + 0.15, u - 0.2, u + 0.2, y + 0.85, y + 1.12, c, 0); }
    }
    const yard = (o.D || 0) - (o.set || 0) - D;   // from the back wall to the back fence
    if (st.hoist && yard > 7) hoist(q, F, -dside * hw * 0.35, -D - Math.min(5, yard * 0.55), gy, o);
  }
  /** A rotary clothes line: the post, four arms, the lines round them and some washing. */
  function hoist(q, F, s, u, gy, o) {
    const y = gy(s, u), H = y + 1.95, R = 1.6, steel = '#a9adb0'; box(q, F, s - 0.035, s + 0.035, u - 0.035, u + 0.035, y - 0.1, H, steel, 0, { noTop: true });
    const c = [[-R, -R], [R, -R], [R, R], [-R, R]].map(([a, b]) => [s + a, u + b]);
    const strip = (a, b, y0, y1, col) => { const A = F.P(a[0], a[1], 0), B = F.P(b[0], b[1], 0), dx = B[0] - A[0], dz = B[2] - A[2], l = Math.hypot(dx, dz) || 1, n = [dz / l, 0, -dx / l]; wall(q, A, B, y0, y1, n, col); wall(q, A, B, y0, y1, [-n[0], 0, -n[2]], col); };
    for (let i = 0; i < 4; i++) {
      strip([s, u], c[i], H - 0.05, H, steel); for (const k of [1, 0.6]) { const m = (p) => [s + (p[0] - s) * k, u + (p[1] - u) * k]; strip(m(c[i]), m(c[(i + 1) % 4]), H - 0.015, H, '#c9ccce'); }
      if (rnd(o, 100 + i) < 0.6) { const A = c[i], B = c[(i + 1) % 4], f = (t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t], cols = ['#d8d2c4', '#6f8fa8', '#c06a4a', '#4d5d49', '#e6e1d5']; for (let j = 0; j < 3; j++) if (rnd(o, 110 + i * 4 + j) < 0.65) strip(f(0.08 + j * 0.31), f(0.3 + j * 0.31), H - 0.5 - 0.35 * rnd(o, 120 + i * 4 + j), H - 0.02, cols[Math.floor(rnd(o, 130 + i * 4 + j) * cols.length)]); }
    }
  }

  // ---- what stands beside them -----------------------------------------------------------------------------------------
  /** A garage: its walls, an iron lid with a gutter round it, and with detail its panelled door. */
  function garage(q, pl, o, detail) {
    const F = houseFrame(pl, o), { fl, base, top } = levels(o), { hw, D } = F, L = isBrick(o.col) ? ID.brick : ID.render;
    for (const [A, B, n] of [[F.P(-hw, 0, 0), F.P(hw, 0, 0), F.n], [F.P(-hw, -D, 0), F.P(hw, -D, 0), F.nB], [F.P(hw, -D, 0), F.P(hw, 0, 0), F.sN], [F.P(-hw, -D, 0), F.P(-hw, 0, 0), F.sB]]) wall(q, A, B, base, top, n, o.col, L, null, 0.72);
    flat(q, F, -hw - 0.1, hw + 0.1, -D - 0.1, 0.25, top + 0.02, o.roof, ID.iron);
    if (!detail) return;
    flat(q, F, -hw - 0.1, hw + 0.1, -D - 0.1, 0.25, top - 0.13, '#dedad0', 0, false);
    const g = GUTTERS[Math.floor(rnd(o, 1) * GUTTERS.length)], y0 = top - 0.13, y1 = top + 0.04;
    wall(q, F.P(-hw - 0.1, 0.25, 0), F.P(hw + 0.1, 0.25, 0), y0, y1, F.n, g); wall(q, F.P(-hw - 0.1, -D - 0.1, 0), F.P(hw + 0.1, -D - 0.1, 0), y0, y1, F.nB, g);
    wall(q, F.P(hw + 0.1, -D - 0.1, 0), F.P(hw + 0.1, 0.25, 0), y0, y1, F.sN, g); wall(q, F.P(-hw - 0.1, -D - 0.1, 0), F.P(-hw - 0.1, 0.25, 0), y0, y1, F.sB, g);
    wall(q, F.P(-hw + 0.3, 0.03, 0), F.P(hw - 0.3, 0.03, 0), fl - 0.12, fl + 2.12, F.n, ['#e2dfd6', '#8d9296', '#d9d0bd', '#5a5f64'][Math.floor(rnd(o, 2) * 4)], ID.roller, FIT);
  }
  /** A garden shed: ribbed steel, a low skillion roof and a sliding door. */
  function shed(q, pl, o, detail) {
    const F = houseFrame(pl, o), { base, fl, top } = levels(o), { hw, D } = F, hi = top + 0.28;
    wall(q, F.P(-hw, 0, 0), F.P(hw, 0, 0), base, hi, F.n, o.col, ID.iron, null, 0.75); wall(q, F.P(-hw, -D, 0), F.P(hw, -D, 0), base, top, F.nB, o.col, ID.iron, null, 0.75);
    for (const sd of [-1, 1]) { const n = sd > 0 ? F.sN : F.sB; wall(q, F.P(sd * hw, -D, 0), F.P(sd * hw, 0, 0), base, top, n, o.col, ID.iron, null, 0.75); q.tri(0, [F.P(sd * hw, -D, top), F.P(sd * hw, 0, top), F.P(sd * hw, 0, hi)], o.col, null, 0, n); }
    slope(q, [F.P(-hw - 0.1, -D - 0.12, top), F.P(hw + 0.1, -D - 0.12, top), F.P(hw + 0.1, 0.12, hi + 0.02), F.P(-hw - 0.1, 0.12, hi + 0.02)], '#c4c7c6', ID.iron);
    if (detail) wall(q, F.P(-0.6, 0.03, 0), F.P(0.6, 0.03, 0), fl - 0.1, fl + 1.95, F.n, '#6d7276', ID.fence, [0, 0, 0.5, 1]);
  }
  /** A carport: an iron roof on four posts over the driveway. */
  function carport(q, pl, o, ground) {
    const F = houseFrame(pl, o), { hw, D } = F, y = o.hi + 0.15 + o.h;
    flat(q, F, -hw, hw, -D, 0, y, o.col, ID.iron); flat(q, F, -hw, hw, -D, 0, y - 0.12, '#cfcac0', 0, false);
    wall(q, F.P(-hw, 0, 0), F.P(hw, 0, 0), y - 0.14, y + 0.03, F.n, '#d8d4cc'); wall(q, F.P(-hw, -D, 0), F.P(hw, -D, 0), y - 0.14, y + 0.03, F.nB, '#d8d4cc');
    wall(q, F.P(hw, -D, 0), F.P(hw, 0, 0), y - 0.14, y + 0.03, F.sN, '#d8d4cc'); wall(q, F.P(-hw, -D, 0), F.P(-hw, 0, 0), y - 0.14, y + 0.03, F.sB, '#d8d4cc');
    for (const s of [-hw + 0.1, hw - 0.1]) for (const u of [-0.1, -D + 0.1]) { const p = F.P(s, u, 0); box(q, F, s - 0.045, s + 0.045, u - 0.045, u + 0.045, ground(p[0], p[2]) - 0.1, y - 0.1, '#d8d4cc', 0, { noTop: true }); }
  }
  /** A sheet steel fence between two lots, seen from both sides, with a capping. */
  function fence(q, pl, o) {
    const along = o.w > o.d, y0 = o.lo - 0.1, y1 = o.hi + o.h, h = (along ? o.w : o.d) / 2, W = (a, b) => [pl.ox + a * pl.ux + b * pl.vx, 0, pl.oz + a * pl.uz + b * pl.vz], t = 0.03;
    const A = (k) => (along ? W(o.a - h, o.b + k * t) : W(o.a + k * t, o.b - h)), B = (k) => (along ? W(o.a + h, o.b + k * t) : W(o.a + k * t, o.b + h)), n = along ? [pl.vx, 0, pl.vz] : [pl.ux, 0, pl.uz];
    const uv = [0, 0, h * 2 / LAYERS[ID.fence].tile[0], 1];   // one sheet high whatever the slope
    wall(q, A(1), B(1), y0, y1, n, o.col, ID.fence, uv, 0.8); wall(q, A(-1), B(-1), y0, y1, [-n[0], 0, -n[2]], o.col, ID.fence, uv, 0.8);
  }

  // ---- shops and the city --------------------------------------------------------------------------------------------
  /** Which sign a shop hangs out, 0 to 15 (a car yard's office has none: trade.js puts up its own). */
  const signOf = (o) => Math.floor(rnd(o, 5) * SIGNS.length);
  /** Sign k's corner of the sign layer: [u0, v0, u1, v1]. */
  function signUV(k) { const c = k % 2, r = Math.floor(k / 2); return [c / 2 + 0.004, 1 - (r + 1) / 8 + 0.002, (c + 1) / 2 - 0.004, 1 - r / 8 - 0.002]; }
  /** A shop: walls, parapet with a cornice, a shopfront under a verandah on posts, its sign, and gear on the roof. */
  function shop(q, pl, o, detail, ground) {
    const F = shopFrame(pl, o), { fl, base, top } = levels(o), { hw, D } = F, brick = isBrick(o.wall), L = brick ? ID.brick : rnd(o, 1) < 0.3 ? ID.boards : ID.render, par = top + 1.1, V = o.verandah, vy = fl + 3.1;
    wall(q, F.P(-hw, 0, 0), F.P(hw, 0, 0), base, par, F.n, o.wall, L, null, 0.8); wall(q, F.P(-hw, -D, 0), F.P(hw, -D, 0), base, top, F.nB, o.wall, L, null, 0.72);
    for (const sd of [-1, 1]) { const n = sd > 0 ? F.sN : F.sB; wall(q, F.P(sd * hw, -D, 0), F.P(sd * hw, 0, 0), base, top, n, o.wall, L, null, 0.72); wall(q, F.P(sd * hw, -0.3, 0), F.P(sd * hw, 0, 0), top, par, n, o.wall, L); }
    flat(q, F, -hw, hw, -D, -0.3, top, '#9a9c9d', ID.iron); wall(q, F.P(-hw, -0.3, 0), F.P(hw, -0.3, 0), top, par, F.nB, o.wall, L); flat(q, F, -hw, hw, -0.3, 0, par, '#e6e2d8');
    // the verandah: iron on top, lined below, a deep fascia
    slope(q, [F.P(-hw, V, vy), F.P(hw, V, vy), F.P(hw, 0, vy + 0.35), F.P(-hw, 0, vy + 0.35)], '#b4b8ba', ID.iron);
    q.quad(0, [F.P(-hw, V, vy - 0.05), F.P(hw, V, vy - 0.05), F.P(hw, 0, vy + 0.3), F.P(-hw, 0, vy + 0.3)], DOWN, '#d8d2c4', [[0, 0], [hw, 0], [hw, V / 1.44], [0, V / 1.44]], ID.boards);
    wall(q, F.P(-hw, V, 0), F.P(hw, V, 0), vy - 0.42, vy + 0.02, F.n, '#e4e0d6'); wall(q, F.P(-hw, V - 0.05, 0), F.P(hw, V - 0.05, 0), vy - 0.42, vy, F.nB, '#c9c4b8');
    // the shopfront in bays of about four metres, the lights on in most at night
    const bays = Math.max(1, Math.round((hw * 2 - 0.8) / 4.2)), bw = (hw * 2 - 0.8) / bays, lit = rnd(o, 2) < 0.7 ? 0.25 : 0, kind = rnd(o, 3) < 0.55 ? ID.shopA : ID.shopB;
    for (let i = 0; i < bays; i++) { const s = -hw + 0.4 + i * bw; wall(q, F.P(s, 0.04, 0), F.P(s + bw, 0.04, 0), fl, fl + 2.75, F.n, '#d9d5ca', kind + lit, i % 2 ? [1, 0, 0, 1] : FIT); }
    if (o.two) { const n = Math.max(2, Math.round((hw * 2 - 1) / 2.8)), lit2 = rnd(o, 4) < 0.5 ? 0.25 : 0; for (let i = 0; i < n; i++) { const s = -hw + (i + 0.5) * hw * 2 / n; wall(q, F.P(s - 0.75, 0.04, 0), F.P(s + 0.75, 0.04, 0), fl + 4.35, fl + 5.95, F.n, '#efece4', ID.winA + lit2, FIT); } }
    if (!detail) return;
    wall(q, F.P(-hw - 0.05, 0.12, 0), F.P(hw + 0.05, 0.12, 0), par - 0.16, par + 0.03, F.n, '#efece4'); flat(q, F, -hw - 0.05, hw + 0.05, 0, 0.12, par + 0.03, '#efece4'); flat(q, F, -hw - 0.05, hw + 0.05, 0, 0.12, par - 0.16, '#b9b4a8', 0, false);
    if (!o.yard) {   // the name on the parapet, and again hung from the verandah's edge
      const uv = signUV(signOf(o)), w = Math.min(hw * 1.7, 5.6), h = w / 4.6, y = o.two ? par - 0.36 - h : Math.min(par - 0.28 - h, top + 0.05); wall(q, F.P(-w / 2, 0.07, 0), F.P(w / 2, 0.07, 0), y, y + h, F.n, '#ffffff', ID.signs, uv);
      const w2 = 1.76; wall(q, F.P(-w2 / 2, V + 0.02, 0), F.P(w2 / 2, V + 0.02, 0), vy - 0.41, vy + 0.01, F.n, '#ffffff', ID.signs, uv);
    }
    for (const sd of [-1, 1]) { const s = sd * (hw - 0.3), u = V - 0.2, p = F.P(s, u, 0); box(q, F, s - 0.07, s + 0.07, u - 0.07, u + 0.07, ground(p[0], p[2]) - 0.1, vy, '#e9e6df', 0, { noTop: true }); }
    lay(q, F, -hw, hw, 0.05, V + 0.25, 0.09, '#b1aca1', ID.concrete, ground, 9);
    box(q, F, hw * 0.2, hw * 0.2 + 1.5, -D * 0.55, -D * 0.55 + 1.1, top, top + 0.95, '#c4c6c4', ID.iron, { topCol: '#8b8e8e' });   // the air conditioning
  }
  /** What stands out the front of a shop: a bench, a bin, a pavement board, a tub plant. */
  function shopNear(q, pl, o, ground) {
    if (o.yard) return; const F = shopFrame(pl, o), hw = F.hw, gy = (s, u) => { const p = F.P(s, u, 0); return ground(p[0], p[2]) + 0.09; };
    if (rnd(o, 11) < 0.5) { const s = -hw * 0.45, y = gy(s, 0.6); box(q, F, s - 0.8, s + 0.8, 0.35, 0.8, y + 0.4, y + 0.46, '#8a6a4a', 0); box(q, F, s - 0.8, s + 0.8, 0.28, 0.33, y + 0.5, y + 0.85, '#8a6a4a', 0); for (const k of [-0.65, 0.65]) box(q, F, s + k - 0.03, s + k + 0.03, 0.35, 0.78, y, y + 0.4, '#3a3d40', 0, { noTop: true }); }
    if (rnd(o, 12) < 0.35) { const s = hw * 0.75, u = o.verandah - 0.75, y = gy(s, u); box(q, F, s - 0.26, s + 0.26, u - 0.26, u + 0.26, y, y + 1.0, '#3f5a49', 0, { topCol: '#26332c' }); }
    if (rnd(o, 13) < 0.45) { const s = hw * 0.1, u = o.verandah - 0.9, y = gy(s, u), k = signUV(signOf(o)); for (const sd of [1, -1]) q.quad(0, [F.P(s - 0.32, u + sd * 0.22, y), F.P(s + 0.32, u + sd * 0.22, y), F.P(s + 0.32, u, y + 0.95), F.P(s - 0.32, u, y + 0.95)], sd > 0 ? F.n : F.nB, '#f2efe6', null, 0); wall(q, F.P(s - 0.3, u + 0.17, 0), F.P(s + 0.3, u + 0.17, 0), y + 0.4, y + 0.54, F.n, '#ffffff', ID.signs, k); }
    if (rnd(o, 14) < 0.5) for (const k of [-0.92, 0.9]) { const s = hw * k, u = 0.5, y = gy(s, u), p = F.P(s, u, 0); box(q, F, s - 0.24, s + 0.24, u - 0.24, u + 0.24, y, y + 0.45, '#a8654a', 0, { topCol: '#4a3626' }); q.blob(p[0], y + 0.42, p[2], 0.33, 0.7, GREENS[Math.floor(rnd(o, 15) * GREENS.length)], ID.leaf, Math.round(rnd(o, 16) * 1e5)); }
  }
  /** An office block or a tower: a glass or punched-window skin over a shopfront ground floor. trim: false draws only
   *  its shell (the skyline, seen from all over town), true only what close-up adds: the footing, the ledge over the
   *  ground floor, the parapet and the plant on the roof. */
  function office(q, pl, o, trim) {
    const F = frame(pl, o, 1, true), { fl, base, top } = levels(o), { hw, D } = F, tower = o.t === 'tower', lob = Math.min(4.6, o.h * 0.4), glassy = tower ? rnd(o, 1) < 0.6 : rnd(o, 1) < 0.3, L = glassy ? ID.curtain : ID.grid, fh = tower ? 3.6 : 3.4;
    const cut = tower && o.crown > 0 ? top - o.h * o.crown : top, C = o.wall;
    const ring = (k, y0, y1, col, La, uvOf, pad = 0) => { const w = hw * k + pad, u0 = -D / 2 - D / 2 * k - pad, u1 = -D / 2 + D / 2 * k + pad; for (const [A, B, n, len] of [[F.P(-w, u1, 0), F.P(w, u1, 0), F.n, w * 2], [F.P(-w, u0, 0), F.P(w, u0, 0), F.nB, w * 2], [F.P(w, u0, 0), F.P(w, u1, 0), F.sN, u1 - u0], [F.P(-w, u0, 0), F.P(-w, u1, 0), F.sB, u1 - u0]]) wall(q, A, B, y0, y1, n, col, La, uvOf(len, y1 - y0)); return [w, u0, u1]; };
    if (trim) {
      const none = () => null, y = fl + lob, h = tower ? 2.6 : 1.5; ring(1, base, fl + 0.02, '#8f8d88', ID.concrete, none, 0.03);
      const b = ring(1, y, y + 0.55, '#c3c1bb', ID.concrete, none, 0.35); flat(q, F, -b[0], b[0], b[1], b[2], y, '#8d8b86', 0, false); flat(q, F, -b[0], b[0], b[1], b[2], y + 0.55, '#a9a7a1');
      const p = ring(tower ? 0.3 : 0.35, top, top + h, '#a3a5a6', ID.iron, none); flat(q, F, -p[0], p[0], p[1], p[2], top + h, '#86898a');
      if (!tower) { const r = ring(1, top, top + 0.5, C, ID.render, none, 0.02); wall(q, F.P(-r[0] + 0.2, r[2] - 0.2, 0), F.P(r[0] - 0.2, r[2] - 0.2, 0), top, top + 0.5, F.nB, '#b9b7b1'); wall(q, F.P(-r[0] + 0.2, r[1] + 0.2, 0), F.P(r[0] - 0.2, r[1] + 0.2, 0), top, top + 0.5, F.n, '#b9b7b1'); }
      return;
    }
    const cells = (len, h) => [0, 0, Math.max(1, Math.round(len / 3.2)) / 8, Math.max(1, Math.round(h / fh)) / 8];   // whole windows only
    ring(1, base, fl + lob, '#cfcdc7', ID.shopB + 0.25, (len, h) => [0, 1 - h / lob, Math.max(1, Math.round(len / 5)), 1]);
    ring(1, fl + lob, cut, C, L, cells); flat(q, F, -hw, hw, -D, 0, cut, '#7a7c7d', ID.concrete);
    if (cut < top) { const b = ring(0.72, cut, top, C, L, cells); flat(q, F, -b[0], b[0], b[1], b[2], top, '#7a7c7d', ID.concrete); }
  }
  /** A slab over the ground (paving, a car park, a driveway), in pieces so it follows the slope. */
  function slab(q, pl, o, ground) {
    if (o.inner) { apron(q, pl, o, ground); return; }
    const F = frame(pl, o, 1, true); lay(q, F, -o.w / 2, o.w / 2, -o.d, 0, o.lift || 0.14, o.col, o.bays ? ID.bays : ID.concrete, ground, 12, o.bays ? 1 : 0);
  }
  /** The sealed strip between the highway, wherever it bends, and the kerb: parking bays at the kerb, 6.9 m deep. */
  function apron(q, pl, o, ground) {
    const n = o.inner.length - 1, L = o.bays ? ID.bays : ID.concrete, t = LAYERS[L].tile, W = (a, b) => { const x = pl.ox + a * pl.ux + b * pl.vx, z = pl.oz + a * pl.uz + b * pl.vz; return [x, ground(x, z) + o.lift, z]; };
    for (let i = 0; i < n; i++) {
      const i0 = o.inner[i], i1 = o.inner[i + 1]; if (i0 === null || i1 === null) continue; const a0 = o.a - o.w / 2 + o.w * i / n, a1 = o.a - o.w / 2 + o.w * (i + 1) / n, m = 3;
      if (Math.max(Math.abs(o.kerb - i0), Math.abs(o.kerb - i1)) < 0.3) continue;
      for (let j = 0; j < m; j++) { const P = (a, inn, f) => { const b = inn + (o.kerb - inn) * f; return [W(a, b), [a / t[0], Math.max(0.002, 1 - Math.abs(o.kerb - b) / t[1])]]; }, c = [P(a0, i0, j / m), P(a1, i1, j / m), P(a1, i1, (j + 1) / m), P(a0, i0, (j + 1) / m)]; q.quad(1, c.map(k => k[0]), UP, o.col, c.map(k => k[1]), L); }
    }
  }
  /** A street tree in the paving: a guard round its foot, a trunk and a rounded crown. */
  function tree(q, pl, o, ground) {
    const F = frame(pl, o, 1, true), p = F.P(0, -o.d / 2, 0), y = ground(p[0], p[2]) + 0.1, h = o.h, g = GREENS[Math.floor(o.pick * GREENS.length)], sd = Math.round(o.pick * 1e5);
    box(q, F, -0.09, 0.09, -0.29, -0.11, y - 0.2, y + h * 0.55, '#6d5d4c', 0, { noTop: true });
    flat(q, F, -0.6, 0.6, -0.8, 0.4, y + 0.1, '#5c4636', 0);
    q.blob(p[0], y + h * 0.42, p[2], h * 0.32, h * 0.56, g, ID.leaf, sd, 5);
  }
  /** Close by, a street tree's crown is a few lumps, not one. */
  function treeNear(q, pl, o, ground) {
    const F = frame(pl, o, 1, true), p = F.P(0, -o.d / 2, 0), y = ground(p[0], p[2]) + 0.1, h = o.h, g = GREENS[Math.floor(o.pick * GREENS.length)], sd = Math.round(o.pick * 1e5);
    for (let i = 0; i < 4; i++) { const t = (i + o.pick) * Math.PI / 2, r = h * (0.17 + 0.03 * i); q.blob(p[0] + Math.cos(t) * r, y + h * (0.46 + 0.07 * i), p[2] + Math.sin(t) * r, h * (0.24 - 0.02 * i), h * (0.34 - 0.02 * i), i % 2 ? g : GREENS[(Math.floor(o.pick * GREENS.length) + 1) % GREENS.length], ID.leaf, sd + i * 7); }
  }

  const api = { LAYERS, ID, SIGNS, makeTexture, patch, setNight, Buf, styleOf, isBrick, houseFrame, shopFrame, signUV, signOf, house, houseNear, garage, shed, carport, fence, shop, shopNear, office, slab, tree, treeNear, lay, driveS, EAVE, triNormal };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.Facades = api;
  return api;
})();
