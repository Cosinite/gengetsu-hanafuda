// ==========================================================================
// 弦月花札 · Cloudflare Workers + Durable Objects 联机中转（WebSocket + HTTP 兼容）
// 单场对局仅消耗 ~3 次请求（每天免费额度可打 10,000+ 场），延迟 <50ms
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
    this.hostWs = null;
    this.guestSockets = {}; // seatId -> WebSocket
  }

  isExpired() {
    if (!this.room) return true;
    return nowSec() - this.room.updatedAt > 3600;
  }

  safeSend(ws, payload) {
    if (!ws) return;
    try {
      ws.send(JSON.stringify(payload));
    } catch (e) {}
  }

  buildGuestsSummary() {
    const r = this.room;
    const now = nowSec();
    const guests = [];
    for (let sid = 1; sid < r.maxPlayers; sid++) {
      const g = r.guests[sid];
      if (g) {
        const wsOpen = Boolean(this.guestSockets[sid]);
        guests.push({
          seatId: sid,
          name: g.name,
          joined: true,
          online: !g.left && (wsOpen || now - g.lastSeen < 25),
          left: g.left
        });
      } else {
        guests.push({ seatId: sid, name: '', joined: false, online: false, left: false });
      }
    }
    return guests;
  }

  buildRoster() {
    const r = this.room;
    const roster = [{ seatId: 0, name: r.hostName, joined: true }];
    for (let sid = 1; sid < r.maxPlayers; sid++) {
      const g = r.guests[sid];
      const j = Boolean(g && !g.left);
      roster.push({ seatId: sid, name: j ? g.name : '', joined: j });
    }
    return roster;
  }

  pushHostRoster() {
    if (!this.room || !this.hostWs) return;
    this.safeSend(this.hostWs, {
      type: 'host_state',
      mode: this.room.mode,
      maxPlayers: this.room.maxPlayers,
      guests: this.buildGuestsSummary()
    });
  }

  pushGuestState(seatId, includeSnapshot) {
    const r = this.room;
    const ws = this.guestSockets[seatId];
    if (!r || !ws) return;
    const now = nowSec();
    const hostOnline = !r.hostLeft && (Boolean(this.hostWs) || now - r.hostLastSeen < 25);
    this.safeSend(ws, {
      type: 'guest_state',
      mode: r.mode,
      maxPlayers: r.maxPlayers,
      seatId: Number(seatId),
      hostName: r.hostName,
      hostOnline,
      hostLeft: r.hostLeft,
      roster: this.buildRoster(),
      seq: r.snapshotSeq,
      snapshot: includeSnapshot ? (r.snapshots[String(seatId)] || null) : null
    });
  }

  pushAllGuests(includeSnapshot) {
    if (!this.room) return;
    for (const sid of Object.keys(this.guestSockets)) {
      this.pushGuestState(Number(sid), includeSnapshot);
    }
  }

  handleWebSocket(request, url) {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected WebSocket', { status: 426 });
    }
    const r = this.room;
    if (!r) {
      return new Response('Room not found', { status: 404 });
    }

    const role = (url.searchParams.get('role') || '').trim();
    const token = (url.searchParams.get('token') || '').trim();
    let seatId = -1;

    if (role === 'host') {
      if (r.hostToken !== token) return new Response('Unauthorized', { status: 403 });
      seatId = 0;
    } else if (role === 'guest') {
      for (const sid of Object.keys(r.guests)) {
        if (r.guests[sid].token === token) {
          seatId = Number(sid);
          break;
        }
      }
      if (seatId < 1) return new Response('Unauthorized', { status: 403 });
    } else {
      return new Response('Invalid role', { status: 400 });
    }

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    server.accept();

    const now = nowSec();
    r.updatedAt = now;

    if (role === 'host') {
      if (this.hostWs && this.hostWs !== server) {
        try { this.hostWs.close(1000, 'replaced'); } catch (e) {}
      }
      this.hostWs = server;
      r.hostLastSeen = now;
      this.pushHostRoster();
      // Send any actions already queued before WS attached
      if (r.actions.length > 0) {
        this.safeSend(server, {
          type: 'host_actions',
          actions: r.actions.map((a) => ({ id: a.id, seatId: a.seatId, action: a.action }))
        });
      }
      this.pushAllGuests(false);
    } else {
      if (this.guestSockets[seatId] && this.guestSockets[seatId] !== server) {
        try { this.guestSockets[seatId].close(1000, 'replaced'); } catch (e) {}
      }
      this.guestSockets[seatId] = server;
      r.guests[seatId].lastSeen = now;
      this.pushHostRoster();
      this.pushAllGuests(false);
      // Immediately send latest snapshot if game already started
      if (r.snapshotSeq > 0) {
        this.pushGuestState(seatId, true);
      }
    }

    server.addEventListener('message', (evt) => {
      let msg;
      try {
        msg = JSON.parse(typeof evt.data === 'string' ? evt.data : '');
      } catch (e) {
        return;
      }
      if (!msg || !this.room) return;
      const t = nowSec();
      this.room.updatedAt = t;

      if (msg.type === 'ping') {
        if (role === 'host') this.room.hostLastSeen = t;
        else if (this.room.guests[seatId]) this.room.guests[seatId].lastSeen = t;
        this.safeSend(server, { type: 'pong' });
        return;
      }

      if (role === 'host' && msg.type === 'host_sync') {
        this.room.started = msg.started === undefined ? true : Boolean(msg.started);
        this.room.snapshotSeq += 1;
        this.room.snapshots = msg.snapshots || {};
        this.room.hostLastSeen = t;
        this.pushAllGuests(true);
        return;
      }

      if (role === 'guest' && msg.type === 'action') {
        if (!this.room.guests[seatId]) return;
        this.room.guests[seatId].lastSeen = t;
        this.room.actionSeq += 1;
        const item = { id: this.room.actionSeq, seatId, action: msg.action || {} };
        this.room.actions.push(item);
        if (this.room.actions.length > 120) {
          this.room.actions = this.room.actions.slice(this.room.actions.length - 80);
        }
        this.safeSend(this.hostWs, { type: 'host_actions', actions: [item] });
        return;
      }

      if (msg.type === 'leave') {
        if (role === 'host') {
          this.room.hostLeft = true;
          this.pushAllGuests(false);
        } else if (this.room.guests[seatId]) {
          this.room.guests[seatId].left = true;
          this.pushHostRoster();
          this.pushAllGuests(false);
        }
      }
    });

    const onClose = () => {
      if (role === 'host') {
        if (this.hostWs === server) this.hostWs = null;
      } else {
        if (this.guestSockets[seatId] === server) delete this.guestSockets[seatId];
      }
    };
    server.addEventListener('close', onClose);
    server.addEventListener('error', onClose);

    return new Response(null, { status: 101, webSocket: client });
  }

  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (this.isExpired()) {
      this.room = null;
      this.hostWs = null;
      this.guestSockets = {};
    }

    if (path === '/api/room/ws') {
      return this.handleWebSocket(request, url);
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

      this.hostWs = null;
      this.guestSockets = {};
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
        relay: true,
        ws: true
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
        const wsOpen = Boolean(this.guestSockets[sid]);
        if (!ex || ex.left || (!wsOpen && now - ex.lastSeen > 15)) {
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

      this.pushHostRoster();
      this.pushAllGuests(false);

      return jsonResponse({
        ok: true,
        roomId: r.roomId,
        mode: r.mode,
        maxPlayers: r.maxPlayers,
        seatId: chosen,
        guestToken,
        guestName: finalName,
        hostName: r.hostName,
        ws: true
      });
    }

    // HTTP fallback endpoints (kept for legacy clients)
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

      return jsonResponse({
        ok: true,
        mode: r.mode,
        maxPlayers: r.maxPlayers,
        guests: this.buildGuestsSummary(),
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
      const hostOnline = !r.hostLeft && (Boolean(this.hostWs) || now - r.hostLastSeen < 25);
      const snapshot = (r.snapshotSeq > afterSeq) ? (r.snapshots[String(mySeat)] || null) : null;

      return jsonResponse({
        ok: true,
        mode: r.mode,
        maxPlayers: r.maxPlayers,
        seatId: mySeat,
        hostName: r.hostName,
        hostOnline,
        hostLeft: r.hostLeft,
        roster: this.buildRoster(),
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
      this.pushAllGuests(true);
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
      const item = { id: r.actionSeq, seatId: mySeat, action: body.action || {} };
      r.actions.push(item);
      if (r.actions.length > 120) r.actions = r.actions.slice(r.actions.length - 80);
      const now = nowSec();
      r.guests[mySeat].lastSeen = now;
      r.updatedAt = now;
      this.safeSend(this.hostWs, { type: 'host_actions', actions: [item] });
      return jsonResponse({ ok: true, actionId: r.actionSeq });
    }

    if (request.method === 'POST' && path === '/api/room/leave') {
      const body = await request.json().catch(() => ({}));
      const token = String(body.token || '').trim();
      const r = this.room;
      if (r) {
        if (r.hostToken === token) {
          r.hostLeft = true;
          this.pushAllGuests(false);
        } else {
          for (const sid of Object.keys(r.guests)) {
            if (r.guests[sid].token === token) {
              r.guests[sid].left = true;
            }
          }
          this.pushHostRoster();
          this.pushAllGuests(false);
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
        return jsonResponse({ ok: true, relay: true, ws: true });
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
      // Pass WebSocket upgrade requests directly without reconstructing Request body
      if (path === '/api/room/ws') {
        return stub.fetch(request);
      }
      const doReq = new Request(url.toString(), {
        method: request.method,
        headers: request.headers,
        body: clonedBody !== null ? clonedBody : undefined
      });
      return stub.fetch(doReq);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response('Gengetsu Hanafuda Relay OK', { status: 200 });
  }
};
