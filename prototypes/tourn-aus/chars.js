// PROTOTYPE - NOT FOR PRODUCTION
// chars.js: the people. Rigged ForgeGUI figures (Meshy rigs: the same 24 joint names on everyone), their clips,
// a retarget that bakes one figure's clip onto another figure's skeleton, and the layers the game puts on top of
// a clip after the mixer runs: looking at you, talking with the hands, waving, holding a rod (two-bone IK).
// Figures face +z (glTF front), +x is their left, +y up.
'use strict';
const Chars = (() => {
  const T = THREE;
  const kinds = {};          // key -> { scene, clips: { idle, walk, run }, scale, lift, nat: { walk, run }, fwd, len }
  const q1 = new T.Quaternion(), q2 = new T.Quaternion(), q3 = new T.Quaternion(), qR = new T.Quaternion(), qI = new T.Quaternion();
  const v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), v4 = new T.Vector3(), v5 = new T.Vector3();
  const BONE = { hips: 'Hips', spine: 'Spine01', chest: 'Spine02', neck: 'neck', head: 'Head',
    rArm: 'RightArm', rFore: 'RightForeArm', rHand: 'RightHand', lArm: 'LeftArm', lFore: 'LeftForeArm', lHand: 'LeftHand',
    lFoot: 'LeftFoot', rFoot: 'RightFoot', lThigh: 'LeftUpLeg', lShin: 'LeftLeg', rThigh: 'RightUpLeg', rShin: 'RightLeg' };
  // limb bone -> the next bone down the chain (retarget matches where each limb points)
  const LIMB = { LeftShoulder: 'LeftArm', LeftArm: 'LeftForeArm', LeftForeArm: 'LeftHand', RightShoulder: 'RightArm', RightArm: 'RightForeArm',
    RightForeArm: 'RightHand', LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot', RightUpLeg: 'RightLeg', RightLeg: 'RightFoot' };

  /** Clone a skinned glTF scene: the node tree, and every skinned mesh rebound to the clone's own bones. */
  function cloneSkinned(src) {
    const map = new Map(), out = src.clone(true);
    const a = [], b = []; src.traverse(o => a.push(o)); out.traverse(o => b.push(o));
    a.forEach((o, i) => map.set(o, b[i]));
    a.forEach((o, i) => {
      if (!o.isSkinnedMesh) return;
      const c = b[i], sk = o.skeleton;
      c.bind(new T.Skeleton(sk.bones.map(x => map.get(x)), sk.boneInverses.map(m => m.clone())), o.bindMatrix.clone());
    });
    return out;
  }
  /** Keep the clip tracks a figure needs: every rotation, the hips' position. Scale tracks and fixed bone offsets go. */
  function trim(clip) {
    clip.tracks = clip.tracks.filter(t => t.name.endsWith('.quaternion') || t.name === 'Hips.position');
    return clip;
  }
  function bones(root) { const o = {}; for (const [k, n] of Object.entries(BONE)) o[k] = root.getObjectByName(n); return o; }
  /** Rest pose: every bone's local rotation and position, so a template can be put back after a bake. */
  function saveRest(root) { const r = []; root.traverse(o => { if (o.isBone) r.push([o, o.quaternion.clone(), o.position.clone()]); }); return r; }
  function putRest(rest) { for (const [o, q, p] of rest) { o.quaternion.copy(q); o.position.copy(p); } }

  /**
   * Bake a clip made for one figure onto another figure's skeleton. Each bone takes the same turn away from its own
   * rest pose, measured in world space, so rigs whose bones point different ways at rest still pose the same; the hips'
   * travel scales with hip height. Both rests are the A pose the rigs were made in.
   */
  function retarget(clip, from, to, fps = 30) {
    const S = kinds[from], D = kinds[to];
    const sR = S.scene, dR = D.scene, sRest = saveRest(sR);
    sR.updateMatrixWorld(true); dR.updateMatrixWorld(true);
    const order = []; D.bonesT.hips.traverse(o => { if (o.isBone) order.push(o); });
    const pairs = order.map(d => ({ d, s: sR.getObjectByName(d.name) })).filter(p => p.s);
    for (const p of pairs) {
      p.sRest = p.s.getWorldQuaternion(new T.Quaternion()).invert();
      p.dRest = p.d.getWorldQuaternion(new T.Quaternion());
      p.vals = [];
      // limbs also point where the source's limb points: the two A poses hold the arms at different angles, so the turn
      // alone would leave one figure's arms out from its sides. The twist still comes from the turn.
      const c = LIMB[p.d.name] && p.d.getObjectByName(LIMB[p.d.name]), sc = c && p.s.getObjectByName(LIMB[p.d.name]);
      if (c && sc && c.parent === p.d) { p.dir = c.position.clone().normalize(); p.sChild = sc; }
    }
    const sHips = S.bonesT.hips, dHips = D.bonesT.hips;
    const sHip0 = sHips.getWorldPosition(new T.Vector3()), dHip0 = dHips.getWorldPosition(new T.Vector3());
    const ratio = dHip0.y / sHip0.y, hipVals = [];
    const dParentInv = dHips.parent.matrixWorld.clone().invert(), dParentQ = dHips.parent.getWorldQuaternion(new T.Quaternion());
    const mixer = new T.AnimationMixer(sR), act = mixer.clipAction(clip); act.play();
    const n = Math.max(2, Math.round(clip.duration * fps) + 1), times = [];
    const world = new Map();
    for (let i = 0; i < n; i++) {
      const t = Math.min(clip.duration, i / fps); times.push(t);
      mixer.setTime(t); sR.updateMatrixWorld(true);
      world.clear();
      for (const p of pairs) {
        const tw = p.s.getWorldQuaternion(new T.Quaternion()).multiply(p.sRest).multiply(p.dRest); // the source's turn, on the target's rest
        if (p.dir) {
          v2.copy(p.dir).applyQuaternion(tw);                                                       // where the target limb would point
          p.sChild.getWorldPosition(v3).sub(p.s.getWorldPosition(v4)).normalize();                  // where the source limb points
          tw.premultiply(q1.setFromUnitVectors(v2, v3));
        }
        world.set(p.d, tw);
        const pw = world.get(p.d.parent) || (p.d.parent === dHips.parent ? dParentQ : p.d.parent.getWorldQuaternion(new T.Quaternion()));
        const lq = pw.clone().invert().multiply(tw);
        p.vals.push(lq.x, lq.y, lq.z, lq.w);
      }
      sHips.getWorldPosition(v1).sub(sHip0).multiplyScalar(ratio).add(dHip0).applyMatrix4(dParentInv);
      hipVals.push(v1.x, v1.y, v1.z);
    }
    act.stop(); mixer.uncacheRoot(sR); putRest(sRest); sR.updateMatrixWorld(true);
    const tracks = pairs.map(p => new T.QuaternionKeyframeTrack(p.d.name + '.quaternion', times, p.vals));
    tracks.push(new T.VectorKeyframeTrack('Hips.position', times, hipVals));
    return new T.AnimationClip(clip.name + '@' + to, clip.duration, tracks);
  }

  /** How fast a figure covers ground at time scale 1 in an in-place clip: the speed of the planted foot. */
  function natSpeed(K, clip) {
    const r = K.scene, rest = saveRest(r), b = K.bonesT, mixer = new T.AnimationMixer(r), act = mixer.clipAction(clip); act.play();
    const sp = [], dt = 1 / 120; let prev = null;
    for (let t = 0; t <= clip.duration; t += dt) {
      mixer.setTime(t); r.updateMatrixWorld(true);
      const L = b.lFoot.getWorldPosition(new T.Vector3()), R = b.rFoot.getWorldPosition(new T.Vector3());
      if (prev) { const low = L.y < R.y ? 0 : 1, f = low ? R : L, pf = low ? prev[1] : prev[0]; if (Math.abs(L.y - R.y) > 0.015) sp.push((pf.z - f.z) / dt); }
      prev = [L, R];
    }
    act.stop(); mixer.uncacheRoot(r); putRest(rest); r.updateMatrixWorld(true);
    sp.sort((a, c) => a - c);
    return Math.abs(sp[Math.floor(sp.length / 2)] || 1) * K.scale;
  }

  /**
   * Register a rigged figure. scene: its glTF scene in its A pose; clips: { name: AnimationClip } that came with it;
   * height: metres tall it should stand. Clips it lacks (idle, usually) are baked from the first figure that has them.
   */
  function add(key, scene, clips, height) {
    scene.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(scene), h = box.max.y - box.min.y || 1;
    const K = kinds[key] = { scene, clips: {}, scale: height / h, lift: -box.min.y * (height / h), nat: {}, bonesT: bones(scene) };
    for (const [n, c] of Object.entries(clips)) K.clips[n] = trim(c);
    const head = K.bonesT.head; // which way the face points, in the head bone's own frame
    K.fwd = new T.Vector3(0, 0, 1).applyQuaternion(head.getWorldQuaternion(new T.Quaternion()).invert());
    const bp = o => o.getWorldPosition(new T.Vector3());
    K.len = { rUp: bp(K.bonesT.rArm).distanceTo(bp(K.bonesT.rFore)), rLo: bp(K.bonesT.rFore).distanceTo(bp(K.bonesT.rHand)),
      lUp: bp(K.bonesT.lArm).distanceTo(bp(K.bonesT.lFore)), lLo: bp(K.bonesT.lFore).distanceTo(bp(K.bonesT.lHand)) };
    const J = K.bonesT; if (J.lThigh && J.lShin && J.rThigh && J.rShin) Object.assign(K.len, { lTh: bp(J.lThigh).distanceTo(bp(J.lShin)), lSh: bp(J.lShin).distanceTo(bp(J.lFoot)), rTh: bp(J.rThigh).distanceTo(bp(J.rShin)), rSh: bp(J.rShin).distanceTo(bp(J.rFoot)) });
    return K;
  }
  /**
   * Steady a fidgety clip: turn the whole figure by one fixed angle so its hips face front on average (planted feet stay
   * planted), and let the torso keep only `keep` of its swing around that, by a counter-turn of the lowest spine bone.
   */
  function steady(key, name, keep, fps = 30) {
    const K = kinds[key], clip = K.clips[name], r = K.scene, b = K.bonesT, spine = r.getObjectByName('Spine');
    if (!clip || !spine) return;
    const rest = saveRest(r), mixer = new T.AnimationMixer(r), act = mixer.clipAction(clip); act.play();
    const n = Math.max(2, Math.round(clip.duration * fps) + 1), times = [], yaw = [], hq = [], hp = [], sp = [];
    const f = new T.Vector3(), q = new T.Quaternion();
    for (let i = 0; i < n; i++) {
      const t = Math.min(clip.duration, i / fps); times.push(t); mixer.setTime(t); r.updateMatrixWorld(true);
      b.hips.getWorldQuaternion(q); f.set(0, 0, 1).applyQuaternion(q); yaw.push(Math.atan2(f.x, f.z));
      hq.push(b.hips.quaternion.clone()); hp.push(b.hips.position.clone());
      sp.push([spine.parent.getWorldQuaternion(new T.Quaternion()), spine.getWorldQuaternion(new T.Quaternion())]);
    }
    act.stop(); mixer.uncacheRoot(r); putRest(rest); r.updateMatrixWorld(true);
    const mean = Math.atan2(yaw.reduce((a, y) => a + Math.sin(y), 0), yaw.reduce((a, y) => a + Math.cos(y), 0));
    const up = new T.Vector3(0, 1, 0), Pa = b.hips.parent.getWorldQuaternion(new T.Quaternion());
    const fix = Pa.clone().invert().multiply(new T.Quaternion().setFromAxisAngle(up, -mean)).multiply(Pa); // in the hips' parent frame
    const H = [], P = [], S = [];
    for (let i = 0; i < n; i++) {
      const h = fix.clone().multiply(hq[i]), p = hp[i].clone().applyQuaternion(fix);
      let d = yaw[i] - mean; d = Math.atan2(Math.sin(d), Math.cos(d));
      const l = sp[i][0].clone().invert().multiply(new T.Quaternion().setFromAxisAngle(up, -(1 - keep) * d)).multiply(sp[i][1]);
      H.push(h.x, h.y, h.z, h.w); P.push(p.x, p.y, p.z); S.push(l.x, l.y, l.z, l.w);
    }
    clip.tracks = clip.tracks.filter(t => !['Hips.quaternion', 'Hips.position', 'Spine.quaternion'].includes(t.name));
    clip.tracks.push(new T.QuaternionKeyframeTrack('Hips.quaternion', times, H), new T.VectorKeyframeTrack('Hips.position', times, P),
      new T.QuaternionKeyframeTrack('Spine.quaternion', times, S));
    K.steadied = { name, meanDeg: Math.round(mean * 57.3), keep };
  }
  /**
   * After every figure is in: steady the idles that came with a figure (opts.idleKeep: how much torso swing stays),
   * bake the clips each figure lacks from one that has them, and measure walking and running speeds.
   */
  function finish(opts = {}) {
    const keys = Object.keys(kinds);
    if (opts.idleKeep != null) for (const k of keys) if (kinds[k].clips.idle) steady(k, 'idle', opts.idleKeep);
    for (const name of ['idle', 'walk', 'run']) {
      const from = keys.find(k => kinds[k].clips[name]); if (!from) continue;
      for (const k of keys) if (!kinds[k].clips[name]) kinds[k].clips[name] = retarget(kinds[from].clips[name], from, k);
    }
    for (const k of keys) for (const n of ['walk', 'run']) if (kinds[k].clips[n]) kinds[k].nat[n] = natSpeed(kinds[k], kinds[k].clips[n]);
  }
  function has(key) { return !!kinds[key]; }
  function info() { const o = {}; for (const [k, K] of Object.entries(kinds)) o[k] = { clips: Object.keys(K.clips), nat: K.nat, scale: +K.scale.toFixed(3), steadied: K.steadied }; return o; }

  /** A figure in the world: root (a Group to place and turn), the skinned model, its mixer and its clip actions. */
  function make(key, phase = 0) {
    const K = kinds[key]; if (!K) return null;
    const model = cloneSkinned(K.scene);
    model.scale.setScalar(K.scale); model.position.y = K.lift;
    model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material) o.material.side = T.FrontSide; } });
    const root = new T.Group(); root.add(model);
    const mixer = new T.AnimationMixer(model), acts = {};
    for (const [n, c] of Object.entries(K.clips)) { const a = mixer.clipAction(c); a.play(); a.setEffectiveWeight(n === 'idle' ? 1 : 0); acts[n] = a; }
    if (acts.idle) acts.idle.time = phase * K.clips.idle.duration;
    return { key, K, root, model, mixer, acts, b: bones(model), w: { idle: 1, walk: 0, run: 0 }, state: 'idle', speed: 0 };
  }
  /** Choose the clip by ground speed (m/s), fading over about a quarter second, with the stride matched to the speed. */
  function move(ch, speed, dt, walkMax) {
    const want = speed < 0.15 ? 'idle' : speed < walkMax && ch.acts.walk ? 'walk' : ch.acts.run ? 'run' : 'walk';
    ch.state = want; ch.speed = speed;
    const k = 1 - Math.exp(-dt * 10);
    for (const n of Object.keys(ch.w)) { if (!ch.acts[n]) continue; ch.w[n] += ((n === want ? 1 : 0) - ch.w[n]) * k; ch.acts[n].setEffectiveWeight(ch.w[n]); }
    for (const n of ['walk', 'run']) if (ch.acts[n] && ch.K.nat[n]) ch.acts[n].timeScale = Math.min(1.8, Math.max(0.5, (speed || ch.K.nat[n]) / ch.K.nat[n]));
  }
  function update(ch, dt) { ch.mixer.update(dt); ch.root.updateWorldMatrix(true, true); }

  /** Turn a bone by world rotation R, keeping its parent. */
  function rotW(b, R) {
    b.parent.getWorldQuaternion(q1); b.getWorldQuaternion(q2);
    b.quaternion.copy(q1.invert().multiply(R).multiply(q2)); b.updateMatrixWorld(true);
  }
  /** Turn a bone by ang about an axis in the figure's own frame (x its left, y up, z its front). */
  function turn(ch, b, ax, ay, az, ang) {
    if (!b || !ang) return;
    ch.model.getWorldQuaternion(q3); v5.set(ax, ay, az).normalize().applyQuaternion(q3);
    rotW(b, qR.setFromAxisAngle(v5, ang));
  }
  /** Point bone a's child at a world point (the shortest turn), by weight w. */
  function aim(a, child, P, w = 1) {
    a.getWorldPosition(v1); child.getWorldPosition(v2);
    v3.subVectors(v2, v1).normalize(); v4.subVectors(P, v1).normalize();
    rotW(a, qR.setFromUnitVectors(v3, v4).slerp(qI.identity(), 1 - w));
  }
  /** Turn the head (and a little of the neck) to look at world point P, by weight w, within what a neck can do. */
  function lookAt(ch, P, w = 1) {
    const b = ch.b; if (!b.head || w <= 0.001) return;
    ch.model.getWorldQuaternion(q3);
    b.head.getWorldPosition(v1); v2.subVectors(P, v1).normalize().applyQuaternion(qI.copy(q3).invert());
    const yaw = Math.max(-1.1, Math.min(1.1, Math.atan2(v2.x, v2.z))), pit = Math.max(-0.45, Math.min(0.35, Math.asin(Math.max(-1, Math.min(1, v2.y)))));
    v2.set(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)).applyQuaternion(q3); // the clamped look, in world
    for (const [bone, part] of [[b.neck, 0.4], [b.head, 1]]) {
      if (!bone) continue;
      b.head.getWorldQuaternion(q1); v3.copy(ch.K.fwd).applyQuaternion(q1).normalize();
      rotW(bone, qR.setFromUnitVectors(v3, v2).slerp(qI.identity(), 1 - w * part));
    }
  }
  /** Two-bone IK: put the hand at world point P, the elbow bending toward pole (a direction in the figure's frame). */
  function reach(ch, side, P, pole, w = 1) {
    const b = ch.b, up = side === 'r' ? b.rArm : b.lArm, lo = side === 'r' ? b.rFore : b.lFore, hand = side === 'r' ? b.rHand : b.lHand;
    if (!up || !lo || !hand || w <= 0.001) return;
    const s = ch.K.scale, a = (side === 'r' ? ch.K.len.rUp : ch.K.len.lUp) * s, c0 = (side === 'r' ? ch.K.len.rLo : ch.K.len.lLo) * s;
    const S = up.getWorldPosition(new T.Vector3()), d = new T.Vector3().subVectors(P, S);
    const dist = Math.min(d.length(), (a + c0) * 0.995), u = d.normalize();
    ch.model.getWorldQuaternion(q3); const pl = new T.Vector3(...pole).applyQuaternion(q3);
    pl.addScaledVector(u, -pl.dot(u)).normalize();
    const cosA = Math.max(-1, Math.min(1, (a * a + dist * dist - c0 * c0) / (2 * a * dist))), sinA = Math.sqrt(1 - cosA * cosA);
    const E = S.clone().addScaledVector(u, a * cosA).addScaledVector(pl, a * sinA), H = S.clone().addScaledVector(u, dist);
    aim(up, lo, E, w); aim(lo, hand, H, w);
  }
  /** Two-bone IK on a leg: the ankle at world point P, the knee toward pole (a direction in the figure's frame). */
  function step(ch, side, P, pole) {
    const b = ch.b, up = side === 'r' ? b.rThigh : b.lThigh, lo = side === 'r' ? b.rShin : b.lShin, foot = side === 'r' ? b.rFoot : b.lFoot; if (!up || !lo || !foot || !ch.K.len.lTh) return;
    const s = ch.K.scale, a = (side === 'r' ? ch.K.len.rTh : ch.K.len.lTh) * s, c0 = (side === 'r' ? ch.K.len.rSh : ch.K.len.lSh) * s, S = up.getWorldPosition(new T.Vector3()), d = new T.Vector3().subVectors(P, S), dist = Math.min(d.length(), (a + c0) * 0.995), u = d.normalize();
    ch.model.getWorldQuaternion(q3); const pl = new T.Vector3(...pole).applyQuaternion(q3); pl.addScaledVector(u, -pl.dot(u)).normalize(); const cosA = Math.max(-1, Math.min(1, (a * a + dist * dist - c0 * c0) / (2 * a * dist))), sinA = Math.sqrt(1 - cosA * cosA);
    aim(up, lo, S.clone().addScaledVector(u, a * cosA).addScaledVector(pl, a * sinA)); aim(lo, foot, S.clone().addScaledVector(u, dist));
    foot.parent.getWorldQuaternion(q1); foot.quaternion.copy(q1.invert().multiply(ch.model.getWorldQuaternion(q2)).multiply(rest(ch.K, foot.name).q)); foot.updateMatrixWorld(true);   // the sole flat on the peg
  }
  /** Where a bone of a figure stands and faces in its rest pose, in the figure's own frame. */
  function rest(K, name) { const R = K.rest || (K.rest = {}); if (!R[name]) { const o = K.scene.getObjectByName(name); K.scene.updateMatrixWorld(true); R[name] = { p: o.getWorldPosition(new T.Vector3()), q: o.getWorldQuaternion(new T.Quaternion()), s: o.getWorldScale(new T.Vector3()).x }; } return R[name]; }
  /** Fixes a thing to a bone: drawn in metres, standing upright and facing front when the figure does, at (x, y, z) m from the bone. */
  function wear(ch, key, obj, x, y, z) {
    const b = ch.b[key]; if (!b) return null; const R = rest(ch.K, b.name), g = new T.Group(), k = ch.K.scale; g.quaternion.copy(R.q).invert(); g.position.set(x, y, z).divideScalar(k * R.s).applyQuaternion(g.quaternion); g.scale.setScalar(1 / (k * R.s)); g.add(obj); b.add(g); return g;
  }
  const qA = new T.Quaternion(), eR = new T.Euler();
  /** Turns a bone to stand as it does in the rest pose, then by R (in the frame q): nothing of the idle clip is left in it. */
  function setRest(ch, b, q, R) { b.parent.getWorldQuaternion(q1); b.quaternion.copy(q1.invert().multiply(q2.copy(q).multiply(R)).multiply(rest(ch.K, b.name).q)); b.updateMatrixWorld(true); }
  /**
   * On a bike: o = { q (the bike's turn), hips (world point), fold (rad the body leans forward), twist (rad the shoulders
   * tip to the left), grips, pegs ([left, right] world points: the wrists and the ankles), look (rad the head turns left),
   * out (-1..1: which knee is let out) }. A rider in full kit: dress(ch) has put gloves and a helmet where the hands and hair were.
   */
  function ride(ch, o) {
    const b = ch.b, f = o.fold, X = (a, l = 0, y = 0) => qA.setFromEuler(eR.set(a, y, -l, 'YXZ')); ch.root.quaternion.copy(o.q); ch.root.updateMatrixWorld(true);
    setRest(ch, b.hips, o.q, X(f * 0.5)); b.hips.getWorldPosition(v1); ch.root.position.add(v2.subVectors(o.hips, v1)); ch.root.updateMatrixWorld(true);
    const tw = o.twist || 0, lk = o.look || 0; setRest(ch, b.chest, o.q, X(f * 0.78, tw * 0.5)); setRest(ch, b.spine, o.q, X(f, tw)); setRest(ch, b.neck, o.q, X(f * 0.6, tw * 0.5, lk * 0.4)); setRest(ch, b.head, o.q, X(f * 0.12, -tw * 0.2, lk));
    if (ch.kit) { b.head.scale.setScalar(ch.kit.head); b.lHand.scale.setScalar(0.02); b.rHand.scale.setScalar(0.02); }
    const k = o.out || 0; step(ch, 'l', o.pegs[0], [0.5 + 0.7 * Math.max(0, k), 0.35, 1]); step(ch, 'r', o.pegs[1], [-0.5 - 0.7 * Math.max(0, -k), 0.35, 1]); reach(ch, 'l', o.grips[0], [1, 0.05, -0.5]); reach(ch, 'r', o.grips[1], [-1, 0.05, -0.5]);
  }
  /** Talking: the hands move with the words, the head nods a little. k fades it in and out; t is a clock in seconds. */
  function talk(ch, t, k = 1) {
    if (k <= 0.001) return;
    const b = ch.b, s1 = Math.sin(t * 2.3), s2 = Math.sin(t * 3.7 + 1.3), s3 = Math.sin(t * 1.6 + 0.4);
    turn(ch, b.chest, 0, 1, 0, 0.05 * s3 * k);
    turn(ch, b.rArm, 1, 0, 0, -(0.32 + 0.14 * s1) * k); turn(ch, b.rArm, 0, 0, 1, (0.12 + 0.06 * s2) * k);
    turn(ch, b.rFore, 1, 0, 0, -(0.75 + 0.3 * s2) * k); turn(ch, b.rHand, 0, 0, 1, 0.25 * s1 * k);
    turn(ch, b.lArm, 1, 0, 0, -(0.12 + 0.1 * s3) * k); turn(ch, b.lFore, 1, 0, 0, -(0.35 + 0.25 * Math.max(0, s1)) * k);
    turn(ch, b.head, 1, 0, 0, 0.06 * Math.max(0, s2) * k);
  }
  /** Waving for help: right hand up over the shoulder, swinging. */
  function wave(ch, t) {
    const b = ch.b; if (!b.rArm) return;
    ch.model.getWorldQuaternion(q3); const S = b.rArm.getWorldPosition(new T.Vector3());
    const P = S.clone().add(new T.Vector3(-0.22 + 0.16 * Math.sin(t * 7), 0.5, 0.12).applyQuaternion(q3));
    reach(ch, 'r', P, [-0.6, -1, -0.3]);
  }
  /** Holding a rod in both hands: right hand at world point R (the reel seat), left at L (the butt). */
  function holdRod(ch, R, L) { reach(ch, 'r', R, [-0.7, -0.6, -0.5]); reach(ch, 'l', L, [0.8, -0.6, -0.3]); }
  /** Head height in world metres (for name tags and the camera). */
  function headY(ch) { return ch.b.head ? ch.b.head.getWorldPosition(v1).y : ch.root.position.y + 1.6; }
  /** Downscale a figure's textures in place (low graphics profiles): every image wider than px. */
  function shrink(key, px) {
    const K = kinds[key]; if (!K) return;
    const seen = new Set();
    K.scene.traverse(o => {
      if (!o.isMesh) return;
      for (const m of [].concat(o.material)) for (const p of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) {
        const tx = m[p]; if (!tx || seen.has(tx) || !tx.image || !(tx.image.width > px)) continue;
        seen.add(tx); const r = px / tx.image.width, c = document.createElement('canvas');
        c.width = px; c.height = Math.round(tx.image.height * r); c.getContext('2d').drawImage(tx.image, 0, 0, c.width, c.height);
        tx.image = c; tx.needsUpdate = true;
      }
    });
  }
  return { add, finish, has, info, make, move, update, lookAt, talk, wave, holdRod, reach, step, wear, ride, rest, turn, headY, shrink, cloneSkinned, retarget };
})();
