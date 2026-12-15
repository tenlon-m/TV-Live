/* 最小 CDP WebSocket 客户端：优先用 Node 原生 WebSocket，缺失时走内置实现。
   从 verify-runtime.cjs 抽出，供多个验证脚本复用。仅用 Node 内置模块。 */
const crypto = require('crypto');

class RawWS {
  constructor(url) {
    const u = new URL(url);
    this.host = u.hostname; this.port = u.port || 80; this.path = u.pathname + (u.search || '');
    this.key = crypto.randomBytes(16).toString('base64');
    this.buf = Buffer.alloc(0); this.onmessage = null; this.onopen = null; this.onerror = null;
    this.sock = require('net').connect({ host: this.host, port: this.port }, () => {
      this.sock.write(`GET ${this.path} HTTP/1.1\r\nHost: ${this.host}:${this.port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${this.key}\r\nSec-WebSocket-Version: 13\r\n\r\n`);
    });
    let handshaked = false;
    this.sock.on('data', chunk => {
      if (!handshaked) {
        this.buf = Buffer.concat([this.buf, chunk]);
        const i = this.buf.indexOf('\r\n\r\n');
        if (i < 0) return;
        const head = this.buf.slice(0, i).toString();
        if (!/101/.test(head)) { this.onerror && this.onerror(new Error('handshake fail')); return; }
        this.buf = this.buf.slice(i + 4); handshaked = true;
        this.onopen && this.onopen();
      } else this.buf = Buffer.concat([this.buf, chunk]);
      this._drain();
    });
    this.sock.on('error', e => this.onerror && this.onerror(e));
  }
  _drain() {
    while (true) {
      if (this.buf.length < 2) return;
      const opcode = this.buf[0] & 0x0F;
      const b1 = this.buf[1], len = b1 & 0x7F;
      let off = 2, plen = len;
      if (len === 126) { if (this.buf.length < 4) return; plen = this.buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (this.buf.length < 10) return; plen = Number(this.buf.readBigUInt64BE(2)); off = 10; }
      if (this.buf.length < off + plen) return;
      const payload = this.buf.slice(off, off + plen);
      this.buf = this.buf.slice(off + plen);
      if (opcode === 1 && this.onmessage) this.onmessage({ data: payload.toString('utf8') });
    }
  }
  send(str) {
    const payload = Buffer.from(str, 'utf8');
    const mask = crypto.randomBytes(4);
    let header;
    if (payload.length < 126) header = Buffer.from([0x81, 0x80 | payload.length]);
    else if (payload.length < 65536) { header = Buffer.alloc(4); header[0] = 0x81; header[1] = 0xFE; header.writeUInt16BE(payload.length, 2); }
    else { header = Buffer.alloc(10); header[0] = 0x81; header[1] = 0xFF; header.writeBigUInt64BE(BigInt(payload.length), 2); }
    const masked = Buffer.alloc(payload.length);
    for (let i = 0; i < payload.length; i++) masked[i] = payload[i] ^ mask[i & 3];
    this.sock.write(Buffer.concat([header, mask, masked]));
  }
  close() { try { this.sock.destroy(); } catch (e) { } }
}

function connect(url) {
  return new Promise((res, rej) => {
    const WSC = global.WebSocket || RawWS;
    const ws = new WSC(url);
    const t = setTimeout(() => rej(new Error('ws timeout')), 8000);
    ws.onopen = () => { clearTimeout(t); res(ws); };
    ws.onerror = e => { clearTimeout(t); rej(e); };
  });
}

module.exports = { connect, RawWS };
