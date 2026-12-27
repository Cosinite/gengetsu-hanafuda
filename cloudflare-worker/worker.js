// ==========================================================================
// 弦月花札 · Cloudflare Workers + Durable Objects 联机房间中转服务
// 兼容 Windows EXE / Android APK / 浏览器网页版，免费套餐 SQLite Durable Object
// ==========================================================================

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store'
};

function jsonResponse(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS
    }
  });
}

function nowSec() {
  return Date.now() / 1000;
}

function randomToken() {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function randomRoomCode() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(1000 + (buf[0] % 9000));
}

export class HanafudaRoom {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.room = null;
  }

  isExpired() {
    if (!this.room) return true;
    return nowSec() - this.room.updatedAt > 3600;
  }

  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (this.isExpired()) {
      this.room = null;
    }

    if (request.method === 'POST' && path === '/api/room/create') {
      const body = await request.json().catch(() => ({}));
      if (this.room && !this.room.hostLeft && nowSec() - this.room.hostLastSeen < 45) {
        return jsonResponse({ ok: false, error: 'COLLISION' }, 409);
      }

      let hostName = String(body.hostName || '房主').trim() || '房主';
      if (hostName.length > 16) hostName = hostName.slice(0, 16);
      const rawMode = String(body.mode || 'koikoi');
      const mode = (rawMode === 'hanaawase' || rawMode === 'mushi' || rawMode === 'roppyakken') ? rawMode : 'koikoi';
      const maxPlayers = mode === 'hanaawase' ? 3 : 2;
      const roomId = String(body.roomId || randomRoomCode());
      const hostToken = randomToken();
      const now = nowSec();

      this.room = {
        roomId,
        mode,
        maxPlayers,
        hostToken,
        hostName,
        hostLastSeen: now,
        hostLeft: false,
        started: false,
        guests: {},
        snapshots: {},
        snapshotSeq: 0,
        actions: [],
        actionSeq: 0,
        updatedAt: now
      };

      return jsonResponse({
        ok: true,
        roomId,
        mode,
        maxPlayers,
        hostToken,
        relay: true
      });
    }

    if (request.method === 'POST' && path === '/api/room/join') {
      const body = await request.json().catch(() => ({}));
      const r = this.room;
      if (!r || r.hostLeft) {
        return jsonResponse({ ok: false, error: '找不到该房间，请确认房间号' }, 404);
      }
      if (r.started) {
        return jsonResponse({ ok: false, error: '该房间对局已经开始' }, 409);
      }

      const now = nowSec();
      let chosen = -1;
      for (let sid = 1; sid < r.maxPlayers; sid++) {
        const ex = r.guests[sid];
        if (!ex || ex.left || (now - ex.lastSeen > 15)) {
          chosen = sid;
          break;
        }
      }
      if (chosen < 0) {
        return jsonResponse({ ok: false, error: '该房间已满员' }, 409);
      }

      let gName = String(body.guestName || '').trim();
      if (gName.length > 16) gName = gName.slice(0, 16);
      const defName = r.mode === 'hanaawase' ? (chosen === 1 ? '东家' : '西家') : '客机';
      const finalName = gName || defName;
      const guestToken = randomToken();

      r.guests[chosen] = {
        seatId: chosen,
        token: guestToken,
        name: finalName,
        lastSeen: now,
        left: false
      };
      r.updatedAt = now;

      return jsonResponse({
        ok: true,
        roomId: r.roomId,
        mode: r.mode,
        maxPlayers: r.maxPlayers,
        seatId: chosen,
        guestToken,
        guestName: finalName,
        hostName: r.hostName
      });
    }

    if (request.method === 'GET' && path === '/api/room/host_poll') {
      const token = (url.searchParams.get('token') || '').trim();
      const afterId = parseInt(url.searchParams.get('afterActionId') || '0', 10) || 0;
      const r = this.room;
      if (!r || r.hostToken !== token) {
        return jsonResponse({ ok: false, error: '房间不存在或已关闭' }, 404);
      }

      const now = nowSec();
      r.updatedAt = now;
      r.hostLastSeen = now;
      const newActions = r.actions
        .filter((a) => a.id > afterId)
        .map((a) => ({ id: a.id, seatId: a.seatId, action: a.action }));

      const guests = [];
      for (let sid = 1; sid < r.maxPlayers; sid++) {
        const g = r.guests[sid];
        if (g) {
          guests.push({
            seatId: sid,
            name: g.name,
            joined: true,
            online: (!g.left && now - g.lastSeen < 20),
            left: g.left
          });
        } else {
          guests.push({ seatId: sid, name: '', joined: false, online: false, left: false });
        }
      }

      return jsonResponse({
        ok: true,
        mode: r.mode,
        maxPlayers: r.maxPlayers,
        guests,
        actions: newActions
      });
    }

    if (request.method === 'GET' && path === '/api/room/guest_poll') {
      const token = (url.searchParams.get('token') || '').trim();
      const afterSeq = parseInt(url.searchParams.get('afterSeq') || '0', 10) || 0;
      const r = this.room;
      if (!r) {
        return jsonResponse({ ok: false, error: '房间已关闭' }, 404);
      }

      let mySeat = -1;
      for (const sid of Object.keys(r.guests)) {
        if (r.guests[sid].token === token) {
          mySeat = Number(sid);
          break;
        }
      }
      if (mySeat < 0) {
        return jsonResponse({ ok: false, error: '连接已失效' }, 404);
      }

      const now = nowSec();
      r.updatedAt = now;
      r.guests[mySeat].lastSeen = now;
      const hostOnline = (!r.hostLeft) && (now - r.hostLastSeen < 20);
      const snapshot = (r.snapshotSeq > afterSeq) ? (r.snapshots[String(mySeat)] || null) : null;

      const roster = [{ seatId: 0, name: r.hostName, joined: true }];
      for (let sid = 1; sid < r.maxPlayers; sid++) {
        const g = r.guests[sid];
        const j = Boolean(g && !g.left);
        roster.push({ seatId: sid, name: j ? g.name : '', joined: j });
      }

      return jsonResponse({
        ok: true,
        mode: r.mode,
        maxPlayers: r.maxPlayers,
        seatId: mySeat,
        hostName: r.hostName,
        hostOnline,
        hostLeft: r.hostLeft,
        roster,
        seq: r.snapshotSeq,
        snapshot
      });
    }

    if (request.method === 'POST' && path === '/api/room/host_sync') {
      const body = await request.json().catch(() => ({}));
      const token = String(body.token || '').trim();
      const r = this.room;
      if (!r || r.hostToken !== token) {
        return jsonResponse({ ok: false, error: '房间无效' }, 404);
      }

      r.started = body.started === undefined ? true : Boolean(body.started);
      r.snapshotSeq += 1;
      r.snapshots = body.snapshots || {};
      const now = nowSec();
      r.hostLastSeen = now;
      r.updatedAt = now;
      return jsonResponse({ ok: true, seq: r.snapshotSeq });
    }

    if (request.method === 'POST' && path === '/api/room/action') {
      const body = await request.json().catch(() => ({}));
      const token = String(body.token || '').trim();
      const r = this.room;
      if (!r) {
        return jsonResponse({ ok: false, error: '房间不存在' }, 404);
      }

      let mySeat = -1;
      for (const sid of Object.keys(r.guests)) {
        if (r.guests[sid].token === token) {
          mySeat = Number(sid);
          break;
        }
      }
      if (mySeat < 0) {
        return jsonResponse({ ok: false, error: '连接已失效' }, 404);
      }

      r.actionSeq += 1;
      r.actions.push({ id: r.actionSeq, seatId: mySeat, action: body.action || {} });
      if (r.actions.length > 120) r.actions = r.actions.slice(r.actions.length - 80);
      const now = nowSec();
      r.guests[mySeat].lastSeen = now;
      r.updatedAt = now;
      return jsonResponse({ ok: true, actionId: r.actionSeq });
    }

    if (request.method === 'POST' && path === '/api/room/leave') {
      const body = await request.json().catch(() => ({}));
      const token = String(body.token || '').trim();
      const r = this.room;
      if (r) {
        if (r.hostToken === token) {
          r.hostLeft = true;
        } else {
          for (const sid of Object.keys(r.guests)) {
            if (r.guests[sid].token === token) {
              r.guests[sid].left = true;
            }
          }
        }
        r.updatedAt = nowSec();
      }
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ ok: false, error: 'Unknown API endpoint' }, 404);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path.startsWith('/api/')) {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: CORS_HEADERS });
      }
      if (path === '/api/ping') {
        return jsonResponse({ ok: true, relay: true });
      }

      if (request.method === 'POST' && path === '/api/room/create') {
        const body = await request.json().catch(() => ({}));
        for (let attempt = 0; attempt < 8; attempt++) {
          const code = randomRoomCode();
          const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
          const res = await stub.fetch('https://room.internal/api/room/create', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...body, roomId: code })
          });
          if (res.status !== 409) return res;
        }
        return jsonResponse({ ok: false, error: '房间号繁忙，请重试' }, 503);
      }

      // Route all other /api/room/* calls to the room's Durable Object
      let roomId = (url.searchParams.get('room') || '').trim();
      let clonedBody = null;
      if (!roomId && request.method === 'POST') {
        clonedBody = await request.text();
        try {
          const parsed = JSON.parse(clonedBody || '{}');
          roomId = String(parsed.roomId || '').trim();
        } catch (e) {}
      }

      if (!roomId) {
        return jsonResponse({ ok: false, error: '缺少房间号' }, 400);
      }

      const stub = env.ROOMS.get(env.ROOMS.idFromName(roomId));
      const doReq = new Request(url.toString(), {
        method: request.method,
        headers: request.headers,
        body: clonedBody !== null ? clonedBody : undefined
      });
      return stub.fetch(doReq);
    }

    // Serve static web game assets from ./www
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response('Gengetsu Hanafuda Relay OK', { status: 200 });
  }
};
