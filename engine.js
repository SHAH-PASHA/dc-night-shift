/* DC Night Shift — game engine.
 * You normally don't need to touch this file to add a level: see levels.js and CONTRIBUTING.md.
 */
(() => {
'use strict';

/* ====== EDIT THESE ====== */
const AUTHOR = 'Shah Pasha Quadri';
const GITHUB_URL = ''; // e.g. 'https://github.com/your-username/dc-night-shift'
/* ======================== */

const LEVELS = (window.DCNS_LEVELS || []).filter(Boolean);
const TIERS = {
  easy: { name: 'EASY', cls: 't-easy', label: 'Easy · Trainee' },
  intermediate: { name: 'INTERMEDIATE', cls: 't-intermediate', label: 'Intermediate · Engineer' },
  advanced: { name: 'ADVANCED', cls: 't-advanced', label: 'Advanced · Senior' }
};
const TIER_NUM = { easy: 1, intermediate: 2, advanced: 3 };
const HOME = '/home/tech', USER = 'tech';
const K = 1024, M = K * K, G = M * K;
const MAXL = 400;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad2 = n => String(n).padStart(2, '0');
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};

/* ================= filesystem primitives ================= */
const P = p => p === '~' ? HOME : (p.startsWith('~/') ? HOME + p.slice(1) : p);
const D = (children = {}, o = {}) => ({ type: 'dir', children, perm: o.perm || 'drwxr-xr-x', owner: o.owner || 'root', group: o.group, mtime: o.mtime || 'Dec 11 09:40', ctx: o.ctx });
const F = (content = '', o = {}) => ({ type: 'file', content, size: o.size != null ? o.size : content.length, perm: o.perm || '-rw-r--r--', owner: o.owner || 'root', group: o.group, mtime: o.mtime || 'Dec 14 01:05', run: o.run, ftype: o.ftype, ctx: o.ctx });
const grp = n => n.group || n.owner;
function put(root, path, node) {
  const parts = path.split('/').filter(Boolean); let n = root, cur = '';
  for (let i = 0; i < parts.length - 1; i++) {
    cur += '/' + parts[i];
    if (!n.children[parts[i]] || n.children[parts[i]].type !== 'dir') n.children[parts[i]] = D({}, { owner: cur.startsWith(HOME) ? USER : 'root' });
    n = n.children[parts[i]];
  }
  n.children[parts[parts.length - 1]] = node; return node;
}
const clone = o => JSON.parse(JSON.stringify(o, (k, v) => typeof v === 'function' ? undefined : v));
function normAbs(p) { const out = []; for (const x of p.split('/')) { if (!x || x === '.') continue; if (x === '..') out.pop(); else out.push(x); } return '/' + out.join('/'); }
function split(abs) { const i = abs.lastIndexOf('/'); return [abs.slice(0, i) || '/', abs.slice(i + 1)]; }
const ownerOK = (n) => n.owner === USER;
function can(n, bit, sudo) {
  if (sudo || n.type === 'link') return true;
  const off = { r: 0, w: 1, x: 2 }[bit];
  if (n.owner === USER) return n.perm[1 + off] !== '-';
  if (grp(n) === 'wheel' || grp(n) === USER) return n.perm[4 + off] !== '-';
  return n.perm[7 + off] !== '-';
}

/* ================= game state ================= */
let S = null;          // current level state
let LI = 0;            // current level index
let cmdHist = [], histPos = 0, awaitNext = false;
const freshProgress = () => ({ cur: LEVELS[0] && LEVELS[0].id, done: [], hints: 0, cmds: 0, start: null, finished: null });
let progress = Object.assign(freshProgress(), store.get('dcns-v2', {}));
const save = () => store.set('dcns-v2', progress);
const LV = () => LEVELS[LI];
const isDone = L => progress.done.includes(L.id);
const tierStart = i => i === 0 || LEVELS[i].tier !== LEVELS[i - 1].tier;
const unlocked = i => i === 0 || tierStart(i) || isDone(LEVELS[i - 1]) || isDone(LEVELS[i]);

function norm(p) { if (p == null || p === '') return S.cwd; p = P(p); return normAbs(p.startsWith('/') ? p : S.cwd + '/' + p); }
function resolve(abs, follow = true, sudo = true, depth = 0) {
  const parts = abs.split('/').filter(Boolean); let n = S.fs, cur = '';
  for (let i = 0; i < parts.length; i++) {
    if (n.type !== 'dir') return { n: null };
    if (!can(n, 'x', sudo)) return { n: null, denied: true };
    const c = n.children[parts[i]]; if (!c) return { n: null };
    const last = i === parts.length - 1;
    if (c.type === 'link' && (follow || !last)) {
      if (depth > 10) return { n: null };
      const t = c.target.startsWith('/') ? c.target : (cur || '') + '/' + c.target;
      const rest = parts.slice(i + 1).join('/');
      return resolve(normAbs(t + (rest ? '/' + rest : '')), follow, sudo, depth + 1);
    }
    n = c; cur += '/' + parts[i];
  }
  return { n, path: cur || '/' };
}
const getNode = abs => resolve(abs, true, true).n;
const lookup = (abs, sudo) => resolve(abs, true, sudo);
function lstat(abs) { if (abs === '/') return S.fs; const [par, nm] = split(abs); const pn = getNode(par); return pn && pn.type === 'dir' ? (pn.children[nm] || null) : null; }
function size(n) { if (!n) return 0; if (n.type === 'file') return n.size; if (n.type === 'link') return 0; let s = 4096; for (const k in n.children) s += size(n.children[k]); return s; }
function humanDu(b) { const u = ['K', 'M', 'G', 'T']; let v = b / K, i = 0; while (v >= 1024 && i < 3) { v /= 1024; i++; } if (v < 9.95) return (Math.ceil(v * 10) / 10).toFixed(1) + u[i]; return Math.ceil(v) + u[i]; }
const lsSize = b => b < K ? String(b) : humanDu(b);
const isBinary = n => n.type === 'file' && n.content === '' && n.size > 0;
const byName = (a, b) => a.replace(/^\./, '').localeCompare(b.replace(/^\./, ''), 'en', { sensitivity: 'base' });
const pname = p => p.name || p.cmd.split(' ')[0].split('/').pop();
function globRe(p) { return new RegExp('^' + p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$'); }
function mountedExtra() { return S.mounts.filter(m => m.mnt !== '/' && m.mnt !== '/boot'); }
function rootUsed() { let used = S.disk.base + size(S.fs); for (const m of mountedExtra()) used -= size(getNode(m.mnt)); return used; }
const diskPct = () => Math.min(100, Math.ceil(rootUsed() / S.disk.size * 100));
function shiftClock() {
  const el = progress.start ? Math.floor((Date.now() - progress.start) / 1000) : 0;
  const t = 3 * 3600 + Math.min(el, 3 * 3600 + 59 * 60);
  return { h: Math.floor(t / 3600), m: Math.floor(t / 60) % 60, s: t % 60 };
}
const clockStr = () => { const c = shiftClock(); return `${pad2(c.h)}:${pad2(c.m)}:${pad2(c.s)}`; };
const nowM = () => 'Dec 14 ' + clockStr().slice(0, 5);
function defaultCtx(abs) {
  if (/^\/(var\/www|usr\/share\/nginx)/.test(abs)) return 'httpd_sys_content_t';
  if (abs.startsWith('/home')) return 'user_home_t';
  if (abs.startsWith('/etc')) return 'etc_t';
  if (abs.startsWith('/var/log')) return 'var_log_t';
  return 'default_t';
}
const ctxOf = (abs, n) => n.ctx || defaultCtx(abs);

function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
function genLog(host, count, startSec, specials, seed) {
  const r = rng(seed || (7 + count)); let t = startSec || 0; const out = [];
  const pick = a => a[Math.floor(r() * a.length)];
  const pid = () => Math.floor(r() * 30000 + 2000);
  const T = [
    () => `systemd[1]: Started Session ${Math.floor(r() * 900 + 100)} of User ${pick(['tech', 'root', 'monitor'])}.`,
    () => `systemd-logind[902]: New session ${Math.floor(r() * 900 + 100)} of user monitor.`,
    () => `CROND[${pid()}]: (root) CMD (/usr/lib64/sa/sa1 1 1)`,
    () => `chronyd[812]: Selected source 10.20.0.${Math.floor(r() * 4 + 1)} (ntp.dc1.local)`,
    () => `kernel: ens1f0: NIC Link is Up 25 Gbps, rx_errors=0 tx_errors=0`,
    () => `sshd[${pid()}]: Accepted publickey for monitor from 10.20.9.${Math.floor(r() * 200 + 10)} port ${Math.floor(r() * 20000 + 40000)} ssh2`,
    () => `ipmievd[1123]: Sensor 'Inlet Temp' reading ${Math.floor(r() * 4 + 21)} C (ok)`,
    () => `ipmievd[1123]: Sensor 'PSU1 Status' presence detected (ok)`,
    () => `node_exporter[1201]: level=info msg="scrape ok" duration_seconds=0.0${Math.floor(r() * 90 + 10)}`,
    () => `smartd[1150]: Device: /dev/sda [SAT], SMART Usage Attribute: 194 Temperature_Celsius changed from ${Math.floor(r() * 3 + 30)} to ${Math.floor(r() * 3 + 30)}`,
    () => `kernel: EDAC MC0: 0 CE memory read error on CPU_SrcID#0 (errors=0)`,
    () => `NetworkManager[1010]: <info> device (ens1f1): carrier: link connected`
  ];
  for (let i = 0; i < count; i++) {
    t += Math.floor(r() * 3) + 1;
    const ts = `Dec 14 ${pad2(Math.floor(t / 3600) % 24)}:${pad2(Math.floor(t / 60) % 60)}:${pad2(t % 60)} ${host} `;
    const sp = specials && specials[i];
    out.push(ts + (sp != null ? (typeof sp === 'function' ? sp(r) : sp) : pick(T)()));
  }
  return out.join('\n') + '\n';
}

/* ================= default world ================= */
function hostFor(L, i) { return L.host || `dc1-srv${String(i + 1).padStart(2, '0')}`; }
function ipFor(L, i) { return L.ip || `10.20.${TIER_NUM[L.tier] || 1}.${10 + i}`; }
const DEFAULT_NGINX_CONF = `user nginx;
worker_processes auto;
error_log /var/log/nginx/error.log;

events {
    worker_connections 1024;
}

http {
    include /etc/nginx/mime.types;
    server {
        listen 80;
        server_name _;
        root /usr/share/nginx/html;
        index index.html;
    }
}
`;
function freshState(L, i) {
  const host = hostFor(L, i), ip = ipFor(L, i);
  const net3 = ip.split('.').slice(0, 3).join('.');
  const fs = D({}, { perm: 'dr-xr-xr-x' });
  ['/bin', '/boot', '/opt', '/usr/bin', '/usr/sbin', '/srv', '/mnt', '/data', '/backup', '/proc'].forEach(p => put(fs, p, D()));
  put(fs, '/tmp', D({}, { perm: 'drwxrwxrwt' }));
  put(fs, '/root', D({}, { perm: 'dr-xr-x---' }));
  put(fs, '/root/.bash_history', F('reboot\n'));
  put(fs, '/etc/hostname', F(host + '\n'));
  put(fs, '/etc/os-release', F('NAME="Red Hat Enterprise Linux"\nVERSION="9.4 (Plow)"\nID="rhel"\nPRETTY_NAME="Red Hat Enterprise Linux 9.4 (Plow)"\n'));
  put(fs, '/etc/redhat-release', F('Red Hat Enterprise Linux release 9.4 (Plow)\n'));
  put(fs, '/etc/motd', F('Authorized personnel only. All activity is logged.\n'));
  put(fs, '/etc/hosts', F(`127.0.0.1   localhost localhost.localdomain\n::1         localhost localhost.localdomain\n${ip}  ${host}.dc1.local ${host}\n${net3}.1  gw-${net3.split('.').pop()}\n`));
  put(fs, '/etc/resolv.conf', F('search dc1.local\nnameserver 10.20.0.2\n'));
  put(fs, '/etc/passwd', F(`root:x:0:0:root:/root:/bin/bash
bin:x:1:1:bin:/bin:/sbin/nologin
daemon:x:2:2:daemon:/sbin:/sbin/nologin
nobody:x:65534:65534:Kernel Overflow User:/:/sbin/nologin
sshd:x:74:74:Privilege-separated SSH:/usr/share/empty.sshd:/sbin/nologin
chrony:x:992:987:chrony system user:/var/lib/chrony:/sbin/nologin
nginx:x:991:991:Nginx web server:/var/lib/nginx:/sbin/nologin
tech:x:1001:1001:Night Shift Tech:/home/tech:/bin/bash
`));
  put(fs, '/etc/group', F(`root:x:0:
wheel:x:10:tech
nobody:x:65534:
nginx:x:991:
tech:x:1001:
`));
  put(fs, '/etc/fstab', F(`# /etc/fstab
UUID=5c1f0e2a-8d3b-4b1e-9f0a-1d2b3c4d5e6f /      xfs  defaults 0 0
UUID=7a8b9c0d-1e2f-4a3b-8c9d-0e1f2a3b4c5d /boot  xfs  defaults 0 0
`));
  put(fs, '/etc/crontab', F('SHELL=/bin/bash\nPATH=/sbin:/bin:/usr/sbin:/usr/bin\nMAILTO=root\n'));
  put(fs, '/etc/ssh/sshd_config', F('# sshd_config\nPort 22\nPermitRootLogin no\nPasswordAuthentication no\nPubkeyAuthentication yes\nX11Forwarding no\n'));
  put(fs, '/etc/nginx/nginx.conf', F(DEFAULT_NGINX_CONF));
  put(fs, '/etc/nginx/mime.types', F('types {\n    text/html html;\n}\n'));
  put(fs, '/usr/share/nginx/html/index.html', F('<h1>DC1 Status: ALL SYSTEMS OPERATIONAL</h1>\n'));
  put(fs, HOME, D({}, { owner: USER, perm: 'drwx------' }));
  put(fs, HOME + '/.bashrc', F('# ~/.bashrc\nalias ll="ls -l"\n', { owner: USER }));
  put(fs, HOME + '/.ssh', D({}, { owner: USER, perm: 'drwx------' }));
  put(fs, '/var/log', D());
  put(fs, '/var/log/messages', F(genLog(host, 40, 7200)));
  put(fs, '/var/log/secure', F(`Dec 14 02:58:11 ${host} sshd[4410]: Accepted publickey for tech from 10.20.9.40 port 51122 ssh2\n`, { perm: '-rw-------' }));
  put(fs, '/var/log/cron', F(`Dec 14 02:00:01 ${host} CROND[1801]: (root) CMD (/usr/lib64/sa/sa1 1 1)\n`, { perm: '-rw-------' }));
  put(fs, '/var/tmp', D({}, { perm: 'drwxrwxrwt' }));
  put(fs, '/var/lib', D());
  put(fs, '/var/www/html', D());
  return {
    host, ip, gw: net3 + '.1', fs, cwd: HOME, prevCwd: HOME,
    procs: [
      { pid: 1, user: 'root', cpu: 0.0, mem: 0.1, cmd: '/usr/lib/systemd/systemd --switched-root --system', name: 'systemd' },
      { pid: 812, user: 'chrony', cpu: 0.0, mem: 0.0, cmd: '/usr/sbin/chronyd -F 2', name: 'chronyd' },
      { pid: 1043, user: 'root', cpu: 0.0, mem: 0.1, cmd: 'sshd: /usr/sbin/sshd -D', name: 'sshd' },
      { pid: 1123, user: 'root', cpu: 0.1, mem: 0.2, cmd: '/usr/sbin/ipmievd' },
      { pid: 1201, user: 'nobody', cpu: 0.2, mem: 0.3, cmd: '/usr/bin/node_exporter', name: 'node_exporter' },
      { pid: 1290, user: 'root', cpu: 0.0, mem: 0.0, cmd: '/usr/sbin/crond -n', name: 'crond' },
      { pid: 1330, user: 'root', cpu: 0.0, mem: 0.2, cmd: '/usr/bin/python3 -s /usr/sbin/firewalld --nofork', name: 'firewalld' },
      { pid: 4410, user: 'root', cpu: 0.0, mem: 0.0, cmd: 'sshd: tech [priv]', name: 'sshd' },
      { pid: 5120, user: USER, cpu: 0.0, mem: 0.0, cmd: '-bash', name: 'bash' }
    ],
    services: {
      sshd: { active: true, enabled: true, desc: 'OpenSSH server daemon', pid: 1043 },
      crond: { active: true, enabled: true, desc: 'Command Scheduler', pid: 1290 },
      chronyd: { active: true, enabled: true, desc: 'NTP client/server', pid: 812 },
      firewalld: { active: true, enabled: true, desc: 'firewalld - dynamic firewall daemon', pid: 1330 },
      node_exporter: { active: true, enabled: true, desc: 'Prometheus node exporter', pid: 1201 }
    },
    journal: {},
    cron: { tech: [], root: [] },
    listen: [{ proto: 'tcp', addr: '0.0.0.0', port: 22, pid: 1043 }, { proto: 'tcp', addr: '0.0.0.0', port: 9100, pid: 1201 }, { proto: 'udp', addr: '127.0.0.1', port: 323, pid: 812 }],
    openFiles: [],
    net: {
      links: {
        lo: { up: true, carrier: true, ip: '127.0.0.1/8', mac: '00:00:00:00:00:00', mtu: 65536 },
        ens1f0: { up: true, carrier: true, ip: ip + '/24', mac: `3c:ec:ef:1a:44:${pad2(i % 100)}`, speed: 25000, mtu: 9000, crc: 0 },
        ens1f1: { up: true, carrier: true, ip: null, mac: `3c:ec:ef:1a:45:${pad2(i % 100)}`, speed: 25000, mtu: 9000, crc: 0 }
      },
      routes: [{ dst: 'default', via: net3 + '.1', dev: 'ens1f0' }, { dst: net3 + '.0/24', dev: 'ens1f0', src: ip }]
    },
    fw: { runtime: ['cockpit', 'dhcpv6-client', 'ssh'], perm: ['cockpit', 'dhcpv6-client', 'ssh'], ports: [] },
    selinux: 'Enforcing',
    mounts: [{ dev: '/dev/sda2', mnt: '/', fstype: 'xfs' }, { dev: '/dev/sda1', mnt: '/boot', fstype: 'xfs', size: 1014 * M, used: 312 * M }],
    disks: [{ name: 'sda', size: '50G', model: 'SAMSUNG MZ7L3480', parts: [{ name: 'sda1', size: '1G' }, { name: 'sda2', size: '49G' }] }],
    devfs: {}, hidden: {},
    disk: { size: 50 * G, base: Math.round(2.6 * G) },
    ipmi: {
      sel: [
        '   1 | 11/03/2026 | 01:02:11 | Event Logging Disabled #0x72 | Log area reset/cleared | Asserted',
        '   2 | 12/01/2026 | 10:14:52 | System Boot Initiated #0xa3 | Initiated by power up | Asserted'
      ],
      sensors: [['Inlet Temp', '23.000', 'degrees C', 'ok'], ['Exhaust Temp', '36.000', 'degrees C', 'ok'], ['CPU1 Temp', '48.000', 'degrees C', 'ok'], ['FAN1', '5160.000', 'RPM', 'ok'], ['FAN2', '5160.000', 'RPM', 'ok'], ['PS1 Status', '0x1', 'discrete', '0x0100'], ['PS2 Status', '0x1', 'discrete', '0x0100']],
      fru: { 'Product Manufacturer': 'Dell Inc.', 'Product Name': 'PowerEdge R760', 'Product Serial': '8XK2Q14' }
    },
    dmi: { 'system-manufacturer': 'Dell Inc.', 'system-product-name': 'PowerEdge R760', 'system-serial-number': '8XK2Q14', 'bios-version': '2.1.5', 'baseboard-serial-number': 'CNFCP0042L0019' },
    dimms: [['A1', '32 GB'], ['A2', '32 GB'], ['B1', '32 GB'], ['B2', '32 GB']],
    smart: { '/dev/sda': { model: 'SAMSUNG MZ7L3480HCHQ', serial: 'S6KKNA0W411287', health: 'PASSED', realloc: 0, hours: 9876, pending: 0 } },
    md: null,
    time: { tz: 'Etc/GMT-3' },
    dmesg: ['[    0.000000] Linux version 5.14.0-427.13.1.el9_4.x86_64 (mockbuild@x86-64-01.build.eng.rdu2.redhat.com)', '[    0.000000] Command line: BOOT_IMAGE=(hd0,gpt2)/vmlinuz-5.14.0-427.13.1.el9_4.x86_64 root=/dev/sda2 ro', '[    1.204331] ixgbe 0000:3b:00.0 ens1f0: NIC Link is Up 25 Gbps', '[    2.118765] XFS (sda2): Mounting V5 Filesystem', '[    2.402219] XFS (sda2): Ending clean mount'],
    last: [`tech     pts/0        10.20.9.40       Mon Dec 14 02:58   still logged in`, `monitor  pts/1        10.20.9.12       Sun Dec 13 22:10 - 22:12  (00:02)`, `reboot   system boot  5.14.0-427.13.1. Tue Nov  3 01:02   still running`],
    uptimeDays: 41,
    passwords: {},
    flags: {},
    killOnly: null, killMsg: '',
    protect: {},
    rewarded: false, codeTip: false, hintIdx: 0, sudoUsed: false
  };
}

/* ================= level API (the "g" object passed to levels) ================= */
const g = {
  K, M, G, HOME, USER,
  get s() { return S; },
  get host() { return S.host; },
  get ip() { return S.ip; },
  file(path, content = '', o = {}) {
    if (typeof content === 'object' && content !== null) { o = content; content = o.content || ''; }
    path = P(path);
    if (!o.owner && path.startsWith(HOME)) o = Object.assign({}, o, { owner: USER });
    return put(S.fs, path, F(content, o));
  },
  dir(path, o = {}) {
    path = P(path); const ex = getNode(path);
    if (ex && ex.type === 'dir') { Object.assign(ex, o); return ex; }
    if (!o.owner && path.startsWith(HOME)) o = Object.assign({}, o, { owner: USER });
    return put(S.fs, path, D({}, o));
  },
  link(path, target, o = {}) { return put(S.fs, P(path), { type: 'link', target, owner: o.owner || 'root', perm: 'lrwxrwxrwx', mtime: o.mtime || 'Dec 14 01:05' }); },
  get(path) { return getNode(P(path)); },
  lget(path) { return lstat(P(path)); },
  exists(path) { return !!getNode(P(path)); },
  read(path) { const n = getNode(P(path)); return n && n.type === 'file' ? n.content : null; },
  rm(path) { const [par, nm] = split(P(path)); const pn = getNode(par); if (pn) delete pn.children[nm]; },
  proc(p) { S.procs.push(p); return p; },
  hasProc(pid) { return S.procs.some(p => p.pid === pid); },
  service(name, o) {
    if (o) S.services[name] = Object.assign({ active: false, enabled: true, desc: name, pid: 6000 + Object.keys(S.services).length * 7, ports: [] }, o);
    return S.services[name];
  },
  journal(name, lines) { S.journal[name] = (S.journal[name] || []).concat(lines); },
  cron(user, lines) { S.cron[user] = lines.slice(); },
  listen(port, pid, proto = 'tcp', addr = '0.0.0.0') { S.listen.push({ proto, addr, port, pid }); },
  open(path, pid) { S.openFiles.push({ path: P(path), pid }); },
  genLog, diskPct,
  start(name) { return startService(name); },
  resolveHost(h) { return resolveHost(h); },
  hasGroupMember(group, user) { const l = (g.read('/etc/group') || '').split('\n').find(x => x.startsWith(group + ':')); return !!l && l.split(':')[3].split(',').includes(user); },
  userExists(user) { return (g.read('/etc/passwd') || '').split('\n').some(x => x.startsWith(user + ':')); },
  hostsHas(name) { return (g.read('/etc/hosts') || '').split('\n').some(l => !l.trim().startsWith('#') && l.split(/\s+/).slice(1).includes(name)); },
  print(t, cls) { printLine(t, cls || 'tip'); }
};

/* ================= parsing ================= */
function tokenize(str) {
  const toks = []; let cur = '', q = null, quoted = false, has = false;
  const flush = () => { if (has) toks.push({ v: cur, q: quoted }); cur = ''; quoted = false; has = false; };
  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    if (q) { if (c === q) q = null; else cur += c; continue; }
    if (c === '"' || c === "'") { q = c; quoted = true; has = true; continue; }
    if (c === ' ' || c === '\t') { flush(); continue; }
    if (c === '>' || c === '<') {
      let op = c;
      if (c === '>' && !quoted && (cur === '2' || cur === '1')) { op = cur + '>'; cur = ''; has = false; } else flush();
      if (c === '>' && str[i + 1] === '>') { op += '>'; i++; }
      if (str[i + 1] === '&' && /\d/.test(str[i + 2] || '')) { op += '&' + str[i + 2]; i += 2; }
      toks.push({ v: op, q: false, op: true }); continue;
    }
    cur += c; has = true;
  }
  flush(); return toks;
}
function scanSplit(str, onSep) {
  const segs = []; let cur = '', q = null;
  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    if (q) { if (c === q) q = null; cur += c; continue; }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    const s = onSep(str, i);
    if (s) { segs.push({ s: cur, op: s.op }); cur = ''; i += s.len - 1; continue; }
    cur += c;
  }
  segs.push({ s: cur, op: null }); return segs;
}
const splitChain = s => scanSplit(s, (t, i) => t[i] === ';' ? { op: ';', len: 1 } : (t[i] === '&' && t[i + 1] === '&') ? { op: '&&', len: 2 } : (t[i] === '|' && t[i + 1] === '|') ? { op: '||', len: 2 } : null);
const splitPipes = s => scanSplit(s, (t, i) => (t[i] === '|' && t[i + 1] !== '|' && t[i - 1] !== '|') ? { op: '|', len: 1 } : null).map(x => x.s.trim());
function expandGlob(tok) {
  if (tok.q || !/[*?]/.test(tok.v)) return [tok.v];
  const v = tok.v, i = v.lastIndexOf('/'); const dirPart = i >= 0 ? v.slice(0, i + 1) : ''; const pat = i >= 0 ? v.slice(i + 1) : v;
  if (/[*?]/.test(dirPart)) return [v];
  const d = getNode(norm(dirPart || '.')); if (!d || d.type !== 'dir') return [v];
  const re = globRe(pat);
  const m = Object.keys(d.children).filter(k => re.test(k) && (pat.startsWith('.') || !k.startsWith('.'))).sort();
  return m.length ? m.map(k => dirPart + k) : [v];
}
function parseFlags(args, allowed) {
  const flags = new Set(), rest = []; let bad = null;
  for (const a of args) {
    if (/^-[A-Za-z]+$/.test(a)) { for (const c of a.slice(1)) { if (!allowed.includes(c)) bad = bad || c; flags.add(c); } }
    else rest.push(a);
  }
  return { flags, rest, bad };
}
const aj = a => a.map(x => /[\s|$*;&<>]/.test(x) ? (x.includes("'") ? '"' + x + '"' : "'" + x + "'") : x).join(' ');
const ok = (out, extra = {}) => Object.assign({ out, code: 0 }, extra);
const fail = (err, code = 1, extra = {}) => Object.assign({ err, code }, extra);
const needRoot = (cmd, ex) => fail(`${cmd}: Permission denied`, 1, { tip: `This needs root privileges. Try:  sudo ${ex || cmd}` });
function readText(p, ctx, cmd) {
  const { n, denied } = lookup(norm(p), ctx.sudo);
  if (denied) return { err: `${cmd}: ${p}: Permission denied` };
  if (!n) return { err: `${cmd}: ${p}: No such file or directory` };
  if (n.type === 'dir') return { err: `${cmd}: ${p}: Is a directory` };
  if (!can(n, 'r', ctx.sudo)) return { err: `${cmd}: ${p}: Permission denied`, perm: true };
  if (isBinary(n)) return { text: '', binary: true, n };
  return { text: n.content.replace(/\n$/, ''), n };
}
function inputText(args, ctx, cmd, example) {
  if (args.length) { const r = readText(args[0], ctx, cmd); if (r.err) return r; return r; }
  if (ctx.stdin != null) return { text: ctx.stdin };
  return { err: `${cmd}: give a file name or pipe something in.  Example: ${example}` };
}
function guardPath(abs) {
  for (const k of Object.keys(S.protect)) if (abs === k || abs.startsWith(k.replace(/\/$/, '') + '/')) return S.protect[k];
  return null;
}
function writeFile(abs, text, append, sudo) {
  const g0 = guardPath(abs); if (g0) return { msg: g0 };
  const r = lookup(abs, sudo);
  if (r.denied) return { err: 'Permission denied' };
  if (r.n) {
    if (r.n.type === 'dir') return { err: 'Is a directory' };
    if (!can(r.n, 'w', sudo)) return { err: 'Permission denied' };
    if (append && isBinary(r.n)) { r.n.size += text.length; return {}; }
    r.n.content = append ? r.n.content + text : text; r.n.size = r.n.content.length; r.n.ftype = undefined; r.n.mtime = nowM();
    return {};
  }
  const [par, nm] = split(abs); const pn = getNode(par);
  if (!pn || pn.type !== 'dir') return { err: 'No such file or directory' };
  if (!can(pn, 'w', sudo)) return { err: 'Permission denied' };
  pn.children[nm] = F(text, { owner: sudo ? 'root' : USER, mtime: nowM() });
  return {};
}

/* ================= services ================= */
function nginxTest() {
  const c = g.read('/etc/nginx/nginx.conf');
  if (c == null) return 'nginx: [emerg] open() "/etc/nginx/nginx.conf" failed (2: No such file or directory)';
  const OKD = ['user', 'worker_processes', 'error_log', 'pid', 'events', 'worker_connections', 'http', 'include', 'default_type', 'sendfile', 'keepalive_timeout', 'server', 'listen', 'server_name', 'root', 'index', 'location', 'return', 'access_log', 'proxy_pass', 'try_files', 'types', 'text/html', 'gzip', 'ssl_certificate', 'ssl_certificate_key'];
  const lines = c.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].replace(/#.*/, '').trim(); if (!t || t === '}') continue;
    const w = t.split(/\s+/)[0].replace(/[;{]$/, '');
    if (!OKD.includes(w)) return `nginx: [emerg] unknown directive "${w}" in /etc/nginx/nginx.conf:${i + 1}`;
    if (!/[;{}]$/.test(t)) return `nginx: [emerg] directive "${w}" is not terminated by ";" in /etc/nginx/nginx.conf:${i + 1}`;
  }
  if (!/\bevents\s*\{/.test(c)) return 'nginx: [emerg] no "events" section in configuration';
  return null;
}
function svcProcs(name, S0) {
  if (name === 'nginx') return [{ pid: S0.pid, user: 'root', cpu: 0, mem: 0.1, cmd: 'nginx: master process /usr/sbin/nginx', name: 'nginx' }, { pid: S0.pid + 1, user: 'nginx', cpu: 0, mem: 0.1, cmd: 'nginx: worker process', name: 'nginx' }];
  return [{ pid: S0.pid, user: S0.user || 'root', cpu: 0.1, mem: 0.3, cmd: S0.cmd || `/usr/sbin/${name}`, name }];
}
function jline(msg) { return `Dec 14 ${clockStr()} ${S.host} ${msg}`; }
function startService(name) {
  const s = S.services[name];
  let err = null;
  if (name === 'nginx') err = nginxTest();
  if (!err && s.onStart) err = s.onStart(g);
  if (!err) for (const port of (s.ports || [])) {
    const busy = S.listen.find(l => l.port === port && !svcProcs(name, s).some(p => p.pid === l.pid));
    if (busy) { err = `${name}: [emerg] bind() to 0.0.0.0:${port} failed (98: Address already in use)`; break; }
  }
  const J = (S.journal[name] = S.journal[name] || []);
  J.push(jline(`systemd[1]: Starting ${s.desc}...`));
  if (err) {
    s.active = false; s.failed = true; s.since = `Mon 2026-12-14 ${clockStr()} +03; just now`;
    J.push(jline(`${name}[${s.pid}]: ${err}`), jline(`systemd[1]: ${name}.service: Control process exited, code=exited, status=1/FAILURE`), jline(`systemd[1]: ${name}.service: Failed with result 'exit-code'.`), jline(`systemd[1]: Failed to start ${s.desc}.`));
    return `Job for ${name}.service failed because the control process exited with error code.\nSee "systemctl status ${name}.service" and "journalctl -xeu ${name}.service" for details.`;
  }
  s.active = true; s.failed = false; s.since = `Mon 2026-12-14 ${clockStr()} +03; just now`;
  for (const p of svcProcs(name, s)) if (!S.procs.some(x => x.pid === p.pid)) S.procs.push(p);
  for (const port of (s.ports || [])) S.listen.push({ proto: 'tcp', addr: '0.0.0.0', port, pid: s.pid });
  J.push(jline(`systemd[1]: Started ${s.desc}.`));
  return null;
}
function stopService(name) {
  const s = S.services[name]; if (!s.active) return;
  const pids = svcProcs(name, s).map(p => p.pid);
  s.active = false; s.failed = false; s.since = `Mon 2026-12-14 ${clockStr()} +03; just now`;
  S.procs = S.procs.filter(p => !pids.includes(p.pid));
  S.listen = S.listen.filter(l => !pids.includes(l.pid));
  (S.journal[name] = S.journal[name] || []).push(jline(`systemd[1]: Stopped ${s.desc}.`));
}
function statusOut(name, s, ctx) {
  const unit = `     Loaded: loaded (/usr/lib/systemd/system/${name}.service; ${s.enabled ? 'enabled' : 'disabled'}; preset: disabled)`;
  const since = s.since || 'Tue 2026-11-03 01:02:44 +03; 1 month 11 days ago';
  let T, dot, state;
  if (s.active) {
    dot = '●'; state = 'active (running)';
    T = [`${dot} ${name}.service - ${s.desc}`, unit, `     Active: ${state} since ${since}`, `   Main PID: ${s.pid} (${name})`, `      Tasks: ${name === 'nginx' ? 2 : 1} (limit: 98304)`, `     Memory: ${(5 + (s.pid % 40) / 3).toFixed(1)}M`, `     CGroup: /system.slice/${name}.service`];
  } else if (s.failed) {
    dot = '×'; state = 'failed (Result: exit-code)';
    T = [`${dot} ${name}.service - ${s.desc}`, unit, `     Active: ${state} since ${since}`];
  } else {
    dot = '○'; state = 'inactive (dead)';
    T = [`${dot} ${name}.service - ${s.desc}`, unit, `     Active: ${state}${s.since ? ' since ' + s.since : ''}`];
  }
  const j = (S.journal[name] || []).slice(-4); if (j.length) T.push('', ...j);
  const good = s.active;
  const r = { out: T.join('\n'), code: good ? 0 : 3 };
  if (!ctx.piped) r.html = T.map((l, i) => {
    if (i === 0) return `<span class="${good ? 'ok' : 'err'}">${esc(dot)}</span>${esc(l.slice(1))}`;
    if (i === 2) return esc(l).replace(esc(state), `<span class="${good ? 'ok' : 'err'}">${esc(state)}</span>`);
    return esc(l);
  }).join('\n');
  return r;
}

/* ================= net helpers ================= */
const ipInt = ip => ip.split('.').reduce((a, b) => a * 256 + (+b), 0);
function inSubnet(ip, cidr) { const [base, bits] = cidr.split('/'); const mask = bits == 0 ? 0 : (~0 << (32 - bits)) >>> 0; return ((ipInt(ip) & mask) >>> 0) === ((ipInt(base) & mask) >>> 0); }
function resolveHost(name) {
  if (/^\d+\.\d+\.\d+\.\d+$/.test(name)) return name;
  if (name === 'localhost') return '127.0.0.1';
  for (const l of (g.read('/etc/hosts') || '').split('\n')) { const t = l.replace(/#.*/, '').trim().split(/\s+/); if (t.length > 1 && t.slice(1).includes(name)) return t[0]; }
  return null;
}
function routeFor(ip) {
  if (ip.startsWith('127.')) return { dev: 'lo' };
  for (const [dev, L] of Object.entries(S.net.links)) {
    if (!L.ip || dev === 'lo') continue;
    const r = S.net.routes.find(x => x.dev === dev && x.dst !== 'default' && inSubnet(ip, x.dst));
    if (r) return { dev, direct: true };
  }
  const d = S.net.routes.find(x => x.dst === 'default'); if (d) return { dev: d.dev, via: d.via };
  return null;
}
const linkOK = dev => { const L = S.net.links[dev]; return L && L.up && L.carrier; };

/* ================= scripts ================= */
function runScript(n, ctx) { if (typeof n.run === 'function') { const r = n.run(g, ctx); return typeof r === 'string' ? ok(r) : (r || ok('')); } return ok(''); }

/* ================= man pages ================= */
const MAN = {
  ls: 'ls — list files\n\n  ls -l     long format: permissions, owner, size, date\n  ls -a     show hidden files (names starting with .)\n  ls -lh    human sizes (K, M, G)\n  ls -lS    sort by size, biggest first\n  ls -Z     show SELinux labels',
  cd: 'cd — change directory\n\n  cd /var/log   absolute path\n  cd ..         one level up\n  cd            back to your home folder (~)\n  cd -          previous folder',
  pwd: 'pwd — print the folder you are in right now.',
  cat: 'cat — print a file.  Example: cat notes.txt',
  head: 'head — first lines of a file.  head -n 20 file',
  tail: 'tail — last lines of a file (newest log entries).  tail -n 50 file   ·   tail -f file follows live',
  grep: 'grep — print lines that match\n\n  grep ERROR file     lines containing ERROR\n  grep -i error file  ignore case\n  grep -n / -c / -v   line numbers / count / NOT matching\n  grep -r text /etc   search a whole folder\n  grep -l text *      only file names\n\nWith pipes:  ps aux | grep nginx',
  wc: 'wc -l — count lines.  grep WARN file | wc -l',
  sort: 'sort — sort lines.  -n numbers · -h sizes like 5G · -r reverse · -k2 by 2nd column · -t, use comma as separator',
  uniq: 'uniq — remove repeated lines (input must be sorted).  uniq -c counts them.\n\nClassic combo:  ... | sort | uniq -c | sort -rn | head',
  cut: "cut — pick columns.  cut -d: -f1 /etc/passwd   (split on ':' and take field 1)",
  awk: "awk — pick columns from text\n\n  awk '{print $1}' file        first column\n  awk -F: '{print $1}' file    use ':' as separator\n  awk '/Failed/ {print $11}'   only matching lines",
  sed: "sed — edit text\n\n  sed 's/old/new/' file          print with the first match on each line replaced\n  sed -i 's/old/new/g' file      edit the file in place (all matches)\n  sed -n '10,20p' file           print lines 10-20",
  tee: 'tee — write input to a file AND the screen.  echo "x" | sudo tee -a /etc/hosts   (append as root)',
  find: 'find — search for files\n\n  find /var -name "*.log"   by name\n  find / -size +1G          bigger than 1 GB\n  find . -type d            folders only\n\nAdd 2>/dev/null to hide "Permission denied" noise.',
  du: 'du — disk usage.  du -sh /var/* shows each item; drill into the biggest.',
  df: 'df -h — how full each filesystem is. Use% near 100% = trouble.',
  file: 'file — what kind of file is it?  file core.dump',
  stat: 'stat — details of a file: size, permissions (octal), owner, times.',
  rm: 'rm — delete. THERE IS NO RECYCLE BIN.  rm file · rm -r folder',
  cp: 'cp — copy.  cp file file.bak   ·   cp -r dir/ backup/',
  mv: 'mv — move or rename.  mv old.txt new.txt',
  ln: 'ln -s TARGET LINK — create a symbolic link (shortcut).\nln -sfn /new/target existing_link   replace an existing link',
  chmod: 'chmod — change permissions\n\n  chmod +x script.sh   executable\n  chmod 600 key        rw for owner only\n  chmod 644 file       rw owner, read others\n  chmod 755 dir        rwx owner, r-x others\n\nr=4 w=2 x=1 → 6=rw, 7=rwx, 5=r-x, 4=r',
  chown: 'chown — change owner (root only).  sudo chown tech:tech file',
  mkdir: 'mkdir — make a folder.  mkdir -p a/b/c creates parents too.',
  touch: 'touch — create an empty file.',
  tar: 'tar — archives\n\n  tar -czf backup.tar.gz /etc/nginx   create\n  tar -tzf backup.tar.gz              list\n  tar -xzf backup.tar.gz -C /tmp     extract',
  gzip: 'gzip file — compress to file.gz (gunzip to undo, zcat to read).',
  truncate: 'truncate -s 0 file — empty a file without deleting it (safe even while a program has it open).',
  systemctl: 'systemctl — manage services\n\n  systemctl status X        state + last log lines\n  sudo systemctl start X    start\n  sudo systemctl restart X  stop + start\n  sudo systemctl enable X   start at boot\n  sudo systemctl enable --now X   both\n  systemctl --failed        list failed services',
  journalctl: 'journalctl — systemd logs.  journalctl -u nginx   ·   -n 20 last lines   ·   -xeu nginx jump to end',
  ps: 'ps aux — every process. Columns: USER PID %CPU %MEM COMMAND.  ps aux --sort=-%mem',
  top: 'top — processes sorted by CPU (q to quit). The PID column is what you give to kill.',
  kill: 'kill PID — polite stop (SIGTERM). kill -9 PID — force, last resort. Other users\' processes need sudo.',
  free: 'free -h — memory usage. Look at "available".',
  crontab: "crontab — scheduled jobs\n\n  crontab -l              list your jobs\n  crontab -r              remove ALL your jobs (careful!)\n  crontab -l | grep -v X | crontab -   remove only lines matching X",
  ss: 'ss -tulnp — which ports are listening and which process owns them (needs sudo to see process names).',
  lsof: 'lsof -i :80 — who uses port 80.  lsof FILE — who has a file open.',
  ip: 'ip — networking\n\n  ip a / ip -br a       addresses\n  ip link               interfaces up/down\n  sudo ip link set X up bring interface up\n  ip route              routes\n  sudo ip route add default via GW dev X',
  ping: 'ping HOST — is it reachable?',
  ethtool: 'ethtool IFACE — speed, duplex, link detected.  ethtool -S IFACE for error counters.',
  getent: 'getent hosts NAME — resolve a name like the system does (/etc/hosts + DNS).',
  ssh: 'ssh user@host — remote login. Private keys must be chmod 600.',
  useradd: 'useradd -m -G wheel NAME — create a user with a home folder, in the wheel (sudo) group.',
  passwd: 'passwd NAME — set a password (root: sudo passwd NAME).',
  id: 'id [user] — uid, gid and groups.',
  last: 'last — login history.  last reboot — reboot history.',
  mount: 'mount — list mounts.  sudo mount /dev/sdb1 /data — mount a disk.  sudo mount -a — mount everything in /etc/fstab.',
  lsblk: 'lsblk — disks and partitions, with mount points.',
  ipmitool: 'ipmitool — talk to the BMC (iDRAC/iLO)\n\n  sudo ipmitool sel list    hardware event log\n  sudo ipmitool sensor      temps, fans, PSUs\n  sudo ipmitool fru         serial numbers',
  dmidecode: 'dmidecode — hardware info from BIOS.  sudo dmidecode -s system-serial-number  ·  sudo dmidecode -t memory',
  smartctl: 'smartctl — disk health\n\n  sudo smartctl -H /dev/sda   PASSED/FAILED\n  sudo smartctl -i /dev/sda   model + serial\n  sudo smartctl -A /dev/sda   attributes (Reallocated_Sector_Ct!)',
  mdadm: 'mdadm --detail /dev/md0 — software RAID status. Also: cat /proc/mdstat ([UU] = healthy, [U_] = degraded).',
  dmesg: 'dmesg — kernel messages: hardware errors, disks, NICs.  dmesg | grep -i error',
  timedatectl: 'timedatectl — clock + NTP status.  sudo timedatectl set-ntp true',
  'firewall-cmd': 'firewall-cmd — firewalld\n\n  sudo firewall-cmd --list-all\n  sudo firewall-cmd --add-service=http              runtime only (lost on reload!)\n  sudo firewall-cmd --add-service=http --permanent  saved\n  sudo firewall-cmd --reload                        apply saved rules',
  getenforce: 'getenforce — SELinux mode (Enforcing / Permissive / Disabled).',
  restorecon: 'restorecon -Rv PATH — reset SELinux labels to the correct defaults. The usual fix for "403 after moving files".',
  nginx: 'nginx -t — test the config before (re)starting.',
  sudo: 'sudo — run ONE command as root. Double-check every sudo command.',
  less: 'less — scroll a file (q to quit, / to search).'
};

/* ================= commands ================= */
const NO_OUT = '(No output means it worked — that is normal in Linux.)';
const CMDS = {
  help() {
    return ok(null, { html:
`<span class="ok">GAME</span>
  mission          show the current task again
  hint             get a hint
  submit CODE      submit the access code you found
  levels           list all incidents
  reset            restart this incident

<span class="ok">LINUX COMMANDS IN THIS DEMO</span>
  files      ls cd pwd cat less head tail file stat touch mkdir cp mv rm ln chmod chown
  text       grep wc sort uniq cut awk sed tee echo
  archive    tar gzip gunzip zcat truncate
  disk       df du lsblk mount umount
  services   systemctl journalctl nginx curl crontab
  processes  ps top kill pkill free uptime lsof
  users      whoami id useradd usermod passwd last who
  network    ip ping ss ethtool getent ssh firewall-cmd
  hardware   ipmitool dmidecode smartctl mdadm dmesg sensors
  system     hostname uname timedatectl getenforce restorecon history clear sudo

<span class="dim">Pipes and redirection work:  grep WARN /var/log/messages | wc -l   ·   echo hi >> notes.txt
Learn more:   man grep
Keys:         ↑ / ↓ history · Tab autocomplete · Ctrl+L clear</span>` });
  },
  mission() { printMission(); return ok(''); },
  hint() {
    const L = LV(); const H = L.hints || [];
    if (!H.length) return ok('No hints for this one — you got this!', { cls: 'tip' });
    if (S.hintIdx >= H.length) return ok(`No more hints — the last one is the answer:\n${H[H.length - 1]}`, { cls: 'tip' });
    const h = H[S.hintIdx++]; progress.hints++; save();
    return ok(`💡 Hint ${S.hintIdx}/${H.length}: ${h}`, { cls: 'tip' });
  },
  submit(args) {
    if (!args.length) return fail('Usage: submit CODE   (example: submit ABC-XYZ)');
    const L = LV();
    const guess = args.join('').toUpperCase().replace(/["'`]/g, '');
    if (guess === String(L.code).toUpperCase()) {
      if (L.check && !safeCheck(L)) return fail("That's the right code — but the problem isn't actually fixed yet. 🙂 Finish the job first.");
      completeLevel(); return ok('');
    }
    return fail('✘ Access denied — that code is not correct.', 1, { note: 'Look again at the output where you found it.' });
  },
  levels() {
    let last = null;
    return ok(LEVELS.map((L, i) => {
      const head = L.tier !== last ? `\n${TIERS[L.tier].label.toUpperCase()}\n` : ''; last = L.tier;
      return `${head}${isDone(L) ? '✔' : (i === LI ? '▶' : (unlocked(i) ? '·' : '🔒'))} ${String(i + 1).padStart(2)}. ${L.title}`;
    }).join('\n').trim());
  },
  reset() { setTimeout(() => loadLevel(LI), 0); return ok(''); },
  next() { if (awaitNext) { setTimeout(nextLevel, 0); return ok(''); } return fail('Finish this incident first. 🙂'); },
  clear() { $('#log').innerHTML = ''; return ok(''); },
  pwd() { return ok(S.cwd); },
  whoami(a, ctx) { return ok(ctx.sudo ? 'root' : USER); },
  hostname(args) { if (args.includes('-I') || args.includes('-i')) return ok(S.ip); return ok(S.host); },
  date() { return ok(`Mon Dec 14 ${clockStr()} +03 2026`); },
  uptime() { return ok(` ${clockStr()} up ${S.uptimeDays} days,  2:11,  1 user,  load average: ${loadAvg()}`); },
  uname(args) {
    if (args.includes('-a')) return ok(`Linux ${S.host} 5.14.0-427.13.1.el9_4.x86_64 #1 SMP PREEMPT_DYNAMIC x86_64 x86_64 x86_64 GNU/Linux`);
    if (args.includes('-r')) return ok('5.14.0-427.13.1.el9_4.x86_64');
    return ok('Linux');
  },
  echo(args) { return ok(args.filter(a => a !== '-e' && a !== '-n').join(' ')); },
  ':'() { return ok(''); },
  true() { return ok(''); },
  history() { return ok(cmdHist.map((c, i) => `${String(i + 1).padStart(5)}  ${c}`).join('\n')); },
  which(args) { return ok(args.map(a => CMDS[a] ? (/^(ip|useradd|usermod|mount|umount|nginx|sshd|smartctl|dmidecode|mdadm|ethtool|restorecon|getenforce|firewall-cmd)$/.test(a) ? '/usr/sbin/' : '/usr/bin/') + a : `/usr/bin/which: no ${a} in (/usr/local/bin:/usr/bin:/usr/sbin)`).join('\n')); },
  env() { return ok(`USER=${USER}\nHOME=${HOME}\nHOSTNAME=${S.host}\nSHELL=/bin/bash\nPWD=${S.cwd}\nPATH=/usr/local/bin:/usr/bin:/usr/local/sbin:/usr/sbin\nLANG=en_US.UTF-8`); },
  export() { return ok(''); },
  man(args) {
    const k = args[0]; if (!k) return fail('What manual page do you want?  Example: man grep');
    if (MAN[k]) return ok(MAN[k], { cls: 'sys' });
    return fail(`No manual entry for ${k}`, 16, { note: 'Short pages exist for: ' + Object.keys(MAN).join(' ') });
  },

  /* ---------- files ---------- */
  ls(args, ctx) {
    const { flags, rest, bad } = parseFlags(args, 'alhAtr1dFSZRi');
    if (bad) return fail(`ls: invalid option -- '${bad}'`, 2);
    const all = flags.has('a') || flags.has('A'), long = flags.has('l'), hum = flags.has('h'), Z = flags.has('Z');
    const paths = rest.length ? rest : ['.'];
    const T = [], H = [], E = [];
    const color = (nm, x) => x.type === 'dir' ? `<span class="c-dir">${esc(nm)}</span>` : x.type === 'link' ? `<span class="c-lnk">${esc(nm)}</span>` : (x.perm[3] === 'x' ? `<span class="c-exe">${esc(nm)}</span>` : esc(nm));
    paths.forEach(p => {
      const abs = norm(p);
      const l0 = lstat(abs);
      const { n, denied } = (l0 && l0.type === 'link' && (long || flags.has('d'))) ? { n: l0 } : lookup(abs, ctx.sudo);
      if (denied) { E.push(`ls: cannot access '${p}': Permission denied`); return; }
      if (!n) { E.push(`ls: cannot access '${p}': No such file or directory`); return; }
      let entries;
      if (n.type !== 'dir' || flags.has('d')) entries = [[p, n, abs]];
      else {
        if (!can(n, 'r', ctx.sudo)) { E.push(`ls: cannot open directory '${p}': Permission denied`); return; }
        entries = Object.keys(n.children).filter(k => all || !k.startsWith('.')).sort(byName).map(k => [k, n.children[k], (abs === '/' ? '' : abs) + '/' + k]);
        if (flags.has('S')) entries.sort((a, b) => size(b[1]) - size(a[1]));
        if (flags.has('r')) entries.reverse();
        if (flags.has('a')) entries = [['.', n, abs], ['..', getNode(split(abs)[0]) || n, split(abs)[0]], ...entries];
      }
      if (paths.length > 1 && n.type === 'dir') { if (T.length) { T.push(''); H.push(''); } T.push(p + ':'); H.push(esc(p) + ':'); }
      if (long) {
        if (n.type === 'dir' && !flags.has('d')) { const tot = entries.reduce((s, [, x]) => s + Math.ceil((x.type === 'file' ? x.size : 4096) / K), 0); const ts = 'total ' + (hum ? humanDu(tot * K) : tot); T.push(ts); H.push(ts); }
        const sz = x => { const b = x.type === 'file' ? x.size : x.type === 'link' ? x.target.length : 4096; return hum ? lsSize(b) : String(b); };
        const w = Math.max(1, ...entries.map(([, x]) => sz(x).length)), ow = Math.max(1, ...entries.map(([, x]) => x.owner.length)), gw = Math.max(1, ...entries.map(([, x]) => grp(x).length));
        for (const [nm, x, a] of entries) {
          const pre = `${x.perm}${Z ? '' : ''} ${x.type === 'dir' ? 2 : 1} ${x.owner.padEnd(ow)} ${grp(x).padEnd(gw)} ${Z ? 'unconfined_u:object_r:' + ctxOf(a, x) + ':s0 ' : ''}${sz(x).padStart(w)} ${x.mtime} `;
          const tail = x.type === 'link' ? ` -> ${x.target}` : '';
          T.push(pre + nm + tail); H.push(esc(pre) + color(nm, x) + esc(tail));
        }
      } else if (Z) {
        for (const [nm, x, a] of entries) { const z = `unconfined_u:object_r:${ctxOf(a, x)}:s0 `; T.push(z + nm); H.push(esc(z) + color(nm, x)); }
      } else if (entries.length) {
        T.push(entries.map(([nm]) => nm).join(ctx.piped || flags.has('1') ? '\n' : '  '));
        H.push(entries.map(([nm, x]) => color(nm, x)).join(flags.has('1') ? '\n' : '  '));
      }
    });
    const r = { out: T.join('\n'), code: E.length ? 2 : 0, err: E.length ? E.join('\n') : undefined };
    if (!ctx.piped) r.html = H.join('\n');
    return r;
  },
  cd(args, ctx) {
    if (ctx.sudo) return fail('sudo: cd: command not found', 1, { note: "cd is built into the shell, so sudo can't run it." });
    if (args.length > 1) return fail('bash: cd: too many arguments');
    let p = args[0]; if (p === '-') p = S.prevCwd;
    const abs = norm(p == null ? HOME : p); const { n, denied } = lookup(abs, false);
    if (denied) return fail(`bash: cd: ${p}: Permission denied`);
    if (!n) return fail(`bash: cd: ${p}: No such file or directory`);
    if (n.type !== 'dir') return fail(`bash: cd: ${p}: Not a directory`);
    if (!can(n, 'x', false)) return fail(`bash: cd: ${p}: Permission denied`, 1, { note: abs === '/root' ? "/root is the root user's home folder. Normal users can't enter it." : undefined });
    S.prevCwd = S.cwd; S.cwd = abs; return ok(p === '-' ? abs : '');
  },
  cat(args, ctx) {
    const { rest } = parseFlags(args, 'nA');
    if (!rest.length) { if (ctx.stdin != null) return ok(ctx.stdin); return fail('cat: give a file name.  Example: cat notes.txt'); }
    const out = [], errs = [], tips = [];
    for (const p of rest) {
      const r = readText(p, ctx, 'cat');
      if (r.err) { errs.push(r.err); if (r.perm) tips.push(`You don't have read permission. If you're allowed to read it, use:  sudo cat ${p}`); continue; }
      if (r.binary) { tips.push(`${p} is a ${humanDu(r.n.size)} binary file — cat would flood your screen with garbage. Try: file ${p}  or  ls -lh ${p}`); continue; }
      out.push(r.text);
    }
    return { out: out.join('\n'), err: errs.join('\n') || undefined, tip: tips.join('\n') || undefined, code: errs.length ? 1 : 0 };
  },
  less(args, ctx) { const r = CMDS.cat(args, ctx); r.note = 'less is an interactive viewer (q to quit). Showing the file with cat instead.'; return r; },
  file(args) {
    if (!args.length) return fail('Usage: file <path>');
    return ok(args.map(p => {
      const abs = norm(p); const l0 = lstat(abs); if (l0 && l0.type === 'link') return `${p}: symbolic link to ${l0.target}${getNode(abs) ? '' : ' (broken)'}`;
      const n = getNode(abs); if (!n) return `${p}: cannot open (No such file or directory)`;
      if (n.type === 'dir') return `${p}: directory`;
      return `${p}: ${n.ftype || (n.content.startsWith('#!') ? 'Bourne-Again shell script, ASCII text executable' : (n.content ? 'ASCII text' : 'empty'))}`;
    }).join('\n'));
  },
  stat(args, ctx) {
    if (!args.length) return fail('stat: missing operand');
    const out = [];
    for (const p of args) {
      const abs = norm(p); const n = lstat(abs) || getNode(abs); if (!n) return fail(`stat: cannot statx '${p}': No such file or directory`);
      const oct = (n.perm.slice(1).match(/.../g) || []).map(t => (t[0] !== '-' ? 4 : 0) + (t[1] !== '-' ? 2 : 0) + (/[xst]/.test(t[2]) ? 1 : 0)).join('');
      out.push(`  File: ${p}${n.type === 'link' ? ' -> ' + n.target : ''}\n  Size: ${size(n)}\t\t${n.type === 'dir' ? 'directory' : n.type === 'link' ? 'symbolic link' : 'regular file'}\nAccess: (0${oct}/${n.perm})  Uid: ( ${n.owner})   Gid: ( ${grp(n)})\nContext: unconfined_u:object_r:${ctxOf(abs, n)}:s0\nModify: 2026-${n.mtime.replace('Dec', '12-').replace(/\s+/g, ' ')}`);
    }
    return ok(out.join('\n'));
  },
  head(args, ctx) { return headTail('head', args, ctx); },
  tail(args, ctx) { return headTail('tail', args, ctx); },
  grep(args, ctx) {
    const o = {}; const rest = [];
    for (const x of args) {
      if (!rest.length && /^-[a-zA-Z]+$/.test(x)) {
        for (const ch of x.slice(1)) { if ('incvrRlwoEHhq'.includes(ch)) o[ch] = true; else return fail(`grep: invalid option -- '${ch}'`, 2); }
      } else rest.push(x);
    }
    const pat = rest[0]; if (pat == null) return fail('Usage: grep PATTERN FILE   (example: grep ERROR /var/log/messages)', 2);
    let src = pat; if (o.w) src = `\\b(?:${pat})\\b`;
    let re; try { re = new RegExp(src, o.i ? 'i' : ''); } catch (e) { re = new RegExp(pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), o.i ? 'i' : ''); }
    const rec = o.r || o.R; const srcs = [], errs = []; let permTip = null;
    const files = rest.slice(1);
    if (!files.length) {
      if (rec) files.push('.');
      else if (ctx.stdin != null) srcs.push({ name: null, text: ctx.stdin });
      else return fail('grep: give a file name, or pipe text in.  Example: grep ERROR /var/log/messages', 2);
    }
    const walk = (node, label) => {
      if (node.type === 'file') { if (!isBinary(node)) { if (can(node, 'r', ctx.sudo)) srcs.push({ name: label, text: node.content.replace(/\n$/, '') }); else errs.push(`grep: ${label}: Permission denied`); } return; }
      if (node.type !== 'dir') return;
      if (!can(node, 'r', ctx.sudo)) { errs.push(`grep: ${label}: Permission denied`); return; }
      for (const k of Object.keys(node.children).sort()) walk(node.children[k], label.replace(/\/$/, '') + '/' + k);
    };
    for (const f of files) {
      const { n, denied } = lookup(norm(f), ctx.sudo);
      if (denied) { errs.push(`grep: ${f}: Permission denied`); continue; }
      if (!n) { errs.push(`grep: ${f}: No such file or directory`); continue; }
      if (n.type === 'dir') { if (rec) walk(n, f); else errs.push(`grep: ${f}: Is a directory`); continue; }
      if (isBinary(n)) continue;
      if (!can(n, 'r', ctx.sudo)) { errs.push(`grep: ${f}: Permission denied`); permTip = `No read permission. Try:  sudo grep ${aj(args)}`; continue; }
      srcs.push({ name: f, text: n.content.replace(/\n$/, '') });
    }
    const multi = (srcs.length > 1 || rec) && !o.h; const T = [], H = []; let total = 0;
    for (const s of srcs) {
      const lines = s.text === '' ? [] : s.text.split('\n'); let c = 0;
      lines.forEach((ln, i) => {
        if (re.test(ln) === !!o.v) return; c++;
        if (o.c || o.l || o.q) return;
        const pre = (multi && s.name ? s.name + ':' : '') + (o.n ? (i + 1) + ':' : '');
        if (o.o && !o.v) { const gre = new RegExp(re.source, re.flags + 'g'); let m; while ((m = gre.exec(ln))) { if (!m[0]) { gre.lastIndex++; continue; } T.push(pre + m[0]); H.push((pre ? `<span class="sys">${esc(pre)}</span>` : '') + `<span class="c-hit">${esc(m[0])}</span>`); } return; }
        T.push(pre + ln); H.push((pre ? `<span class="sys">${esc(pre)}</span>` : '') + (o.v ? esc(ln) : hl(ln, re)));
      });
      if (o.c) { const l = (multi && s.name ? s.name + ':' : '') + c; T.push(l); H.push(esc(l)); }
      if (o.l && c) { T.push(s.name || '(standard input)'); H.push(esc(s.name || '(standard input)')); }
      total += c;
    }
    if (o.q) return { out: '', code: total ? 0 : 1 };
    const r = { out: T.join('\n'), code: total ? 0 : 1, err: errs.join('\n') || undefined, tip: permTip || undefined };
    if (!ctx.piped) r.html = H.join('\n');
    return r;
  },
  wc(args, ctx) {
    const { flags, rest } = parseFlags(args, 'lwc');
    const r = inputText(rest, ctx, 'wc', 'wc -l /var/log/messages'); if (r.err) return fail(r.err);
    const text = r.text, label = rest.length ? ' ' + rest[0] : '';
    const L = text === '' ? 0 : text.split('\n').length, W = text.split(/\s+/).filter(Boolean).length, C = text.length + (text ? 1 : 0);
    const sel = []; if (flags.has('l')) sel.push(L); if (flags.has('w')) sel.push(W); if (flags.has('c')) sel.push(C);
    return ok((sel.length ? sel : [L, W, C]).join(' ') + label);
  },
  sort(args, ctx) {
    const o = {}; let key = null, sep = null; const rest = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-k') { key = parseInt(args[++i]); continue; }
      if (/^-k\d+/.test(a)) { key = parseInt(a.slice(2)); continue; }
      if (a === '-t') { sep = args[++i]; continue; }
      if (/^-t./.test(a)) { sep = a.slice(2); continue; }
      if (/^-[a-zA-Z]+$/.test(a)) { for (const ch of a.slice(1)) { if (ch === 'k' || ch === 't') continue; o[ch] = true; } continue; }
      rest.push(a);
    }
    const r = inputText(rest, ctx, 'sort', 'du -sh /var/* | sort -h'); if (r.err) return fail(r.err);
    let lines = r.text === '' ? [] : r.text.split('\n');
    const field = l => { if (!key) return l; const parts = sep ? l.split(sep) : l.trim().split(/\s+/); return parts.slice(key - 1).join(sep || ' '); };
    const hv = s => { const m = String(s).trim().match(/^([\d.]+)([KMGT]?)/i); if (!m) return 0; const u = m[2] ? 'KMGT'.indexOf(m[2].toUpperCase()) + 1 : 0; return parseFloat(m[1]) * Math.pow(1024, u); };
    if (o.h) lines.sort((a, b) => hv(field(a)) - hv(field(b)));
    else if (o.n || o.g) lines.sort((a, b) => (parseFloat(field(a)) || 0) - (parseFloat(field(b)) || 0));
    else lines.sort((a, b) => field(a) < field(b) ? -1 : field(a) > field(b) ? 1 : 0);
    if (o.r) lines.reverse();
    if (o.u) lines = lines.filter((l, i) => lines.indexOf(l) === i);
    return ok(lines.join('\n'));
  },
  uniq(args, ctx) {
    const { flags, rest } = parseFlags(args, 'cdui');
    const r = inputText(rest, ctx, 'uniq', 'sort file | uniq -c'); if (r.err) return fail(r.err);
    const lines = r.text === '' ? [] : r.text.split('\n'); const groups = [];
    for (const l of lines) { const last = groups[groups.length - 1]; if (last && last.l === l) last.c++; else groups.push({ l, c: 1 }); }
    let gs = groups; if (flags.has('d')) gs = gs.filter(x => x.c > 1); if (flags.has('u')) gs = gs.filter(x => x.c === 1);
    return ok(gs.map(x => flags.has('c') ? `${String(x.c).padStart(7)} ${x.l}` : x.l).join('\n'));
  },
  cut(args, ctx) {
    let d = '\t', f = null; const rest = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-d') d = args[++i]; else if (/^-d./.test(a)) d = a.slice(2);
      else if (a === '-f') f = args[++i]; else if (/^-f.+/.test(a)) f = a.slice(2);
      else rest.push(a);
    }
    if (!f) return fail("cut: you must specify a list of fields.  Example: cut -d: -f1 /etc/passwd");
    const r = inputText(rest, ctx, 'cut', "cut -d: -f1 /etc/passwd"); if (r.err) return fail(r.err);
    const want = new Set(); f.split(',').forEach(x => { const m = x.split('-'); if (m.length === 2) for (let k = +m[0] || 1; k <= (+m[1] || 99); k++) want.add(k); else want.add(+x); });
    return ok((r.text === '' ? [] : r.text.split('\n')).map(l => { const p = l.split(d); return p.length === 1 ? l : p.filter((_, i) => want.has(i + 1)).join(d); }).join('\n'));
  },
  awk(args, ctx) {
    let fs = null; const rest = [];
    for (let i = 0; i < args.length; i++) { const a = args[i]; if (a === '-F') fs = args[++i]; else if (/^-F./.test(a)) fs = a.slice(2); else rest.push(a); }
    const prog = rest.shift(); if (!prog) return fail("usage: awk '{print $1}' file");
    const r = inputText(rest, ctx, 'awk', "awk '{print $1}' file"); if (r.err) return fail(r.err);
    const m = prog.trim().match(/^(?:\/(.*?)\/\s*)?(?:\{\s*print\s*(.*?)\s*;?\s*\})?$/);
    if (!m) return fail(`awk: this demo supports  '{print $N}'  and  '/pattern/ {print $N}'`, 2);
    const filt = m[1] != null ? new RegExp(m[1]) : null; const items = m[2] == null ? null : m[2];
    const out = [];
    for (const l of (r.text === '' ? [] : r.text.split('\n'))) {
      if (filt && !filt.test(l)) continue;
      const fields = fs ? l.split(fs) : l.trim().split(/\s+/);
      if (items == null || items === '' || items === '$0') { out.push(l); continue; }
      const parts = items.split(',').map(s => s.trim()).map(s => s.replace(/\$NF/g, () => fields[fields.length - 1] || '').replace(/\$(\d+)/g, (_, n) => n === '0' ? l : (fields[+n - 1] || '')).replace(/"([^"]*)"/g, '$1').replace(/\s+/g, ''));
      out.push(parts.join(' '));
    }
    return ok(out.join('\n'));
  },
  sed(args, ctx) {
    let inplace = false, quiet = false, bak = null; const rest = [];
    for (const a of args) { if (a === '-i') inplace = true; else if (/^-i\./.test(a)) { inplace = true; bak = a.slice(2); } else if (a === '-n') quiet = true; else if (a === '-e' || a === '-E' || a === '-r') {} else rest.push(a); }
    const script = rest.shift(); if (!script) return fail("Usage: sed 's/old/new/' file");
    let fn;
    const sm = script.match(/^s(.)(.*?)\1(.*?)\1([gi]*)$/);
    const pm = script.match(/^(\d+)(?:,(\d+|\$))?p$/);
    const dm = script.match(/^\/(.*)\/d$/);
    if (sm) { let re; try { re = new RegExp(sm[2], (sm[4].includes('g') ? 'g' : '') + (sm[4].includes('i') ? 'i' : '')); } catch (e) { return fail('sed: -e expression #1: invalid regex'); } fn = lines => lines.map(l => l.replace(re, sm[3].replace(/&/g, '$&'))); }
    else if (pm) { const a = +pm[1], b = pm[2] === '$' ? 1e9 : (pm[2] ? +pm[2] : a); fn = lines => lines.filter((_, i) => i + 1 >= a && i + 1 <= b); quiet = true; }
    else if (dm) { const re = new RegExp(dm[1]); fn = lines => lines.filter(l => !re.test(l)); }
    else return fail(`sed: this demo supports s/old/new/[g], /pattern/d and Np / N,Mp`);
    if (!rest.length) { if (ctx.stdin == null) return fail("sed: give a file name or pipe text in"); return ok(fn(ctx.stdin.split('\n')).join('\n')); }
    const p = rest[0]; const abs = norm(p);
    const r = readText(p, ctx, 'sed'); if (r.err) return fail(r.err, 1, r.perm ? { tip: `Try:  sudo sed ${aj(args)}` } : {});
    const hadNL = r.n && r.n.content.endsWith('\n');
    const result = fn(r.text === '' ? [] : r.text.split('\n')).join('\n');
    if (!inplace) return ok(result);
    const gmsg = guardPath(abs); if (gmsg) return ok('', { tip: gmsg });
    const [par] = split(abs); const pn = getNode(par);
    if (!ctx.sudo && !(can(r.n, 'w', false) && can(pn, 'w', false))) return fail(`sed: couldn't open temporary file ${par}/sedXyZ12: Permission denied`, 4, { tip: `Editing this file needs root:  sudo sed ${aj(args)}` });
    if (bak) put(S.fs, abs + bak, F(r.n.content, { owner: r.n.owner }));
    r.n.content = result + (hadNL ? '\n' : ''); r.n.size = r.n.content.length; r.n.mtime = nowM();
    return ok('');
  },
  tee(args, ctx) {
    const { flags, rest } = parseFlags(args, 'a');
    const text = (ctx.stdin || '').replace(/\n?$/, '\n');
    const errs = [], tips = [];
    for (const p of rest) {
      const w = writeFile(norm(p), text, flags.has('a'), ctx.sudo);
      if (w.msg) tips.push(w.msg);
      if (w.err) { errs.push(`tee: ${p}: ${w.err}`); if (w.err === 'Permission denied') tips.push(`Use sudo in front of tee:  ... | sudo tee ${flags.has('a') ? '-a ' : ''}${p}`); }
    }
    return { out: ctx.stdin || '', err: errs.join('\n') || undefined, tip: tips.join('\n') || undefined, code: errs.length ? 1 : 0 };
  },
  find(args, ctx) {
    let i = 0; const starts = [];
    while (i < args.length && !args[i].startsWith('-')) starts.push(args[i++]);
    if (!starts.length) starts.push('.');
    let name = null, ci = false, type = null, sz = null, maxd = Infinity, del = false;
    for (; i < args.length; i++) {
      const a = args[i];
      if (a === '-name' || a === '-iname') { name = args[++i]; ci = a === '-iname'; if (name == null) return fail(`find: missing argument to '${a}'`); }
      else if (a === '-type') type = args[++i];
      else if (a === '-size') { sz = args[++i]; if (!/^[+-]?\d+[ckMG]?$/.test(sz || '')) return fail(`find: invalid argument '${sz}' to -size.  Example: -size +1G`); }
      else if (a === '-maxdepth') maxd = parseInt(args[++i]);
      else if (a === '-delete') del = true;
      else if (a === '-print' || a === '-ls' || a === '-xdev') {}
      else if (a === '-mtime' || a === '-user' || a === '-perm') { i++; }
      else return fail(`find: unknown predicate '${a}'`);
    }
    const re = name ? new RegExp(globRe(name).source, ci ? 'i' : '') : null;
    let szT = null; if (sz) { const m = sz.match(/^([+-]?)(\d+)([ckMG]?)$/); szT = { op: m[1], n: +m[2], unit: { c: 1, k: K, M: M, G: G, '': 512 }[m[3]] }; }
    const out = [], errs = [];
    const test = (nm, node) => {
      if (type === 'f' && node.type !== 'file') return false;
      if (type === 'd' && node.type !== 'dir') return false;
      if (type === 'l' && node.type !== 'link') return false;
      if (re && !re.test(nm)) return false;
      if (szT) { const u = Math.ceil((node.type === 'file' ? node.size : 4096) / szT.unit); if (szT.op === '+' && !(u > szT.n)) return false; if (szT.op === '-' && !(u < szT.n)) return false; if (!szT.op && u !== szT.n) return false; }
      return true;
    };
    for (const start of starts) {
      const abs = norm(start); const { n, denied } = lookup(abs, ctx.sudo);
      if (denied) { errs.push(`find: '${start}': Permission denied`); continue; }
      if (!n) { errs.push(`find: '${start}': No such file or directory`); continue; }
      const walk = (node, label, nm, depth) => {
        if (test(nm, node)) out.push(label);
        if (node.type === 'dir' && depth < maxd) {
          if (!can(node, 'r', ctx.sudo) || !can(node, 'x', ctx.sudo)) { errs.push(`find: '${label}': Permission denied`); return; }
          for (const k of Object.keys(node.children).sort()) walk(node.children[k], label === '/' ? '/' + k : label + '/' + k, k, depth + 1);
        }
      };
      walk(n, start.length > 1 ? start.replace(/\/+$/, '') : start, split(abs)[1] || '/', 0);
    }
    if (del) { const tips = []; for (const p of out.slice().reverse()) { const r = CMDS.rm([p], ctx); if (r.tip) tips.push(r.tip); } return ok('', { tip: [...new Set(tips)].join('\n') || undefined }); }
    return { out: out.join('\n'), err: errs.join('\n') || undefined, code: errs.length ? 1 : 0, tip: (errs.length && !ctx.quiet) ? 'Tip: add 2>/dev/null to the end of the command to hide the "Permission denied" noise.' : undefined };
  },
  du(args, ctx) {
    let s = false, h = false, a = false, c = false, maxd = Infinity; const paths = [];
    for (let i = 0; i < args.length; i++) {
      const x = args[i];
      if (x.startsWith('--max-depth=')) { maxd = parseInt(x.split('=')[1]); continue; }
      if (x === '-d') { maxd = parseInt(args[++i]); continue; }
      if (/^-d\d+$/.test(x)) { maxd = parseInt(x.slice(2)); continue; }
      if (/^-[a-zA-Z]+$/.test(x)) { for (const ch of x.slice(1)) { if (ch === 's') s = true; else if (ch === 'h') h = true; else if (ch === 'a') a = true; else if (ch === 'c') c = true; else if (ch === 'k' || ch === 'x') {} else return fail(`du: invalid option -- '${ch}'`); } continue; }
      paths.push(x);
    }
    if (!paths.length) paths.push('.');
    const blk = b => b > 0 ? Math.ceil(b / 4096) * 4096 : 0;
    const fmt = b => h ? humanDu(blk(b)) : String(Math.ceil(blk(b) / K));
    const out = [], errs = []; let total = 0;
    for (const p of paths) {
      const abs = norm(p); const { n, denied } = lookup(abs, ctx.sudo);
      if (denied) { errs.push(`du: cannot read directory '${p}': Permission denied`); continue; }
      if (!n) { errs.push(`du: cannot access '${p}': No such file or directory`); continue; }
      const label = p.length > 1 ? p.replace(/\/+$/, '') : p;
      if (n.type === 'file') { out.push(fmt(n.size) + '\t' + label); total += n.size; continue; }
      const rec = (node, lab, depth) => {
        if (node.type === 'link') return 0;
        if (node.type === 'file') { if (a && !s && depth <= maxd) out.push(fmt(node.size) + '\t' + lab); return node.size; }
        if (!can(node, 'r', ctx.sudo)) { errs.push(`du: cannot read directory '${lab}': Permission denied`); return 4096; }
        let sum = 4096;
        for (const k of Object.keys(node.children).sort()) sum += rec(node.children[k], lab === '/' ? '/' + k : lab + '/' + k, depth + 1);
        if (!s && depth <= maxd) out.push(fmt(sum) + '\t' + lab);
        return sum;
      };
      const t = rec(n, label, 0); if (s) out.push(fmt(t) + '\t' + label); total += t;
    }
    if (c) out.push(fmt(total) + '\ttotal');
    return { out: out.join('\n'), err: errs.join('\n') || undefined, code: errs.length ? 1 : 0, tip: errs.length && !ctx.quiet && !ctx.sudo ? 'Some folders need root to read. Try sudo du … or add 2>/dev/null.' : undefined };
  },
  df(args, ctx) {
    const h = args.some(x => /^-\w*h/.test(x));
    const f = b => h ? (b <= 0 ? '0' : humanDu(b)) : String(Math.round(b / K));
    const rows = [['Filesystem', h ? 'Size' : '1K-blocks', 'Used', 'Avail', 'Use%', 'Mounted on']];
    const pcts = [];
    for (const m of S.mounts) {
      let sz, used;
      if (m.mnt === '/') { sz = S.disk.size; used = Math.min(rootUsed(), sz - 87 * M); }
      else { sz = m.size || 100 * G; used = m.used != null ? m.used : size(getNode(m.mnt)); }
      const pct = Math.min(100, Math.ceil(used / sz * 100)); pcts.push(pct);
      rows.push([m.dev, f(sz), f(used), f(Math.max(sz - used, 0)), pct + '%', m.mnt]);
    }
    rows.push(['tmpfs', f(7.8 * G), f(0), f(7.8 * G), '0%', '/dev/shm']); pcts.push(0);
    const w = [0, 1, 2, 3, 4].map(i => Math.max(...rows.map(r => r[i].length)));
    const T = rows.map(r => r[0].padEnd(w[0]) + ' ' + [1, 2, 3, 4].map(i => r[i].padStart(w[i])).join(' ') + ' ' + r[5]);
    const res = ok(T.join('\n'));
    if (!ctx.piped) res.html = T.map((l, i) => (i > 0 && pcts[i - 1] >= 90) ? `<span class="c-hot">${esc(l)}</span>` : esc(l)).join('\n');
    return res;
  },
  free(args) {
    const hog = S.procs.reduce((a, p) => a + p.mem, 0); const usedG = Math.min(15.2, 3.1 + hog * 0.155); const avail = Math.max(0.3, 15.5 - usedG);
    const hum = args.some(a => /h/.test(a));
    const f = gb => hum ? (gb >= 1 ? gb.toFixed(1) + 'Gi' : Math.round(gb * 1024) + 'Mi') : String(Math.round(gb * 1024 * 1024));
    return ok(`               total        used        free      shared  buff/cache   available\nMem:     ${f(15.5).padStart(10)}  ${f(usedG).padStart(10)}  ${f(Math.max(0.2, avail - 1.8)).padStart(10)}       112Mi       2.3Gi  ${f(avail).padStart(10)}\nSwap:        4.0Gi  ${hog > 50 ? '3.8Gi' : '   0B'}  ${hog > 50 ? '0.2Gi' : '4.0Gi'}`);
  },
  touch(args, ctx) {
    if (!args.length) return fail('touch: missing file operand');
    for (const p of args) {
      const abs = norm(p); const ex = getNode(abs); if (ex) { ex.mtime = nowM(); continue; }
      const [par, nm] = split(abs); const pn = getNode(par);
      if (!pn || pn.type !== 'dir') return fail(`touch: cannot touch '${p}': No such file or directory`);
      if (!can(pn, 'w', ctx.sudo)) return fail(`touch: cannot touch '${p}': Permission denied`);
      pn.children[nm] = F('', { owner: ctx.sudo ? 'root' : USER, mtime: nowM() });
    }
    return ok('');
  },
  mkdir(args, ctx) {
    const { flags, rest } = parseFlags(args, 'pv');
    if (!rest.length) return fail('mkdir: missing operand');
    for (const p of rest) {
      const abs = norm(p);
      if (getNode(abs)) { if (flags.has('p')) continue; return fail(`mkdir: cannot create directory '${p}': File exists`); }
      const [par, nm] = split(abs); let pn = getNode(par);
      if (!pn) { if (!flags.has('p')) return fail(`mkdir: cannot create directory '${p}': No such file or directory`, 1, { tip: 'Use mkdir -p to create the parent folders too.' }); const r = CMDS.mkdir(['-p', par], ctx); if (r.err) return r; pn = getNode(par); }
      if (!can(pn, 'w', ctx.sudo)) return fail(`mkdir: cannot create directory '${p}': Permission denied`);
      pn.children[nm] = D({}, { owner: ctx.sudo ? 'root' : USER, mtime: nowM() });
    }
    return ok('');
  },
  rm(args, ctx) {
    const { flags, rest, bad } = parseFlags(args, 'rRfiv');
    if (bad) return fail(`rm: invalid option -- '${bad}'`);
    if (!rest.length) return fail('rm: missing operand');
    const r = flags.has('r') || flags.has('R'), f = flags.has('f');
    const PROTECT = ['/', '/bin', '/boot', '/etc', '/home', '/opt', '/root', '/tmp', '/usr', '/var', '/var/lib', '/var/log', '/var/tmp', '/data', '/srv', HOME, '/etc/nginx', '/etc/ssh', '/usr/bin', '/usr/sbin'];
    const errs = [], notes = [];
    for (const p of rest) {
      const abs = norm(p);
      if (PROTECT.includes(abs)) { notes.push(abs === '/' ? '🛑 rm -rf / — the most famous career-ending command in Linux. Blocked in this demo!' : `🛑 Blocked: deleting ${abs} would wreck this server. In production, an rm like this ends careers.`); continue; }
      const n = lstat(abs);
      if (!n) { const { denied } = lookup(abs, ctx.sudo); if (denied) errs.push(`rm: cannot remove '${p}': Permission denied`); else if (!f) errs.push(`rm: cannot remove '${p}': No such file or directory`); continue; }
      if (n.type === 'dir' && !r) { errs.push(`rm: cannot remove '${p}': Is a directory`); continue; }
      const [par, nm] = split(abs); const pn = getNode(par);
      if (!can(pn, 'w', ctx.sudo)) { errs.push(`rm: cannot remove '${p}': Permission denied`); continue; }
      const gm = guardPath(abs); if (gm) { notes.push(gm); continue; }
      const L0 = LV(); const om = L0.onRm && L0.onRm(g, abs); if (om) { notes.push(om); continue; }
      if (abs.startsWith('/var/log') && !S.flags.allowLogRm) { notes.push("💬 Senior engineer: \"Never delete logs during an incident — they're your evidence!\"\n(rm cancelled.)"); continue; }
      delete pn.children[nm];
    }
    return { out: '', err: errs.join('\n') || undefined, code: errs.length ? 1 : 0, tip: notes.join('\n\n') || undefined };
  },
  cp(args, ctx) {
    const { flags, rest } = parseFlags(args, 'rRpavf');
    if (rest.length < 2) return fail('cp: missing destination file operand.  Example: cp file file.bak');
    const dst = rest.pop(); const dabs = norm(dst); const dnode = getNode(dabs);
    if (rest.length > 1 && (!dnode || dnode.type !== 'dir')) return fail(`cp: target '${dst}' is not a directory`);
    for (const s of rest) {
      const sabs = norm(s); const { n, denied } = lookup(sabs, ctx.sudo);
      if (denied || (n && !can(n, 'r', ctx.sudo))) return fail(`cp: cannot open '${s}' for reading: Permission denied`, 1, { tip: `Try:  sudo cp ${aj(args)}` });
      if (!n) return fail(`cp: cannot stat '${s}': No such file or directory`);
      if (n.type === 'dir' && !(flags.has('r') || flags.has('R') || flags.has('a'))) return fail(`cp: -r not specified; omitting directory '${s}'`);
      const target = dnode && dnode.type === 'dir' ? (dabs === '/' ? '' : dabs) + '/' + split(sabs)[1] : dabs;
      const gm = guardPath(target); if (gm) return ok('', { tip: gm });
      const ex = getNode(target);
      const [par, nm] = split(target); const pn = getNode(par);
      if (!pn || pn.type !== 'dir') return fail(`cp: cannot create regular file '${dst}': No such file or directory`);
      if (ex ? !can(ex, 'w', ctx.sudo) : !can(pn, 'w', ctx.sudo)) return fail(`cp: cannot create regular file '${dst}': Permission denied`, 1, { tip: `Try:  sudo cp ${aj(args)}` });
      const c = clone(n); const fixOwner = x => { if (!(flags.has('p') || flags.has('a'))) { x.owner = ctx.sudo ? 'root' : USER; x.group = undefined; x.mtime = nowM(); } delete x.ctx; if (x.children) Object.values(x.children).forEach(fixOwner); };
      fixOwner(c); c.run = n.run;
      if (ex && ex.type === 'file' && c.type === 'file' && !(flags.has('p') || flags.has('a'))) { c.owner = ex.owner; c.group = ex.group; c.perm = ex.perm; }
      pn.children[nm] = c;
    }
    return ok('');
  },
  mv(args, ctx) {
    const { rest } = parseFlags(args, 'fvin');
    if (rest.length < 2) return fail('mv: missing destination file operand');
    const dst = rest.pop(); const dabs = norm(dst); const dnode = getNode(dabs);
    for (const s of rest) {
      const sabs = norm(s); const n = lstat(sabs);
      if (!n) return fail(`mv: cannot stat '${s}': No such file or directory`);
      const target = dnode && dnode.type === 'dir' ? (dabs === '/' ? '' : dabs) + '/' + split(sabs)[1] : dabs;
      const gm = guardPath(sabs) || guardPath(target); if (gm) return ok('', { tip: gm });
      const [sp, sn] = split(sabs); const spn = getNode(sp); const [tp, tn] = split(target); const tpn = getNode(tp);
      if (!tpn || tpn.type !== 'dir') return fail(`mv: cannot move '${s}' to '${dst}': No such file or directory`);
      if (!can(spn, 'w', ctx.sudo) || !can(tpn, 'w', ctx.sudo)) return fail(`mv: cannot move '${s}' to '${dst}': Permission denied`, 1, { tip: `Try:  sudo mv ${aj(args)}` });
      delete spn.children[sn]; tpn.children[tn] = n;
    }
    return ok('');
  },
  ln(args, ctx) {
    const { flags, rest } = parseFlags(args, 'sfnvT');
    if (!flags.has('s')) return fail('ln: this demo supports symbolic links only — use ln -s TARGET LINK');
    if (rest.length < 2) return fail('ln: missing operand.  Example: ln -s /opt/app/releases/v2 /opt/app/current');
    const [target, link] = rest; let labs = norm(link);
    const ex = lstat(labs);
    if (ex && ex.type === 'dir') labs = labs + '/' + split(normAbs(target))[1];
    else if (ex && ex.type === 'link' && !flags.has('n') && getNode(labs) && getNode(labs).type === 'dir' && !flags.has('f')) labs = labs + '/' + split(normAbs(target))[1];
    const ex2 = lstat(labs);
    if (ex2 && !flags.has('f')) return fail(`ln: failed to create symbolic link '${link}': File exists`, 1, { tip: 'To replace an existing link use -f (and -n when it points to a folder):  ln -sfn TARGET LINK' });
    const [par, nm] = split(labs); const pn = getNode(par);
    if (!pn) return fail(`ln: failed to create symbolic link '${link}': No such file or directory`);
    if (!can(pn, 'w', ctx.sudo)) return fail(`ln: failed to create symbolic link '${link}': Permission denied`, 1, { tip: `Try:  sudo ln ${aj(args)}` });
    pn.children[nm] = { type: 'link', target, owner: ctx.sudo ? 'root' : USER, perm: 'lrwxrwxrwx', mtime: nowM() };
    return ok('');
  },
  chmod(args, ctx) {
    const a2 = args.filter(x => x !== '-R' && x !== '-v');
    const [mode, ...files] = a2;
    if (!mode || !files.length) return fail('chmod: missing operand.  Example: chmod +x backup.sh');
    const errs = [];
    for (const p of files) {
      const { n, denied } = lookup(norm(p), ctx.sudo);
      if (denied || !n) { errs.push(`chmod: cannot access '${p}': ${denied ? 'Permission denied' : 'No such file or directory'}`); continue; }
      if (!ctx.sudo && n.owner !== USER) { errs.push(`chmod: changing permissions of '${p}': Operation not permitted`); continue; }
      const np = applyChmod(n.perm, mode); if (!np) return fail(`chmod: invalid mode: '${mode}'`);
      n.perm = np;
    }
    return { out: '', err: errs.join('\n') || undefined, code: errs.length ? 1 : 0, tip: errs.length && !ctx.sudo ? 'Only the owner (or root) can change permissions. Try sudo.' : undefined };
  },
  chown(args, ctx) {
    const a2 = args.filter(x => x !== '-R' && x !== '-v' && x !== '-h');
    const [spec, ...files] = a2;
    if (!spec || !files.length) return fail('chown: missing operand.  Example: sudo chown tech:tech file');
    if (!ctx.sudo) return fail(`chown: changing ownership of '${files[0]}': Operation not permitted`, 1, { tip: `Only root can change owners:  sudo chown ${aj(args)}` });
    const [u, gname] = spec.split(/[:.]/);
    if (u && !g.userExists(u)) return fail(`chown: invalid user: '${spec}'`);
    const rec = args.includes('-R');
    for (const p of files) {
      const { n } = lookup(norm(p), true); if (!n) return fail(`chown: cannot access '${p}': No such file or directory`);
      const apply = x => { if (u) x.owner = u; if (gname !== undefined) x.group = gname || u; if (rec && x.children) Object.values(x.children).forEach(apply); };
      apply(n);
    }
    return ok('');
  },
  truncate(args, ctx) {
    let sz = null; const files = [];
    for (let i = 0; i < args.length; i++) { const a = args[i]; if (a === '-s') sz = args[++i]; else if (/^-s.+/.test(a)) sz = a.slice(2); else if (a.startsWith('--size=')) sz = a.slice(7); else files.push(a); }
    if (sz == null || !files.length) return fail('truncate: usage: truncate -s 0 FILE');
    const bytes = parseInt(sz) || 0;
    for (const p of files) {
      const abs = norm(p); const { n } = lookup(abs, ctx.sudo);
      if (!n) { const w = writeFile(abs, '', false, ctx.sudo); if (w.err) return fail(`truncate: cannot open '${p}' for writing: ${w.err}`); continue; }
      if (!can(n, 'w', ctx.sudo)) return fail(`truncate: cannot open '${p}' for writing: Permission denied`, 1, { tip: `Try:  sudo truncate ${aj(args)}` });
      const gm = guardPath(abs); if (gm) return ok('', { tip: gm });
      n.content = n.content.slice(0, bytes); n.size = Math.min(n.size, bytes); n.mtime = nowM();
    }
    return ok('');
  },
  gzip(args, ctx) {
    const { flags, rest } = parseFlags(args, 'kvd9');
    if (flags.has('d')) return CMDS.gunzip(rest, ctx);
    if (!rest.length) return fail('gzip: give a file name');
    for (const p of rest) {
      const abs = norm(p); const { n } = lookup(abs, ctx.sudo); if (!n) return fail(`gzip: ${p}: No such file or directory`);
      if (n.type !== 'file') return fail(`gzip: ${p} is a directory -- ignored`, 2, { tip: 'To compress a folder use tar -czf archive.tar.gz folder/' });
      const [par, nm] = split(abs); const pn = getNode(par);
      if (!can(pn, 'w', ctx.sudo)) return fail(`gzip: ${p}.gz: Permission denied`, 1, { tip: `Try:  sudo gzip ${aj(args)}` });
      const gm = guardPath(abs); if (gm) return ok('', { tip: gm });
      pn.children[nm + '.gz'] = { type: 'file', content: '', size: Math.max(40, Math.round(n.size * 0.11)), perm: n.perm, owner: n.owner, mtime: n.mtime, ftype: `gzip compressed data, was "${nm}"`, gz: clone(n) };
      if (!flags.has('k')) delete pn.children[nm];
    }
    return ok('');
  },
  gunzip(args, ctx) {
    const rest = args.filter(a => !a.startsWith('-'));
    for (const p of rest) {
      const abs = norm(p); const { n } = lookup(abs, ctx.sudo); if (!n || !n.gz) return fail(`gunzip: ${p}: not in gzip format`);
      const [par, nm] = split(abs); const pn = getNode(par);
      if (!can(pn, 'w', ctx.sudo)) return fail(`gunzip: ${p}: Permission denied`);
      pn.children[nm.replace(/\.gz$/, '')] = n.gz; delete pn.children[nm];
    }
    return ok('');
  },
  zcat(args, ctx) { const p = args[0]; const n = p && getNode(norm(p)); if (!n || !n.gz) return fail(`zcat: ${p}: not in gzip format`); return ok(n.gz.content.replace(/\n$/, '')); },
  tar(args, ctx) {
    let mode = null, file = null, dir = null, z = false, v = false; const paths = [];
    const fl = []; for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-C') { dir = args[++i]; continue; }
      if (/^-?[cxtzvfjp]+$/.test(a) && !fl.length && !mode) { fl.push(a); for (const ch of a.replace(/^-/, '')) { if ('cxt'.includes(ch)) mode = ch; if (ch === 'z') z = true; if (ch === 'v') v = true; if (ch === 'f') file = args[++i]; } continue; }
      if (/^-[cxtzvfjp]+$/.test(a)) { for (const ch of a.slice(1)) { if ('cxt'.includes(ch)) mode = ch; if (ch === 'z') z = true; if (ch === 'v') v = true; if (ch === 'f') file = args[++i]; } continue; }
      paths.push(a);
    }
    if (!mode || !file) return fail('tar: usage:  tar -czf archive.tar.gz FOLDER   ·   tar -tzf archive.tar.gz   ·   tar -xzf archive.tar.gz -C /dest');
    const fabs = norm(file);
    if (mode === 'c') {
      if (!paths.length) return fail('tar: Cowardly refusing to create an empty archive');
      const entries = []; let total = 0; const msgs = [];
      for (const p of paths) {
        const abs = norm(p); const { n } = lookup(abs, ctx.sudo); if (!n) return fail(`tar: ${p}: Cannot stat: No such file or directory`);
        const rel0 = p.startsWith('/') ? p.replace(/^\/+/, '') : p.replace(/\/+$/, '');
        if (p.startsWith('/') && !msgs.length) msgs.push("tar: Removing leading `/' from member names");
        const walk = (node, rel) => {
          if (node.type === 'dir') { if (!can(node, 'r', ctx.sudo)) { msgs.push(`tar: ${rel}: Cannot open: Permission denied`); return; } entries.push({ path: rel + '/', node: { type: 'dir', perm: node.perm, owner: node.owner } }); for (const k of Object.keys(node.children).sort()) walk(node.children[k], rel + '/' + k); }
          else { if (node.type === 'file' && !can(node, 'r', ctx.sudo)) { msgs.push(`tar: ${rel}: Cannot open: Permission denied`); return; } entries.push({ path: rel, node: clone(node) }); total += size(node); }
        };
        walk(n, rel0);
      }
      const w = writeFile(fabs, '', false, ctx.sudo); if (w.err) return fail(`tar: ${file}: Cannot open: ${w.err}`);
      const an = getNode(fabs); an.size = Math.max(512, Math.round(total * (z ? 0.15 : 1.02))); an.ftype = z ? 'gzip compressed data, from Unix' : 'POSIX tar archive (GNU)'; an.tar = entries;
      return ok(v ? entries.map(e => e.path).join('\n') : '', { err: msgs.join('\n') || undefined });
    }
    const { n } = lookup(fabs, ctx.sudo);
    if (!n) return fail(`tar: ${file}: Cannot open: No such file or directory`);
    if (!n.tar) return fail('tar: This does not look like a tar archive');
    if (mode === 't') return ok(n.tar.map(e => e.path).join('\n'));
    const base = dir ? norm(dir) : S.cwd; const bn = getNode(base);
    if (!bn) return fail(`tar: ${dir}: Cannot open: No such file or directory`);
    for (const e of n.tar) {
      const abs = normAbs(base + '/' + e.path);
      const gm = guardPath(abs); if (gm) return ok('', { tip: gm });
      const [par, nm] = split(abs); let pn = getNode(par);
      if (!pn) { put(S.fs, abs + '/x', D()); pn = getNode(par); delete getNode(abs).children.x; }
      if (!can(pn, 'w', ctx.sudo)) return fail(`tar: ${e.path}: Cannot open: Permission denied`, 2, { tip: `Try:  sudo tar ${aj(args)}` });
      if (e.node.type === 'dir') { if (!pn.children[nm]) pn.children[nm] = D({}, { perm: e.node.perm, owner: e.node.owner }); }
      else pn.children[nm] = clone(e.node);
    }
    return ok(v ? n.tar.map(e => e.path).join('\n') : '');
  },
  bash(args, ctx) {
    if (!args.length) return ok('', { note: "You're already in a bash shell. 🙂" });
    const p = args[0]; const { n } = lookup(norm(p), ctx.sudo);
    if (!n) return fail(`bash: ${p}: No such file or directory`, 127);
    if (n.type === 'dir') return fail(`bash: ${p}: Is a directory`, 126);
    return runScript(n, Object.assign({}, ctx, { viaBash: true }));
  },

  /* ---------- services ---------- */
  systemctl(args, ctx) {
    const words = args.filter(a => !a.startsWith('-'));
    const act = words[0]; const svc = (words[1] || '').replace(/\.service$/, ''); const s = S.services[svc];
    if (args.includes('--failed') || act === 'list-units' && args.includes('--failed')) {
      const f = Object.entries(S.services).filter(([, v]) => v.failed);
      return ok(f.length ? '  UNIT' + ' '.repeat(16) + 'LOAD   ACTIVE SUB    DESCRIPTION\n' + f.map(([k, v]) => `● ${(k + '.service').padEnd(20)} loaded failed failed ${v.desc}`).join('\n') + `\n\n${f.length} loaded units listed.` : '  UNIT LOAD ACTIVE SUB DESCRIPTION\n\n0 loaded units listed.');
    }
    if (!act || act === 'list-units') {
      const rows = Object.entries(S.services).map(([k, v]) => `${(k + '.service').padEnd(24)} loaded ${v.active ? 'active   running' : v.failed ? 'failed   failed ' : 'inactive dead   '} ${v.desc}`);
      return ok('UNIT                     LOAD   ACTIVE   SUB     DESCRIPTION\n' + rows.join('\n'));
    }
    if (act === 'daemon-reload') return ctx.sudo ? ok('') : needRoot('systemctl daemon-reload', 'systemctl daemon-reload');
    if (act === 'status') { if (!svc) return CMDS.systemctl([], ctx); if (!s) return fail(`Unit ${svc}.service could not be found.`, 4); return statusOut(svc, s, ctx); }
    if (act === 'is-active') { if (!s || !s.active) return { out: s && s.failed ? 'failed' : 'inactive', code: 3 }; return ok('active'); }
    if (act === 'is-enabled') { if (!s) return fail(`Failed to get unit file state for ${svc}.service: No such file or directory`); return ok(s.enabled ? 'enabled' : 'disabled'); }
    if (act === 'is-failed') { return s && s.failed ? ok('failed') : { out: s && s.active ? 'active' : 'inactive', code: 1 }; }
    if (['start', 'stop', 'restart', 'reload', 'enable', 'disable', 'reset-failed'].includes(act)) {
      if (!svc) return fail('Too few arguments.');
      if (!s) return fail(`Failed to ${act} ${svc}.service: Unit ${svc}.service not found.`, 5);
      if (!ctx.sudo) return fail(`Failed to ${act} ${svc}.service: Access denied`, 1, { tip: `Managing services needs root. Put sudo in front:  sudo systemctl ${aj(args)}` });
      if (svc === 'sshd' && (act === 'stop' || act === 'disable')) return fail('🛑 Blocked: stopping sshd on a remote server is how you lock yourself out!');
      if (act === 'reset-failed') { s.failed = false; return ok(''); }
      const now = args.includes('--now');
      if (act === 'enable' || act === 'disable') {
        s.enabled = act === 'enable';
        const msg = act === 'enable' ? `Created symlink /etc/systemd/system/multi-user.target.wants/${svc}.service → /usr/lib/systemd/system/${svc}.service.` : `Removed "/etc/systemd/system/multi-user.target.wants/${svc}.service".`;
        if (now) { if (act === 'enable') { const e = s.active ? null : startService(svc); if (e) return fail(e, 1, { out: msg }); } else stopService(svc); }
        return ok(msg);
      }
      if (act === 'stop') { stopService(svc); return ok('', { note: NO_OUT }); }
      if (act === 'reload' && !s.active) return fail(`Job for ${svc}.service invalid.`);
      if (act === 'restart' || act === 'reload') stopService(svc);
      const e = s.active ? null : startService(svc);
      if (e) return fail(e);
      return ok('', { note: NO_OUT });
    }
    return fail(`Unknown command verb ${act}.`);
  },
  service(args, ctx) { if (args.length < 2) return fail('Usage: service NAME start|stop|status'); return CMDS.systemctl([args[1], args[0]], ctx); },
  journalctl(args) {
    let unit = null, n = null, grepP = null;
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a.startsWith('--unit=')) unit = a.slice(7);
      else if (/^-[a-zA-Z]*u$/.test(a)) unit = args[++i] || '';
      else if (/^-u.+/.test(a)) unit = a.slice(2);
      else if (a === '-n') n = parseInt(args[++i]);
      else if (/^-n\d+$/.test(a)) n = parseInt(a.slice(2));
      else if (a === '-g' || a === '--grep') grepP = args[++i];
      else if (a === '-p') i++;
    }
    let lines;
    if (unit != null) { unit = unit.replace(/\.service$/, ''); lines = S.journal[unit]; if (!lines || !lines.length) return ok('-- No entries --'); }
    else lines = [...(S.journal._sys || []), ...Object.entries(S.journal).filter(([k]) => k !== '_sys').flatMap(([, v]) => v)].sort();
    if (grepP) { const re = new RegExp(grepP, 'i'); lines = lines.filter(l => re.test(l)); }
    if (n) lines = lines.slice(-n);
    return ok(lines.join('\n'));
  },
  nginx(args, ctx) {
    if (args.includes('-v') || args.includes('-V')) return { out: '', err: 'nginx version: nginx/1.20.1', code: 0 };
    if (args.includes('-t') || args.includes('-T')) {
      if (!ctx.sudo) return fail('nginx: [alert] could not open error log file: open() "/var/log/nginx/error.log" failed (13: Permission denied)', 1, { tip: 'Testing the nginx config needs root:  sudo nginx -t' });
      const e = nginxTest();
      if (e) return fail(`${e}\nnginx: configuration file /etc/nginx/nginx.conf test failed`);
      return { out: '', err: 'nginx: the configuration file /etc/nginx/nginx.conf syntax is ok\nnginx: configuration file /etc/nginx/nginx.conf test is successful', code: 0, cls: 'ok', errCls: 'ok' };
    }
    if (args[0] === '-s') { if (!ctx.sudo) return needRoot('nginx', 'nginx -s reload'); const s0 = S.services.nginx; if (!s0 || !s0.active) return fail('nginx: [error] invalid PID number "" in "/run/nginx.pid"'); const e = nginxTest(); if (e) return fail(e); return ok(''); }
    return fail('Use systemctl to run nginx as a service.  Test config with: sudo nginx -t');
  },
  curl(args) {
    const url = args.find(a => !a.startsWith('-')); if (!url) return fail("curl: try 'curl localhost'");
    const m = url.match(/^(?:https?:\/\/)?([^/:]+)(?::(\d+))?(\/.*)?$/); if (!m) return fail('curl: (3) URL using bad/illegal format');
    const host = m[1], port = +(m[2] || 80), path = m[3] || '/';
    const ip = resolveHost(host);
    if (!ip) return fail(`curl: (6) Could not resolve host: ${host}`, 6, { note: 'Production servers here have no internet access. Try: curl localhost' });
    const local = ip.startsWith('127.') || ip === S.ip;
    if (!local) { const r = routeFor(ip); if (!r || !linkOK(r.dev)) return fail(`curl: (7) Failed to connect to ${host} port ${port}: No route to host`, 7); return fail(`curl: (28) Connection timed out after 5001 milliseconds`, 28); }
    const L = S.listen.find(l => l.port === port && l.proto === 'tcp');
    if (!L) return fail(`curl: (7) Failed to connect to ${host} port ${port} after 0 ms: Connection refused`, 7);
    const head = args.includes('-I') || args.includes('--head');
    const s0 = S.services.nginx;
    if (s0 && s0.active && L.pid === s0.pid) {
      const conf = g.read('/etc/nginx/nginx.conf') || ''; const rm = conf.match(/^\s*root\s+([^;]+);/m); const root = rm ? rm[1].trim() : '/usr/share/nginx/html';
      const fpath = normAbs(root + (path.endsWith('/') ? path + 'index.html' : path));
      const n = getNode(fpath);
      let code = 200, body;
      if (!n || n.type !== 'file') { code = 404; body = '<html><head><title>404 Not Found</title></head><body><center><h1>404 Not Found</h1></center><hr><center>nginx/1.20.1</center></body></html>'; }
      else if (S.selinux === 'Enforcing' && ctxOf(fpath, n) !== 'httpd_sys_content_t') {
        code = 403; body = '<html><head><title>403 Forbidden</title></head><body><center><h1>403 Forbidden</h1></center><hr><center>nginx/1.20.1</center></body></html>';
        if (!S.flags.avcLogged) { S.flags.avcLogged = true; const a = getNode('/var/log/audit/audit.log'); const line = `type=AVC msg=audit(1734141600.218:812): avc:  denied  { read } for  pid=${s0.pid + 1} comm="nginx" name="${split(fpath)[1]}" scontext=system_u:system_r:httpd_t:s0 tcontext=unconfined_u:object_r:${ctxOf(fpath, n)}:s0 tclass=file permissive=0\n`; if (a) { a.content += line; a.size = a.content.length; } }
      } else body = n.content.replace(/\n$/, '');
      const status = { 200: '200 OK', 403: '403 Forbidden', 404: '404 Not Found' }[code];
      return head ? ok(`HTTP/1.1 ${status}\nServer: nginx/1.20.1\nContent-Type: text/html\nConnection: keep-alive`) : ok(body);
    }
    const p = S.procs.find(x => x.pid === L.pid);
    return ok(head ? `HTTP/1.0 200 OK\nServer: ${p && /python/.test(p.cmd) ? 'SimpleHTTP/0.6 Python/3.9.18' : 'unknown'}` : `<!DOCTYPE HTML>\n<html><head><title>Directory listing for /</title></head><body><h1>Directory listing for /</h1><hr><ul><li>test.txt</li></ul></body></html>`);
  },
  crontab(args, ctx) {
    let user = USER; const a = args.slice(); const ui = a.indexOf('-u'); if (ui >= 0) { user = a[ui + 1]; a.splice(ui, 2); }
    if (user !== USER && !ctx.sudo) return fail(`must be privileged to use -u`, 1, { tip: `Try:  sudo crontab -l -u ${user}` });
    if (ctx.sudo && ui < 0) user = 'root';
    const jobs = S.cron[user] || [];
    if (a.includes('-l')) return jobs.length ? ok(jobs.join('\n')) : fail(`no crontab for ${user}`);
    if (a.includes('-r')) { S.cron[user] = []; return ok(''); }
    if (a.includes('-e')) return fail('crontab -e opens a text editor, which this demo does not have.', 1, { tip: 'Pro trick without an editor:  crontab -l | grep -v PATTERN | crontab -' });
    const src = a[0];
    if (src === '-') { if (ctx.stdin == null) return fail('crontab: nothing to read from standard input'); S.cron[user] = ctx.stdin.split('\n').filter(l => l.trim()); return ok(''); }
    if (src) { const r = readText(src, ctx, 'crontab'); if (r.err) return fail(r.err); S.cron[user] = r.text.split('\n').filter(l => l.trim()); return ok(''); }
    return fail('usage: crontab -l | -r | -e | FILE | -');
  },

  /* ---------- processes ---------- */
  ps(args, ctx) {
    const full = args.some(a => /^(-?a?ux|aux|-e|-ef|-A|ax|-aux)$/.test(a));
    let list = (full ? S.procs : S.procs.filter(p => p.user === USER)).slice();
    list.push({ pid: 9314, user: ctx.sudo ? 'root' : USER, cpu: 0, mem: 0, cmd: 'ps ' + aj(args), start: clockStr().slice(0, 5) });
    const sa = args.find(a => a.startsWith('--sort'));
    if (sa && /mem/.test(sa)) list.sort((a, b) => b.mem - a.mem); else if (sa && /cpu/.test(sa)) list.sort((a, b) => b.cpu - a.cpu); else list.sort((a, b) => a.pid - b.pid);
    const T = ['USER         PID %CPU %MEM STAT START   COMMAND', ...list.map(p => `${p.user.padEnd(8)}${String(p.pid).padStart(8)} ${p.cpu.toFixed(1).padStart(4)} ${p.mem.toFixed(1).padStart(4)} ${(p.stat || (p.cpu > 50 ? 'R' : 'S')).padEnd(4)} ${(p.start || 'Nov03').padEnd(7)} ${p.cmd}`)];
    const r = ok(T.join('\n'));
    if (!ctx.piped) r.html = T.map((l, i) => (i > 0 && (list[i - 1].cpu > 50 || list[i - 1].mem > 40)) ? `<span class="c-hot">${esc(l)}</span>` : esc(l)).join('\n');
    return r;
  },
  top(args, ctx) {
    const hot = S.procs.some(p => p.cpu > 50);
    const memSort = args.includes('-o') && /MEM/i.test(aj(args));
    const list = S.procs.slice().sort((a, b) => memSort ? b.mem - a.mem : (b.cpu - a.cpu || b.mem - a.mem || a.pid - b.pid)).slice(0, 10);
    const T = [
      `top - ${clockStr()} up ${S.uptimeDays} days,  2:11,  1 user,  load average: ${loadAvg()}`,
      `Tasks: ${S.procs.length + 131} total,   ${hot ? 2 : 1} running, ${S.procs.length + 130 - (hot ? 1 : 0)} sleeping,   0 stopped,   0 zombie`,
      `%Cpu(s): ${hot ? '99.6 us,  0.3 sy,  0.0 ni,  0.1 id' : ' 1.1 us,  0.4 sy,  0.0 ni, 98.5 id'},  0.0 wa,  0.0 hi`,
      'MiB Mem :  15872.0 total,   ' + (S.procs.some(p => p.mem > 40) ? '  312.4 free,  15120.7 used,    439.0 buff/cache' : ' 9120.4 free,   4210.7 used,   2541.0 buff/cache'),
      '',
      '    PID USER      %CPU  %MEM  COMMAND',
      ...list.map(p => `${String(p.pid).padStart(7)} ${p.user.padEnd(8)} ${p.cpu.toFixed(1).padStart(5)} ${p.mem.toFixed(1).padStart(5)}  ${pname(p)}`)
    ];
    const r = ok(T.join('\n'), { note: 'Snapshot view. In a real terminal top refreshes live — press q to quit. (Shift+M sorts by memory.)' });
    if (!ctx.piped) r.html = T.map((l, i) => (i >= 6 && (list[i - 6].cpu > 50 || list[i - 6].mem > 40)) ? `<span class="c-hot">${esc(l)}</span>` : esc(l)).join('\n');
    return r;
  },
  kill(args, ctx) {
    let sig = '15'; const pids = [];
    for (const a of args) {
      if (a === '-l') return ok(' 1) SIGHUP    2) SIGINT    3) SIGQUIT   9) SIGKILL  15) SIGTERM  18) SIGCONT  19) SIGSTOP');
      if (/^-(\d+|[A-Z]+)$/.test(a)) sig = a.slice(1);
      else if (/^\d+$/.test(a)) pids.push(+a);
      else return fail(`bash: kill: ${a}: arguments must be process or job IDs`, 1, { note: 'kill needs a PID number. Find it with top or ps aux.' });
    }
    if (!pids.length) return fail('kill: usage: kill [-signal] PID', 2, { note: 'Example: kill 1234  (find the PID with top or ps aux)' });
    return killPids(pids, sig, ctx);
  },
  pkill(args, ctx) {
    const sigA = args.find(a => /^-(\d+|[A-Z]+)$/.test(a)); const name = args.find(a => !a.startsWith('-'));
    if (!name) return fail('pkill: no matching criteria specified');
    const pids = S.procs.filter(p => pname(p).includes(name) || (args.includes('-f') && p.cmd.includes(name))).map(p => p.pid);
    if (!pids.length) return { out: '', code: 1 };
    return killPids(pids, sigA ? sigA.slice(1) : '15', ctx, true);
  },
  lsof(args, ctx) {
    const hdr = 'COMMAND     PID   USER   FD   TYPE  DEVICE SIZE/OFF NODE NAME';
    const pr = pid => S.procs.find(p => p.pid === pid) || { user: '?', cmd: '?' };
    const ii = args.indexOf('-i');
    if (ii >= 0) {
      const spec = args[ii + 1] || ''; const pm = spec.match(/:(\d+)/); const port = pm ? +pm[1] : null;
      let L = S.listen.filter(l => port == null || l.port === port);
      if (!ctx.sudo) L = L.filter(l => pr(l.pid).user === USER);
      if (!L.length) return { out: '', code: 1, tip: ctx.sudo ? undefined : 'Without sudo, lsof only shows YOUR processes. Try:  sudo lsof ' + aj(args) };
      return ok([hdr, ...L.map(l => `${pname(pr(l.pid)).slice(0, 9).padEnd(9)} ${String(l.pid).padStart(6)} ${pr(l.pid).user.padEnd(6)}    3u  IPv4  ${30000 + l.port}      0t0  ${l.proto.toUpperCase()} *:${l.port} (LISTEN)`)].join('\n'));
    }
    const p = args.find(a => !a.startsWith('-'));
    if (p) {
      const abs = norm(p); const L = S.openFiles.filter(o => o.path === abs && S.procs.some(x => x.pid === o.pid));
      if (!L.length) return { out: '', code: 1 };
      if (!ctx.sudo && L.some(o => pr(o.pid).user !== USER)) return { out: '', code: 1, tip: 'Other users\' open files are hidden without sudo. Try:  sudo lsof ' + p };
      return ok([hdr, ...L.map(o => `${pname(pr(o.pid)).slice(0, 9).padEnd(9)} ${String(o.pid).padStart(6)} ${pr(o.pid).user.padEnd(6)}    4w   REG   253,0 ${String(size(getNode(abs))).padStart(8)} 4211 ${abs}`)].join('\n'));
    }
    return fail('lsof: in this demo use  lsof -i :PORT  or  lsof FILE');
  },

  /* ---------- users ---------- */
  id(args, ctx) {
    const u = args.find(a => !a.startsWith('-')) || (ctx.sudo ? 'root' : USER);
    const pl = (g.read('/etc/passwd') || '').split('\n').find(l => l.startsWith(u + ':'));
    if (!pl) return fail(`id: '${u}': no such user`);
    const [, , uid, gid] = pl.split(':');
    const groups = (g.read('/etc/group') || '').split('\n').filter(Boolean).map(l => l.split(':')).filter(x => x[2] === gid || (x[3] || '').split(',').includes(u));
    const pg = groups.find(x => x[2] === gid) || [u, '', gid];
    return ok(`uid=${uid}(${u}) gid=${gid}(${pg[0]}) groups=${groups.map(x => `${x[2]}(${x[0]})`).join(',')}`);
  },
  groups(args, ctx) { const r = CMDS.id(args, ctx); if (r.err) return r; const u = args[0] || USER; return ok(`${args[0] ? u + ' : ' : ''}${r.out.replace(/.*groups=/, '').split(',').map(x => x.replace(/^\d+\((.*)\)$/, '$1')).join(' ')}`); },
  useradd(args, ctx) {
    if (!ctx.sudo) return needRoot('useradd', 'useradd ' + aj(args));
    let m = false, groups = [], comment = ''; let name = null;
    for (let i = 0; i < args.length; i++) { const a = args[i]; if (a === '-m') m = true; else if (a === '-G') groups = (args[++i] || '').split(','); else if (a === '-c') comment = args[++i] || ''; else if (a === '-s' || a === '-u' || a === '-g') i++; else if (!a.startsWith('-')) name = a; }
    if (!name) return fail('useradd: missing user name');
    if (g.userExists(name)) return fail(`useradd: user '${name}' already exists`, 9);
    const pw = getNode('/etc/passwd'), gr = getNode('/etc/group');
    const uid = 1002 + (pw.content.match(/:x:10\d\d:/g) || []).length;
    pw.content += `${name}:x:${uid}:${uid}:${comment}:/home/${name}:/bin/bash\n`; pw.size = pw.content.length;
    gr.content += `${name}:x:${uid}:\n`;
    for (const gname of groups.filter(Boolean)) { const r = addToGroup(gname, name); if (r) return fail(r); }
    gr.size = gr.content.length;
    put(S.fs, '/home/' + name, D({}, { owner: name, perm: 'drwx------' }));
    return ok('');
  },
  usermod(args, ctx) {
    if (!ctx.sudo) return needRoot('usermod', 'usermod ' + aj(args));
    let groups = null; let name = null;
    for (let i = 0; i < args.length; i++) { const a = args[i]; if (a === '-aG' || a === '-G' || a === '-a') { if (a !== '-a') groups = (args[++i] || '').split(','); } else if (!a.startsWith('-')) name = a; }
    if (!name || !groups) return fail('usage: usermod -aG GROUP USER');
    if (!g.userExists(name)) return fail(`usermod: user '${name}' does not exist`, 6);
    for (const gname of groups) { const r = addToGroup(gname, name); if (r) return fail(r); }
    return ok('');
  },
  passwd(args, ctx) {
    const u = args.find(a => !a.startsWith('-')) || USER;
    if (u !== USER && !ctx.sudo) return fail('passwd: Only root can specify a user name.', 1, { tip: `Try:  sudo passwd ${u}` });
    if (!g.userExists(u)) return fail(`passwd: user '${u}' does not exist`);
    S.passwords[u] = true;
    return ok(`Changing password for user ${u}.\nNew password: ●●●●●●●●●●\nRetype new password: ●●●●●●●●●●\npasswd: all authentication tokens updated successfully.`, { note: '(Passwords are auto-typed in this demo.)' });
  },
  last(args) {
    let L = S.last.slice(); if (args.includes('reboot')) L = L.filter(l => l.startsWith('reboot'));
    const n = args.find(a => /^-?\d+$/.test(a) || a === '-n'); if (n) { const k = n === '-n' ? +args[args.indexOf('-n') + 1] : Math.abs(+n); L = L.slice(0, k); }
    return ok(L.join('\n') + '\n\nwtmp begins Tue Nov  3 01:02:11 2026');
  },
  who() { return ok(`tech     pts/0        2026-12-14 02:58 (10.20.9.40)`); },
  w() { return ok(` ${clockStr()} up ${S.uptimeDays} days,  1 user,  load average: ${loadAvg()}\nUSER     TTY      FROM             LOGIN@   IDLE   JCPU   PCPU WHAT\ntech     pts/0    10.20.9.40       02:58    0.00s  0.04s  0.00s w`); },
  getent(args) {
    const [db, key] = args;
    if (db === 'hosts') { if (!key) return ok((g.read('/etc/hosts') || '').trim()); const ip = resolveHost(key); return ip ? ok(`${ip.padEnd(15)} ${key}`) : { out: '', code: 2 }; }
    if (db === 'passwd' || db === 'group') { const lines = (g.read('/etc/' + db) || '').split('\n').filter(Boolean); const f = key ? lines.filter(l => l.startsWith(key + ':')) : lines; return f.length ? ok(f.join('\n')) : { out: '', code: 2 }; }
    return fail('getent: use getent hosts NAME | passwd USER | group NAME');
  },

  /* ---------- network ---------- */
  ip(args, ctx) {
    const brief = args.includes('-br') || args.includes('-brief'); const a = args.filter(x => !x.startsWith('-'));
    const obj = a[0] || ''; const sub = a[1];
    const links = Object.entries(S.net.links);
    const state = L => L.up ? (L.carrier ? 'UP' : 'DOWN') : 'DOWN';
    const flags = (n, L) => n === 'lo' ? '<LOOPBACK,UP,LOWER_UP>' : `<BROADCAST,MULTICAST${L.up ? ',UP' : ''}${L.up && L.carrier ? ',LOWER_UP' : ''}${L.up && !L.carrier ? ',NO-CARRIER' : ''}>`;
    if (/^a(d(dr?)?)?$/.test(obj) || obj === 'address') {
      if (brief) return ok(links.map(([n, L]) => `${n.padEnd(16)} ${(n === 'lo' ? 'UNKNOWN' : state(L)).padEnd(14)} ${L.ip || ''}`).join('\n'));
      return ok(links.map(([n, L], i) => `${i + 1}: ${n}: ${flags(n, L)} mtu ${L.mtu || 1500} state ${n === 'lo' ? 'UNKNOWN' : state(L)}\n    link/${n === 'lo' ? 'loopback' : 'ether'} ${L.mac} brd ff:ff:ff:ff:ff:ff${L.ip ? `\n    inet ${L.ip} scope ${n === 'lo' ? 'host' : 'global'} ${n}` : ''}`).join('\n'));
    }
    if (/^l(i(nk?)?)?$/.test(obj)) {
      if (sub === 'set') {
        const dev = a[2], st = a[3]; const L = S.net.links[dev];
        if (!L) return fail(`Cannot find device "${dev}"`);
        if (!ctx.sudo) return fail('RTNETLINK answers: Operation not permitted', 2, { tip: `Changing interfaces needs root:  sudo ip link set ${dev} ${st || 'up'}` });
        if (st === 'up') L.up = true; else if (st === 'down') { if (dev === 'ens1f0') return fail('🛑 Blocked: ens1f0 carries your SSH session — taking it down would disconnect you!'); L.up = false; }
        else return fail('usage: ip link set DEV up|down');
        return ok('');
      }
      if (brief) return ok(links.map(([n, L]) => `${n.padEnd(16)} ${(n === 'lo' ? 'UNKNOWN' : state(L)).padEnd(14)} ${L.mac} ${flags(n, L)}`).join('\n'));
      return ok(links.map(([n, L], i) => `${i + 1}: ${n}: ${flags(n, L)} mtu ${L.mtu || 1500} state ${n === 'lo' ? 'UNKNOWN' : state(L)} mode DEFAULT\n    link/${n === 'lo' ? 'loopback' : 'ether'} ${L.mac} brd ff:ff:ff:ff:ff:ff`).join('\n'));
    }
    if (/^r(o(u(te?)?)?)?$/.test(obj)) {
      if (sub === 'add' || sub === 'del') {
        if (!ctx.sudo) return fail('RTNETLINK answers: Operation not permitted', 2, { tip: `Changing routes needs root:  sudo ip route ${a.slice(1).join(' ')}` });
        const dst = a[2]; const vi = a.indexOf('via'); const di = a.indexOf('dev');
        const via = vi > 0 ? a[vi + 1] : null; const dev = di > 0 ? a[di + 1] : null;
        if (sub === 'del') { const before = S.net.routes.length; S.net.routes = S.net.routes.filter(r => r.dst !== dst); return before === S.net.routes.length ? fail('RTNETLINK answers: No such process') : ok(''); }
        if (S.net.routes.some(r => r.dst === dst)) return fail('RTNETLINK answers: File exists');
        if (!via && !dev) return fail('usage: ip route add default via GATEWAY dev IFACE');
        if (via) { const direct = S.net.routes.find(r => r.dst !== 'default' && inSubnet(via, r.dst)); if (!direct) return fail('Error: Nexthop has invalid gateway.'); S.net.routes.unshift({ dst, via, dev: dev || direct.dev }); }
        else S.net.routes.push({ dst, dev });
        return ok('');
      }
      return ok(S.net.routes.map(r => r.dst === 'default' ? `default via ${r.via} dev ${r.dev} proto static metric 100` : `${r.dst} dev ${r.dev} proto kernel scope link${r.src ? ' src ' + r.src : ''} metric 100`).join('\n'));
    }
    if (!obj) return fail('Usage: ip a | ip -br a | ip link | ip route');
    return fail(`Object "${obj}" is unknown, try "ip help".`);
  },
  ifconfig() { return ok('', { note: 'ifconfig is old and not installed on RHEL 9. Use: ip a' }); },
  ethtool(args) {
    const sw = args.find(a => a.startsWith('-')); const dev = args.find(a => !a.startsWith('-'));
    const L = S.net.links[dev]; if (!dev || !L) return fail(`netlink error: no device matches name: ${dev || '(none)'}`, 1, { tip: 'See interface names with: ip -br link' });
    if (sw === '-S') return ok(`NIC statistics:\n     rx_packets: ${L.up ? 918273645 : 0}\n     tx_packets: ${L.up ? 811726354 : 0}\n     rx_crc_errors: ${L.crc || 0}\n     rx_missed_errors: 0\n     tx_errors: 0`);
    if (sw === '-i') return ok(`driver: ixgbe\nversion: 5.14.0-427\nfirmware-version: 0x800012a5\nbus-info: 0000:3b:00.${dev.endsWith('1') ? 1 : 0}`);
    const up = L.up && L.carrier;
    return ok(`Settings for ${dev}:\n\tSupported link modes:   1000baseT/Full\n\t                        10000baseT/Full\n\t                        25000baseCR/Full\n\tSpeed: ${up ? (L.speed || 25000) + 'Mb/s' : 'Unknown!'}\n\tDuplex: ${up ? 'Full' : 'Unknown! (255)'}\n\tPort: Direct Attach Copper\n\tAuto-negotiation: on\n\tLink detected: ${up ? 'yes' : 'no'}`);
  },
  ping(args) {
    const h = args.filter(a => !a.startsWith('-') && !/^\d+$/.test(a))[0]; if (!h) return fail('ping: usage error: Destination address required');
    const ip = resolveHost(h);
    if (!ip) return fail(`ping: ${h}: Name or service not known`, 2, { note: /\./.test(h) && !/\d$/.test(h) ? 'No DNS for the internet here. Local names come from /etc/hosts (try: getent hosts NAME).' : undefined });
    const r = routeFor(ip);
    if (!r) return fail('ping: connect: Network is unreachable', 2);
    const reachable = r.dev === 'lo' || (linkOK(r.dev) && (r.direct || ip.startsWith('10.20.')));
    const head = `PING ${h}${h !== ip ? ` (${ip})` : ''} 56(84) bytes of data.`;
    if (!reachable) return { out: `${head}\nFrom ${S.ip} icmp_seq=1 Destination Host Unreachable\nFrom ${S.ip} icmp_seq=2 Destination Host Unreachable\n\n--- ${h} ping statistics ---\n3 packets transmitted, 0 received, +2 errors, 100% packet loss`, code: 1 };
    const t = () => (0.15 + Math.random() * 0.2).toFixed(3);
    return ok(`${head}\n64 bytes from ${ip}: icmp_seq=1 ttl=64 time=${t()} ms\n64 bytes from ${ip}: icmp_seq=2 ttl=64 time=${t()} ms\n64 bytes from ${ip}: icmp_seq=3 ttl=64 time=${t()} ms\n\n--- ${h} ping statistics ---\n3 packets transmitted, 3 received, 0% packet loss`);
  },
  ss(args, ctx) {
    const showP = args.some(a => /p/.test(a) && a.startsWith('-'));
    const pr = pid => S.procs.find(p => p.pid === pid);
    const T = ['Netid  State   Recv-Q  Send-Q   Local Address:Port    Peer Address:Port  Process'];
    let hidden = false;
    for (const l of S.listen.slice().sort((a, b) => a.port - b.port)) {
      const p = pr(l.pid); let proc = '';
      if (showP && p) { if (ctx.sudo || p.user === USER) proc = `users:(("${pname(p)}",pid=${l.pid},fd=3))`; else hidden = true; }
      T.push(`${l.proto.padEnd(6)} ${(l.proto === 'udp' ? 'UNCONN' : 'LISTEN').padEnd(7)} 0       ${l.proto === 'udp' ? '0  ' : '511'}    ${(l.addr + ':' + l.port).padStart(16)}   ${'0.0.0.0:*'.padStart(16)}  ${proc}`);
    }
    return ok(T.join('\n'), { tip: showP && hidden ? "Process names of other users' sockets are hidden. Run it with sudo to see them." : undefined });
  },
  netstat(args, ctx) { return Object.assign(CMDS.ss(args, ctx), { note: 'netstat is deprecated on RHEL 9 — this is the output of ss.' }); },
  nslookup(args) { return fail(`;; connection timed out; no servers could be reached`, 1, { note: 'The DNS server is down tonight. This site uses /etc/hosts for local names — try: getent hosts ' + (args[0] || 'NAME') }); },
  ssh(args, ctx) {
    let key = HOME + '/.ssh/id_rsa'; const ii = args.indexOf('-i'); if (ii >= 0) key = norm(args[ii + 1]);
    const tgt = args.filter((a, i) => !a.startsWith('-') && (ii < 0 || i !== ii + 1))[0];
    if (!tgt) return fail('usage: ssh [-i identity_file] [user@]hostname');
    const host = tgt.split('@').pop(); const ip = resolveHost(host);
    if (!ip) return fail(`ssh: Could not resolve hostname ${host}: Name or service not known`, 255);
    const k = getNode(key);
    if (k && k.type === 'file') {
      const tooOpen = k.perm.slice(4) !== '------';
      if (tooOpen) {
        const oct = (k.perm.slice(1).match(/.../g) || []).map(t => (t[0] !== '-' ? 4 : 0) + (t[1] !== '-' ? 2 : 0) + (t[2] !== '-' ? 1 : 0)).join('');
        return fail(`@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@\n@         WARNING: UNPROTECTED PRIVATE KEY FILE!          @\n@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@\nPermissions 0${oct} for '${key.replace(HOME, '~')}' are too open.\nIt is required that your private key files are NOT accessible by others.\nThis private key will be ignored.\nLoad key "${key.replace(HOME, '~')}": bad permissions\n${tgt}: Permission denied (publickey).`, 255);
      }
      S.flags.sshOk = true;
      return ok(`Last login: Mon Dec 14 01:12:09 2026 from ${S.ip}\n[${tgt.split('@')[0] === host ? USER : tgt.split('@')[0]}@${host} ~]$ exit\nlogout\nConnection to ${host} closed.`, { note: '(Remote sessions are simulated — you stay on this server.)' });
    }
    return fail(`${tgt}: Permission denied (publickey,gssapi-keyex,gssapi-with-mic).`, 255);
  },
  'firewall-cmd'(args, ctx) {
    const fw = S.fw; const sv = S.services.firewalld;
    if (args.includes('--state')) return sv && sv.active ? ok('running') : fail('not running', 252);
    if (!ctx.sudo) return fail('Authorization failed.\n    Make sure polkit agent is running or run the application as superuser.', 1, { tip: 'Try:  sudo firewall-cmd ' + aj(args) });
    const perm = args.includes('--permanent');
    if (args.includes('--reload')) { fw.runtime = fw.perm.slice(); fw.runtimePorts = (fw.permPorts || []).slice(); return ok('success'); }
    if (args.includes('--list-all') || args.includes('--list-services') || args.includes('--list-ports')) {
      const svcs = (perm ? fw.perm : fw.runtime).slice().sort(); const ports = (perm ? fw.permPorts : fw.runtimePorts) || [];
      if (args.includes('--list-services')) return ok(svcs.join(' '));
      if (args.includes('--list-ports')) return ok(ports.join(' '));
      return ok(`public (active)\n  target: default\n  interfaces: ens1f0 ens1f1\n  sources: \n  services: ${svcs.join(' ')}\n  ports: ${ports.join(' ')}\n  protocols: \n  forward: yes\n  masquerade: no`);
    }
    const as = args.find(a => a.startsWith('--add-service=')) || (args.includes('--add-service') ? '=' + args[args.indexOf('--add-service') + 1] : null);
    const rs = args.find(a => a.startsWith('--remove-service='));
    const ap = args.find(a => a.startsWith('--add-port='));
    if (as) { const name = as.split('=')[1]; const list = perm ? fw.perm : fw.runtime; if (list.includes(name)) return ok(`Warning: ALREADY_ENABLED: ${name}\nsuccess`); list.push(name); return ok('success'); }
    if (rs) { const name = rs.split('=')[1]; if (name === 'ssh') return fail('🛑 Blocked: removing ssh from the firewall would lock everyone out of this server!'); const k = perm ? 'perm' : 'runtime'; fw[k] = fw[k].filter(x => x !== name); return ok('success'); }
    if (ap) { const p = ap.split('=')[1]; const k = perm ? 'permPorts' : 'runtimePorts'; fw[k] = fw[k] || []; fw[k].push(p); return ok('success'); }
    return fail('usage: firewall-cmd --list-all | --add-service=NAME [--permanent] | --reload');
  },

  /* ---------- SELinux ---------- */
  getenforce() { return ok(S.selinux); },
  sestatus() { return ok(`SELinux status:                 enabled\nSELinuxfs mount:                /sys/fs/selinux\nLoaded policy name:             targeted\nCurrent mode:                   ${S.selinux.toLowerCase()}\nMode from config file:          enforcing\nPolicy MLS status:              enabled`); },
  setenforce(args, ctx) {
    if (!ctx.sudo) return needRoot('setenforce', 'setenforce ' + aj(args));
    if (args[0] === '0' || /^permissive$/i.test(args[0] || '')) return fail('🛑 Security team (on chat): "Turning SELinux off is NOT a fix — it removes protection for the whole server. Find the wrong label instead."', 1, { note: '(Blocked in this demo. In real audits, setenforce 0 on production is a finding.)' });
    S.selinux = 'Enforcing'; return ok('');
  },
  restorecon(args, ctx) {
    const rec = args.some(a => /^-\w*R/.test(a)), v = args.some(a => /^-\w*v/.test(a));
    const paths = args.filter(a => !a.startsWith('-'));
    if (!paths.length) return fail('usage: restorecon -Rv PATH');
    if (!ctx.sudo) return fail(`restorecon: Could not set context for ${paths[0]}: Operation not permitted`, 1, { tip: `Try:  sudo restorecon ${aj(args)}` });
    const out = [];
    for (const p of paths) {
      const abs = norm(p); const n = getNode(abs); if (!n) return fail(`restorecon: lstat(${p}) failed: No such file or directory`);
      const walk = (node, a) => { const want = defaultCtx(a); if (node.ctx && node.ctx !== want) { out.push(`Relabeled ${a} from unconfined_u:object_r:${node.ctx}:s0 to unconfined_u:object_r:${want}:s0`); } delete node.ctx; if (rec && node.children) for (const k of Object.keys(node.children)) walk(node.children[k], a + '/' + k); };
      walk(n, abs);
    }
    return ok(v ? out.join('\n') : '');
  },
  chcon() { return ok('', { note: 'chcon works but is temporary (a relabel undoes it). The proper fix is restorecon.' }); },

  /* ---------- disks & hardware ---------- */
  lsblk(args) {
    const mnt = dev => (S.mounts.find(m => m.dev === '/dev/' + dev) || {}).mnt || '';
    const T = ['NAME   MAJ:MIN RM   SIZE RO TYPE  MOUNTPOINTS'];
    S.disks.forEach((d, i) => {
      T.push(`${d.name.padEnd(6)} 8:${i * 16}      0 ${d.size.padStart(6)}  0 disk  ${mnt(d.name)}`);
      (d.parts || []).forEach((p, j, arr) => { T.push(`${(j === arr.length - 1 ? '└─' : '├─') + p.name}`.padEnd(6) + ` 8:${i * 16 + j + 1}      0 ${p.size.padStart(6)}  0 ${p.type || 'part'}  ${mnt(p.name) || (p.md ? '' : '')}`); if (p.md) T.push(`  └─${p.md.padEnd(4)} 9:0    0 ${p.size.padStart(6)}  0 raid1 ${mnt(p.md)}`); });
    });
    return ok(T.join('\n'));
  },
  mount(args, ctx) {
    const pos = args.filter(a => !a.startsWith('-'));
    if (!pos.length && !args.includes('-a')) return ok(S.mounts.map(m => `${m.dev} on ${m.mnt} type ${m.fstype} (rw,relatime,seclabel,attr2,inode64)`).join('\n') + '\nproc on /proc type proc (rw,nosuid,nodev,noexec,relatime)');
    if (!ctx.sudo) return fail('mount: only root can do that', 1, { tip: 'Try:  sudo mount ' + aj(args) });
    if (args.includes('-a')) {
      const lines = (g.read('/etc/fstab') || '').split('\n').filter(l => l.trim() && !l.trim().startsWith('#'));
      for (const l of lines) { const [dev, mntp] = l.trim().split(/\s+/); if (dev.startsWith('UUID=')) continue; if (S.mounts.some(m => m.mnt === mntp)) continue; const r = doMount(dev, mntp); if (r) return fail(r); }
      return ok('');
    }
    const r = doMount(pos[0], pos[1]); return r ? fail(r) : ok('');
  },
  umount(args, ctx) {
    if (!ctx.sudo) return fail('umount: only root can do that', 1, { tip: 'Try:  sudo umount ' + aj(args) });
    const t = args.find(a => !a.startsWith('-')); const m = S.mounts.find(x => x.mnt === norm(t) || x.dev === t);
    if (!m) return fail(`umount: ${t}: not mounted.`);
    if (m.mnt === '/' || m.mnt === '/boot') return fail(`umount: ${m.mnt}: target is busy.`);
    if (S.cwd === m.mnt || S.cwd.startsWith(m.mnt + '/')) return fail(`umount: ${m.mnt}: target is busy.`, 32, { tip: "You're standing inside it! cd out first." });
    const [par, nm] = split(m.mnt); const pn = getNode(par); S.devfs[m.dev] = pn.children[nm]; pn.children[nm] = S.hidden[m.mnt] || D(); S.mounts = S.mounts.filter(x => x !== m);
    return ok('');
  },
  ipmitool(args, ctx) {
    if (!ctx.sudo) return fail('Could not open device at /dev/ipmi0 or /dev/ipmi/0 or /dev/ipmidev/0: Permission denied', 1, { tip: 'Talking to the BMC needs root:  sudo ipmitool ' + aj(args) });
    const a = args.filter(x => !x.startsWith('-'));
    if (a[0] === 'sel') { if (a[1] === 'clear') return fail('🛑 Don\'t clear the SEL during an incident — the vendor will ask for it!'); if (a[1] === 'info') return ok(`SEL Information\nVersion          : 1.5 (v1.5, v2 compliant)\nEntries          : ${S.ipmi.sel.length}\nPercent Used     : ${Math.round(S.ipmi.sel.length / 5.12)}%`); return ok(S.ipmi.sel.join('\n')); }
    if (a[0] === 'sensor' || a[0] === 'sdr') return ok(S.ipmi.sensors.map(s => `${s[0].padEnd(17)}| ${s[1].padEnd(10)} | ${s[2].padEnd(10)} | ${s[3]}`).join('\n'));
    if (a[0] === 'fru') return ok('FRU Device Description : Builtin FRU Device (ID 0)\n' + Object.entries(S.ipmi.fru).map(([k, v]) => ` ${k.padEnd(23)}: ${v}`).join('\n'));
    if (a[0] === 'chassis') return ok(`System Power         : on\nPower Overload       : false\nMain Power Fault     : false\nChassis Intrusion    : inactive\nFront-Panel Lockout  : inactive\nCooling/Fan Fault    : ${S.ipmi.sensors.some(s => /FAN/.test(s[0]) && s[3] !== 'ok') ? 'true' : 'false'}`);
    if (a[0] === 'lan') return ok(`IP Address Source       : Static Address\nIP Address              : ${S.ip.replace(/^10\.20\./, '10.30.')}\nSubnet Mask             : 255.255.255.0\nDefault Gateway IP      : ${S.gw.replace(/^10\.20\./, '10.30.')}`);
    if (a[0] === 'mc') return ok('Device ID                 : 32\nFirmware Revision         : 7.10\nManufacturer Name         : DELL Inc');
    return fail('ipmitool: try  sel list · sensor · fru · chassis status · lan print 1');
  },
  dmidecode(args, ctx) {
    if (!ctx.sudo) return fail('/sys/firmware/dmi/tables/smbios_entry_point: Permission denied\nScanning /dev/mem for entry point.\n/dev/mem: Permission denied', 1, { tip: 'dmidecode reads firmware tables — it needs root:  sudo dmidecode ' + aj(args) });
    const si = args.indexOf('-s'); if (si >= 0) { const k = args[si + 1]; if (S.dmi[k] == null) return fail(`Invalid string keyword: ${k}\nValid string keywords are: system-manufacturer system-product-name system-serial-number bios-version baseboard-serial-number`); return ok(S.dmi[k]); }
    const ti = args.indexOf('-t'); const t = ti >= 0 ? args[ti + 1] : null;
    const sys = `Handle 0x0100, DMI type 1, 27 bytes\nSystem Information\n\tManufacturer: ${S.dmi['system-manufacturer']}\n\tProduct Name: ${S.dmi['system-product-name']}\n\tSerial Number: ${S.dmi['system-serial-number']}`;
    const mem = S.dimms.map(([loc, sz]) => `Handle 0x11${loc.charCodeAt(0)}, DMI type 17, 92 bytes\nMemory Device\n\tSize: ${sz}\n\tLocator: ${loc}\n\tType: DDR5\n\tSpeed: 4800 MT/s\n\tSerial Number: ${sz === 'No Module Installed' ? 'Not Specified' : ('80CE0' + loc + '2241F9')}`).join('\n\n');
    if (t === 'system' || t === '1') return ok(sys);
    if (t === 'memory' || t === '17') return ok(mem);
    if (t === 'bios' || t === '0') return ok(`BIOS Information\n\tVendor: Dell Inc.\n\tVersion: ${S.dmi['bios-version']}`);
    return ok(`# dmidecode 3.5\n${sys}\n\n${mem}`);
  },
  smartctl(args, ctx) {
    const dev = args.find(a => a.startsWith('/dev/'));
    if (!ctx.sudo) return fail(`Smartctl open device: ${dev || '/dev/sda'} failed: Permission denied`, 2, { tip: 'Reading disk health needs root:  sudo smartctl ' + aj(args) });
    if (args.includes('--scan')) return ok(Object.keys(S.smart).map(d => `${d} -d sat # ${d}, ATA device`).join('\n'));
    if (!dev) return fail('smartctl: give a device, e.g.  sudo smartctl -H /dev/sda');
    const d = S.smart[dev]; if (!d) return fail(`Smartctl open device: ${dev} failed: No such device`, 2);
    const head = 'smartctl 7.2 2020-12-30 r5155 [x86_64-linux-5.14.0-427.13.1.el9_4.x86_64] (local build)\n';
    const info = `=== START OF INFORMATION SECTION ===\nDevice Model:     ${d.model}\nSerial Number:    ${d.serial}\nUser Capacity:    ${d.cap || '480,103,981,056 bytes [480 GB]'}\nSMART support is: Enabled`;
    const health = `=== START OF READ SMART DATA SECTION ===\nSMART overall-health self-assessment test result: ${d.health}${d.health !== 'PASSED' ? '\nDrive failure expected in less than 24 hours. SAVE ALL DATA.' : ''}`;
    const attrs = `ID# ATTRIBUTE_NAME          FLAG     VALUE WORST THRESH TYPE      RAW_VALUE\n  5 Reallocated_Sector_Ct   0x0033   ${d.realloc > 100 ? '003' : '100'}   ${d.realloc > 100 ? '003' : '100'}   010    Pre-fail  ${d.realloc}\n  9 Power_On_Hours          0x0032   097   097   000    Old_age   ${d.hours}\n194 Temperature_Celsius     0x0022   067   052   000    Old_age   33\n197 Current_Pending_Sector  0x0012   100   100   000    Old_age   ${d.pending || 0}`;
    const parts = [head];
    const has = f => args.some(a => a === f || (a.startsWith('-') && !a.startsWith('--') && a.includes(f.slice(1))));
    if (has('-a') || args.includes('--all') || args.includes('-x')) parts.push(info, '', health, '', attrs);
    else { if (has('-i')) parts.push(info); if (has('-H')) parts.push(health); if (has('-A')) parts.push(attrs); }
    if (parts.length === 1) parts.push('Use -H (health), -i (info) or -a (all).');
    return { out: parts.join('\n'), code: d.health === 'PASSED' ? 0 : 8 };
  },
  mdadm(args, ctx) {
    if (!ctx.sudo) return fail('mdadm: must be super-user to perform this action', 1, { tip: 'Try:  sudo mdadm ' + aj(args) });
    const md = S.md; const dev = args.find(a => a.startsWith('/dev/md'));
    if (!md || (dev && dev !== '/dev/' + md.name)) return fail(`mdadm: cannot open ${dev || '/dev/md0'}: No such file or directory`);
    if (!args.includes('--detail') && !args.includes('-D')) return fail('mdadm: in this demo use  sudo mdadm --detail /dev/' + md.name);
    const active = md.devices.filter(x => x.state === 'active sync').length;
    return ok(`/dev/${md.name}:\n           Version : 1.2\n        Raid Level : ${md.level}\n        Array Size : ${md.size}\n      Raid Devices : ${md.devices.length}\n     Total Devices : ${md.devices.length}\n             State : ${md.state}\n    Active Devices : ${active}\n   Working Devices : ${active}\n    Failed Devices : ${md.devices.length - active}\n\n    Number   Major   Minor   RaidDevice State\n` + md.devices.map((x, i) => `       ${i}       8       ${String(i * 16 + 1).padStart(2)}        ${x.state === 'faulty' ? '-' : i}      ${x.state.padEnd(16)} /dev/${x.dev}`).join('\n'));
  },
  dmesg(args) { const L = S.dmesg; return ok((args.includes('-T') ? L.map(l => l.replace(/^\[\s*[\d.]+\]/, '[Mon Dec 14 01:47:22 2026]')) : L).join('\n')); },
  sensors() {
    const hot = S.procs.some(p => p.cpu > 50); const t = hot ? 94 : (S.flags.cooled ? 47 : 41);
    return ok(`coretemp-isa-0000\nAdapter: ISA adapter\nPackage id 0:  +${t}.0°C  (high = +85.0°C, crit = +100.0°C)${hot ? '  ALARM' : ''}\nCore 0:        +${t - 1}.0°C\nCore 1:        +${t}.0°C\nCore 2:        +${t - 2}.0°C`);
  },
  timedatectl(args, ctx) {
    const c = S.services.chronyd; const on = c && c.active;
    if (args[0] === 'set-ntp') {
      if (!ctx.sudo) return fail('Failed to set ntp: Access denied', 1, { tip: 'Try:  sudo timedatectl set-ntp true' });
      if (/^(true|yes|1|on)$/.test(args[1] || '')) { c.enabled = true; if (!c.active) startService('chronyd'); } else { c.enabled = false; stopService('chronyd'); }
      return ok('');
    }
    const drift = on ? 0 : (S.flags.driftMin || 0);
    const t = shiftClock(); const mm = (t.h * 60 + t.m - drift); const lt = `${pad2(Math.floor(mm / 60))}:${pad2(mm % 60)}:${pad2(t.s)}`;
    return ok(`               Local time: Mon 2026-12-14 ${lt} +03\n           Universal time: Mon 2026-12-14 ${pad2(Math.floor(mm / 60) - 3)}:${pad2(mm % 60)}:${pad2(t.s)} UTC\n                 RTC time: Mon 2026-12-14 ${pad2(Math.floor(mm / 60) - 3)}:${pad2(mm % 60)}:${pad2(t.s)}\n                Time zone: Etc/GMT-3 (+03, +0300)\nSystem clock synchronized: ${on ? 'yes' : 'no'}\n              NTP service: ${on ? 'active' : 'inactive'}\n          RTC in local TZ: no`);
  },
  chronyc(args) {
    const c = S.services.chronyd; if (!c || !c.active) return fail('506 Cannot talk to daemon', 1, { tip: 'chronyd is not running. Check: systemctl status chronyd' });
    if (args[0] === 'sources') return ok(`MS Name/IP address         Stratum Poll Reach LastRx Last sample\n===============================================================================\n^* ntp.dc1.local                 2   6   377    12   +21us[  +34us] +/-  1.2ms`);
    return ok('Reference ID    : 0A140001 (ntp.dc1.local)\nStratum         : 3\nSystem time     : 0.000012048 seconds fast of NTP time\nLeap status     : Normal');
  },

  /* ---------- misc ---------- */
  exit() { return ok('', { note: "Nice try — the shift isn't over until 07:00. 😄" }); },
  su() { return fail('su: Authentication failure', 1, { note: 'Root logins are disabled here. Use sudo for single commands instead.' }); },
  vi() { return ok('', { note: "Text editors aren't included in this demo. Use echo >>, tee, sed -i or cp to change files." }); },
  reboot() { return fail('🛑 Rebooting a production server at 3 AM without a change ticket? Not tonight.'); },
  dnf() { return fail('Package installs are disabled — production servers here have no internet access.'); },
  sleep() { return ok(''); }
};
CMDS.answer = CMDS.submit; CMDS.more = CMDS.less; CMDS.htop = CMDS.top; CMDS.killall = CMDS.pkill; CMDS.sh = CMDS.bash;
CMDS.vim = CMDS.nano = CMDS.vi; CMDS.shutdown = CMDS.poweroff = CMDS.reboot; CMDS.yum = CMDS.apt = CMDS['apt-get'] = CMDS.dnf; CMDS.logout = CMDS.exit;
CMDS.dig = CMDS.host = CMDS.nslookup; CMDS.egrep = (a, c) => CMDS.grep(['-E', ...a], c);
const ALIAS = { ll: ['ls', '-l'], la: ['ls', '-a'] };

function headTail(which, args, ctx) {
  let n = 10, follow = false; const files = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '-n') n = parseInt(args[++i]);
    else if (/^-n\d+$/.test(a)) n = parseInt(a.slice(2));
    else if (/^-\d+$/.test(a)) n = parseInt(a.slice(1));
    else if (a === '-f' || a === '-F') follow = true;
    else if (a.startsWith('-')) return fail(`${which}: invalid option -- '${a.slice(1)}'`);
    else files.push(a);
  }
  if (isNaN(n)) return fail(`${which}: invalid number of lines`);
  let text;
  if (!files.length) { if (ctx.stdin == null) return fail(`${which}: give a file name.  Example: ${which} -n 20 /var/log/messages`); text = ctx.stdin; }
  else { const r = readText(files[0], ctx, which); if (r.err) return fail(r.err, 1, r.perm ? { tip: `Try:  sudo ${which} ${aj(args)}` } : {}); text = r.text; }
  const lines = text === '' ? [] : text.split('\n');
  const sel = which === 'head' ? lines.slice(0, n) : lines.slice(Math.max(0, lines.length - n));
  return ok(sel.join('\n'), { note: follow ? "tail -f follows new lines live (Ctrl+C to stop). Logs in this demo don't change, so here are the last lines." : undefined });
}
function hl(line, re) {
  const gr = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  let out = '', last = 0, m;
  while ((m = gr.exec(line))) { if (m[0] === '') { gr.lastIndex++; continue; } out += esc(line.slice(last, m.index)) + '<span class="c-hit">' + esc(m[0]) + '</span>'; last = m.index + m[0].length; }
  return out + esc(line.slice(last));
}
function applyChmod(perm, mode) {
  const bits = perm.slice(1).split('');
  if (/^[0-7]{3,4}$/.test(mode)) return perm[0] + mode.slice(-3).split('').map(d => { d = +d; return (d & 4 ? 'r' : '-') + (d & 2 ? 'w' : '-') + (d & 1 ? 'x' : '-'); }).join('');
  for (const part of mode.split(',')) {
    const m = part.match(/^([ugoa]*)([+\-=])([rwx]*)$/); if (!m) return null;
    let who = m[1] || 'a'; if (who.includes('a')) who = 'ugo';
    for (const w of who) { const off = { u: 0, g: 3, o: 6 }[w]; ['r', 'w', 'x'].forEach((c, i) => { if (m[2] === '=') bits[off + i] = m[3].includes(c) ? c : '-'; else if (m[3].includes(c)) bits[off + i] = m[2] === '+' ? c : '-'; }); }
  }
  return perm[0] + bits.join('');
}
function addToGroup(gname, user) {
  const gr = getNode('/etc/group'); const lines = gr.content.split('\n'); const i = lines.findIndex(l => l.startsWith(gname + ':'));
  if (i < 0) return `usermod: group '${gname}' does not exist`;
  const p = lines[i].split(':'); const mem = (p[3] || '').split(',').filter(Boolean); if (!mem.includes(user)) mem.push(user); p[3] = mem.join(','); lines[i] = p.join(':');
  gr.content = lines.join('\n'); gr.size = gr.content.length; return null;
}
function doMount(dev, mntp) {
  if (!dev || !mntp) return 'mount: usage: sudo mount DEVICE FOLDER   (e.g. sudo mount /dev/sdb1 /data)';
  const name = dev.replace('/dev/', '');
  const known = S.disks.some(d => d.name === name || (d.parts || []).some(p => p.name === name || p.md === name));
  if (!known) return `mount: ${mntp}: special device ${dev} does not exist.`;
  const abs = norm(mntp); const n = getNode(abs); if (!n || n.type !== 'dir') return `mount: ${mntp}: mount point does not exist.`;
  if (S.mounts.some(m => m.mnt === abs)) return `mount: ${abs}: ${dev} already mounted on ${abs}.`;
  if (S.mounts.some(m => m.dev === dev)) return `mount: ${abs}: ${dev} already mounted somewhere else.`;
  const info = S.mountInfo && S.mountInfo[dev] || {};
  if (info.bad) return info.bad;
  const [par, nm] = split(abs); const pn = getNode(par); S.hidden[abs] = n; pn.children[nm] = S.devfs[dev] || D();
  S.mounts.push({ dev, mnt: abs, fstype: info.fstype || 'xfs', size: info.size, used: info.used });
  return null;
}
function execPath(args, ctx) {
  const p = ctx.name; const { n, denied } = lookup(norm(p), ctx.sudo);
  if (denied) return fail(`bash: ${p}: Permission denied`, 126);
  if (!n) return fail(`bash: ${p}: No such file or directory`, 127);
  if (n.type === 'dir') return fail(`bash: ${p}: Is a directory`, 126);
  const xbit = ctx.sudo ? /x/.test(n.perm) : n.perm[n.owner === USER ? 3 : 9] === 'x';
  if (!xbit) return fail(`bash: ${p}: Permission denied`, 126);
  return runScript(n, ctx);
}
function loadAvg() {
  const hot = S.procs.some(p => p.cpu > 50);
  if (hot) return '31.84, 31.92, 31.77';
  if (S.flags.cooled) return '0.42, 9.10, 24.66';
  return '0.08, 0.11, 0.09';
}
function killPids(pids, sig, ctx, quietMissing) {
  const errs = [], notes = []; let killed = 0;
  for (const pid of pids) {
    const idx = S.procs.findIndex(p => p.pid === pid); const p = S.procs[idx];
    if (!p) { if (!quietMissing) errs.push(`bash: kill: (${pid}) - No such process`); continue; }
    if (pid === 1) { errs.push('🛑 Blocked: PID 1 is systemd. Killing it would crash the whole server.'); continue; }
    if (p.user !== USER && !ctx.sudo) { errs.push(`bash: kill: (${pid}) - Operation not permitted`); notes.push(`PID ${pid} belongs to the user "${p.user}". To stop someone else's process you need root:  sudo kill ${pid}`); continue; }
    if (pname(p) === 'sshd') { errs.push("🛑 Blocked: that's sshd — the service keeping you connected. Kill it and you're locked out of a remote server!"); continue; }
    if (pname(p) === 'bash' && p.user === USER) { errs.push("🛑 That's your own shell. You'd disconnect yourself!"); continue; }
    if (S.killOnly && !S.killOnly.includes(pid)) { errs.push(S.killMsg ? `${S.killMsg} (kill ${pid} cancelled)` : `🛑 Not this one — it's needed. (kill ${pid} cancelled)`); continue; }
    S.procs.splice(idx, 1); killed++;
    S.listen = S.listen.filter(l => l.pid !== pid);
    const svc = Object.entries(S.services).find(([, s]) => s.active && s.pid === pid);
    if (svc) { svc[1].active = false; svc[1].failed = true; svc[1].since = `Mon 2026-12-14 ${clockStr()} +03; just now`; S.procs = S.procs.filter(x => !svcProcs(svc[0], svc[1]).some(y => y.pid === x.pid)); }
    if ((sig === '9' || /KILL/.test(sig)) && !S.flags.kill9tip) { S.flags.kill9tip = true; notes.push('Tip: kill -9 forces a process to die with no cleanup. Try a normal kill (SIGTERM) first next time — it lets the program exit cleanly.'); }
  }
  return { out: '', err: errs.join('\n') || undefined, tip: notes.join('\n') || undefined, code: errs.length && !killed ? 1 : 0 };
}

/* ================= output ================= */
const logEl = $('#log'), screen = $('#screen'), input = $('#cmd'), promptEl = $('#prompt');
function add(cls) { const d = document.createElement('div'); d.className = 'out' + (cls ? ' ' + cls : ''); logEl.appendChild(d); return d; }
function printLine(t, cls) { add(cls).textContent = t; }
function printHTML(h, cls) { add(cls).innerHTML = h; }
function truncNote(n) { printLine(`… output truncated: ${n} more lines. Real admins don't scroll through huge output — they filter it. Try grep, head or tail.`, 'tip'); }
function printOut(t, cls) { const lines = t.split('\n'); if (lines.length > MAXL) { add(cls).textContent = lines.slice(0, MAXL).join('\n'); truncNote(lines.length - MAXL); } else add(cls).textContent = t; }
function printOutHTML(h, cls) { const lines = h.split('\n'); if (lines.length > MAXL) { add(cls).innerHTML = lines.slice(0, MAXL).join('\n'); truncNote(lines.length - MAXL); } else add(cls).innerHTML = h; }
const scrollEnd = () => { screen.scrollTop = screen.scrollHeight; };
function promptHTML() {
  const disp = S.cwd === HOME ? '~' : (split(S.cwd)[1] || '/');
  return `[tech@${esc(S.host)} <span class="p">${esc(disp)}</span>]$ `;
}
function updatePrompt() {
  if (awaitNext) { promptEl.innerHTML = '<span style="color:var(--amber)">▶ Press Enter (or tap Next) for the next incident</span>'; return; }
  promptEl.innerHTML = promptHTML();
}

/* ================= runner ================= */
function runLine(line) {
  line = line.replace(/\$(HOME|USER|PWD|HOSTNAME)\b/g, (m, v) => ({ HOME, USER, PWD: S.cwd, HOSTNAME: S.host }[v]));
  const segs = splitChain(line); let last = 0;
  for (let k = 0; k < segs.length; k++) {
    if (k > 0 && segs[k - 1].op === '&&' && last !== 0) continue;
    if (k > 0 && segs[k - 1].op === '||' && last === 0) continue;
    last = runPipeline(segs[k].s);
  }
}
function runPipeline(seg) {
  seg = seg.trim(); if (!seg) return 0;
  const parts = splitPipes(seg); let stdin = null, res = { code: 0 };
  for (let i = 0; i < parts.length; i++) {
    const raw = tokenize(parts[i]);
    let quiet = false, outF = null, append = false, inF = null; const toks = [];
    for (let j = 0; j < raw.length; j++) {
      const t = raw[j];
      if (!t.op) { toks.push(t); continue; }
      if (/&\d$/.test(t.v)) continue;
      const nx = raw[j + 1] && !raw[j + 1].op ? raw[++j].v : null;
      if (/^2>>?$/.test(t.v)) { quiet = true; continue; }
      if (/^1?>>?$/.test(t.v)) { if (nx == null) { printLine("bash: syntax error near unexpected token 'newline'", 'err'); return 2; } outF = nx; append = t.v.endsWith('>>'); continue; }
      if (t.v === '<') { inF = nx; continue; }
    }
    let sudo = false; let tk = toks;
    if (tk.length && tk[0].v === 'sudo' && !tk[0].q) {
      sudo = true; tk = tk.slice(1);
      while (tk.length && /^-[a-zA-Z]$/.test(tk[0].v) && tk[0].v !== '-u') tk = tk.slice(1);
      if (!tk.length) { printLine('usage: sudo <command>', 'err'); return 1; }
      if (!S.sudoUsed) { S.sudoUsed = true; printLine('[sudo] password for tech: ●●●●●●●●   (auto-filled in this demo)', 'dim'); }
    }
    if (inF != null) { const r = readText(inF, { sudo: false }, 'bash'); if (r.err) { printLine(r.err, 'err'); return 1; } stdin = r.text; }
    const isLast = i === parts.length - 1;
    if (!tk.length) {
      if (outF != null) { const w = writeFile(norm(outF), '', false, false); if (w.err) { printLine(`bash: ${outF}: ${w.err}`, 'err'); return 1; } if (w.msg) printLine(w.msg, 'tip'); return 0; }
      printLine("bash: syntax error near unexpected token '|'", 'err'); return 2;
    }
    let args = []; tk.forEach(t => args.push(...expandGlob(t)));
    if (ALIAS[args[0]]) args = [...ALIAS[args[0]], ...args.slice(1)];
    const name = args[0], rest = args.slice(1);
    const ctx = { stdin, piped: !isLast || outF != null, sudo, quiet, name };
    const fn = name.includes('/') ? execPath : (Object.prototype.hasOwnProperty.call(CMDS, name) ? CMDS[name] : null);
    if (!fn) res = notFound(name);
    else { try { res = fn(rest, ctx) || {}; } catch (e) { console.error(e); res = fail('demo error: ' + e.message); } }
    if (res.err && !quiet) printLine(res.err, res.errCls || 'err');
    stdin = res.out != null ? res.out : '';
    if (isLast) {
      if (outF != null) {
        if (outF !== '/dev/null') {
          const text = stdin === '' ? '' : stdin.replace(/\n?$/, '\n');
          const w = writeFile(norm(outF), text, append, false);
          if (w.msg) printLine(w.msg, 'tip');
          if (w.err) { printLine(`bash: ${outF}: ${w.err}`, 'err'); if (w.err === 'Permission denied') printLine(sudo ? `sudo only applies to the command — the shell opens "${outF}" as you. Use:  … | sudo tee ${append ? '-a ' : ''}${outF}` : `You can't write there. For system files use:  … | sudo tee ${append ? '-a ' : ''}${outF}`, 'tip'); res.code = 1; }
        }
      } else if (res.html != null) { if (res.html !== '') printOutHTML(res.html, res.cls); }
      else if (res.out) printOut(res.out, res.cls);
    }
    if (res.tip) printLine(res.tip, 'tip');
    if (res.note) printLine(res.note, 'dim');
    if (isLast && res.out && !S.codeTip && String(res.out).includes(String(LV().code)) && !LV().check) { S.codeTip = true; printLine(`🔑 Code found! Now type:  submit ${LV().code}`, 'tip'); }
  }
  return res.code || 0;
}
function notFound(name) {
  const r = fail(`bash: ${name}: command not found`, 127);
  const L = LV();
  if (name.toUpperCase() === String(L.code).toUpperCase()) r.tip = `Looks like an access code! Submit it with:  submit ${name}`;
  else if (getNode(norm(name)) && getNode(norm(name)).type === 'file') r.tip = `To run a file in this folder, type ./${name}  (Linux doesn't look in the current folder automatically.)`;
  else r.note = 'Type help to see the commands available in this demo.';
  return r;
}
function safeCheck(L) { try { return !!L.check(g); } catch (e) { console.error(e); return false; } }

/* ================= flow ================= */
function printMission() {
  const L = LV(); const T = TIERS[L.tier];
  printHTML(`<div class="banner"><span class="tag">INCIDENT ${LI + 1} / ${LEVELS.length} · <span class="tier ${T.cls}">${T.name}</span> · ${esc(S.host)}</span><span class="t">${esc(L.title)}</span><p class="bstory">${esc(L.story)}</p><span class="obj">▶ ${esc(L.objective)}</span><p class="dim" style="margin:8px 0 0">help · hint · submit CODE</p></div>`);
}
function loadLevel(i) {
  LI = i; const L = LEVELS[i];
  progress.cur = L.id; save();
  S = freshState(L, i);
  if (L.files) for (const [p, v] of Object.entries(L.files)) g.file(p, v);
  if (L.setup) { try { L.setup(g); } catch (e) { console.error('setup failed for', L.id, e); } }
  if (L.start) S.cwd = norm(L.start);
  const msgs = getNode('/var/log/messages');
  S.journal._sys = msgs ? msgs.content.trim().split('\n').slice(-10) : [];
  awaitNext = false; cmdHist = cmdHist.slice(-50); histPos = cmdHist.length;
  logEl.innerHTML = '';
  printLine(`$ ssh tech@${S.host}   (${S.ip})`, 'dim');
  printLine(`Last login: Mon Dec 14 02:58:11 2026 from 10.20.9.40`, 'dim');
  printMission();
  renderSide(); updatePrompt(); scrollEnd();
}
function completeLevel() {
  const L = LV();
  if (!isDone(L)) progress.done.push(L.id);
  const tierDone = LEVELS.filter(x => x.tier === L.tier).every(isDone);
  const nextL = LEVELS[LI + 1];
  const tierMsg = tierDone && (!nextL || nextL.tier !== L.tier) ? `<br><b>🏅 ${esc(TIERS[L.tier].label)} complete!</b>` : '';
  printHTML(`<div class="win">✔ <b>INCIDENT ${LI + 1} RESOLVED</b> — ${esc(L.title)}${tierMsg}<br><span class="dim">Skills used:</span> ${(L.learn || []).map(c => `<span class="chip">${esc(c)}</span>`).join(' ')}${nextL ? `<br><button class="btn primary nextBtn" style="margin-top:12px;width:100%">Next incident →</button>` : ''}</div>`);
  const all = LEVELS.every(isDone);
  if (all && !progress.finished) progress.finished = Date.now();
  save(); renderSide();
  if (all && !nextL) setTimeout(showFinal, 900);
  else if (nextL) { awaitNext = true; updatePrompt(); }
  else { const firstOpen = LEVELS.findIndex(x => !isDone(x)); if (firstOpen >= 0) { printLine(`You still have unsolved incidents — e.g. #${firstOpen + 1}. Open ☰ Levels.`, 'tip'); } }
}
function nextLevel() { if (LI + 1 < LEVELS.length) loadLevel(LI + 1); else showFinal(); }
function levelListHTML() {
  let html = '', last = null;
  LEVELS.forEach((x, i) => {
    if (x.tier !== last) {
      last = x.tier; const all = LEVELS.filter(l => l.tier === x.tier);
      html += `<li class="grp"><span class="tier ${TIERS[x.tier].cls}">${TIERS[x.tier].name}</span><span>${all.filter(isDone).length}/${all.length}</span></li>`;
    }
    const done = isDone(x), cur = i === LI, open = unlocked(i);
    html += `<li><button data-i="${i}" class="${done ? 'done' : ''} ${cur ? 'cur' : ''}" ${open || cur ? '' : 'disabled'}><span class="st">${done ? '✓' : (open || cur ? i + 1 : '🔒')}</span><span class="nm">${esc(x.title)}</span></button></li>`;
  });
  return html;
}
function renderSide() {
  const L = LV(); const T = TIERS[L.tier];
  $('#lvTier').className = 'tier ' + T.cls; $('#lvTier').textContent = T.name;
  $('#lvTag').textContent = `INCIDENT ${LI + 1} / ${LEVELS.length} · ${S.host}`;
  $('#lvTitle').textContent = L.title;
  $('#lvStory').textContent = L.story;
  $('#lvObj').textContent = L.objective;
  $('#lvLearn').innerHTML = (L.learn || []).map(c => `<span class="chip">${esc(c)}</span>`).join('');
  $('#termHost').textContent = `tech@${S.host} — ${S.ip}`;
  const h = levelListHTML(); $('#levels').innerHTML = h; $('#pickList').innerHTML = h;
  const cur = $('#levels .cur'), card = $('.levels-card'); if (cur && card) card.scrollTop = Math.max(0, cur.offsetTop - card.offsetTop - card.clientHeight / 2);
  const n = progress.done.filter(id => LEVELS.some(l => l.id === id)).length;
  $('#alerts').textContent = `${n}/${LEVELS.length} fixed`;
  $('#bar').style.width = (n / LEVELS.length * 100) + '%';
  $('#led').classList.toggle('ok', n >= LEVELS.length);
}
function showFinal() {
  const ms = (progress.finished || Date.now()) - (progress.start || Date.now());
  const hh = Math.floor(ms / 3600000), mm = Math.floor(ms / 60000) % 60;
  $('#sTime').textContent = hh ? `${hh}h ${mm}m` : `${mm}m`;
  $('#sCmds').textContent = progress.cmds;
  $('#sHints').textContent = progress.hints;
  const skills = [...new Set(LEVELS.flatMap(l => l.learn || []))];
  $('#sSkills').innerHTML = skills.map(c => `<span class="chip">${esc(c)}</span>`).join('');
  $('#final').classList.add('show');
}

/* ================= input ================= */
function echo(line) { printHTML(`<span class="prompt">${promptHTML()}</span>${esc(line)}`); }
function submitLine(text) {
  const line = text != null ? text : input.value; input.value = '';
  if (awaitNext) { awaitNext = false; nextLevel(); return; }
  echo(line);
  if (!line.trim()) { scrollEnd(); return; }
  cmdHist.push(line); histPos = cmdHist.length;
  progress.cmds++; if (!progress.start) progress.start = Date.now(); save();
  const before = LI;
  runLine(line);
  const L = LV();
  if (LI === before && !awaitNext) {
    if (L.after) { try { const m = L.after(g, line); if (m) printLine(m, 'tip'); } catch (e) { console.error(e); } }
    if (L.check && !S.rewarded && safeCheck(L)) {
      S.rewarded = true; S.codeTip = true;
      printLine(`✔ ${L.reward || 'Problem fixed!'}\n\nAccess code: ${L.code}`, 'reward');
      printLine(`🔑 Now type:  submit ${L.code}`, 'tip');
    }
  }
  updatePrompt(); scrollEnd();
}
function histNav(d) {
  if (!cmdHist.length) return;
  histPos = Math.max(0, Math.min(cmdHist.length, histPos + d));
  input.value = cmdHist[histPos] || '';
  setTimeout(() => input.setSelectionRange(input.value.length, input.value.length), 0);
}
function commonPrefix(a) { let p = a[0]; for (const s of a) while (!s.startsWith(p)) p = p.slice(0, -1); return p; }
function complete() {
  const v = input.value; const word = v.match(/(\S*)$/)[1]; const before = v.slice(0, v.length - word.length);
  const isCmd = !before.trim() || /(\||&&|;|sudo)\s*$/.test(before);
  let cands = [];
  if (isCmd && !word.includes('/')) cands = Object.keys(CMDS).filter(c => c.startsWith(word)).sort();
  else {
    const i = word.lastIndexOf('/'); const dirPart = i >= 0 ? word.slice(0, i + 1) : ''; const base = i >= 0 ? word.slice(i + 1) : word;
    const d = getNode(norm(dirPart || '.'));
    if (d && d.type === 'dir') cands = Object.keys(d.children).filter(k => k.startsWith(base) && (base.startsWith('.') || !k.startsWith('.'))).sort().map(k => { const c = d.children[k]; const isDir = c.type === 'dir' || (c.type === 'link' && (getNode(norm(dirPart + k)) || {}).type === 'dir'); return dirPart + k + (isDir ? '/' : ''); });
  }
  if (cands.length === 1) input.value = before + cands[0] + (cands[0].endsWith('/') ? '' : ' ');
  else if (cands.length > 1) {
    const pre = commonPrefix(cands);
    if (pre.length > word.length) input.value = before + pre;
    else { echo(v); printLine(cands.map(c => c.endsWith('/') ? c.split('/').slice(-2).join('/') : c.split('/').pop()).join('  ')); scrollEnd(); }
  }
}
input.addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); submitLine(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); histNav(-1); }
  else if (e.key === 'ArrowDown') { e.preventDefault(); histNav(1); }
  else if (e.key === 'Tab') { e.preventDefault(); complete(); }
  else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); logEl.innerHTML = ''; }
  else if (e.key === 'c' && e.ctrlKey && !String(window.getSelection())) { e.preventDefault(); echo(input.value + '^C'); input.value = ''; scrollEnd(); }
});
screen.addEventListener('click', () => { if (!String(window.getSelection())) input.focus(); });
logEl.addEventListener('click', e => { if (e.target.closest('.nextBtn') && awaitNext) { awaitNext = false; nextLevel(); if (matchMedia('(pointer:fine)').matches) input.focus(); } });
document.querySelectorAll('#keybar button').forEach(b => {
  b.addEventListener('mousedown', e => e.preventDefault());
  b.addEventListener('click', () => {
    const k = b.dataset.k;
    if (k === 'TAB') complete(); else if (k === 'UP') histNav(-1); else if (k === 'DOWN') histNav(1);
    else if (k === 'HINT') submitLine('hint');
    else if (k === 'ENTER') submitLine();
    else { const s = input.selectionStart ?? input.value.length; input.value = input.value.slice(0, s) + k + input.value.slice(s); input.setSelectionRange(s + k.length, s + k.length); }
    input.focus();
  });
});
const pickOpen = () => { $('#pickList').innerHTML = levelListHTML(); $('#pickModal').classList.add('show'); const c = $('#pickList .cur'), box = $('#pickModal .modal'); if (c && box) box.scrollTop = Math.max(0, c.offsetTop - box.offsetTop - box.clientHeight / 2); };
$('#hintBtn').addEventListener('click', () => submitLine('hint'));
$('#resetBtn').addEventListener('click', () => loadLevel(LI));
$('#pickBtn').addEventListener('click', pickOpen);
$('#pickClose').addEventListener('click', () => $('#pickModal').classList.remove('show'));
$('#pickModal').addEventListener('click', e => { if (e.target.id === 'pickModal') $('#pickModal').classList.remove('show'); });
const onPick = e => { const b = e.target.closest('button[data-i]'); if (b && !b.disabled) { $('#pickModal').classList.remove('show'); loadLevel(+b.dataset.i); if (matchMedia('(pointer:fine)').matches) input.focus(); } };
$('#levels').addEventListener('click', onPick); $('#pickList').addEventListener('click', onPick);
$('#againBtn').addEventListener('click', () => { progress = freshProgress(); progress.start = Date.now(); save(); cmdHist = []; $('#final').classList.remove('show'); loadLevel(0); input.focus(); });
$('#copyBtn').addEventListener('click', () => {
  const t = `I just cleared all ${LEVELS.length} Linux incidents in DC Night Shift 🖥️🌙 with ${progress.hints} hint${progress.hints === 1 ? '' : 's'}. Can you beat that? ${GITHUB_URL || location.href}`;
  const done = () => { $('#copyBtn').textContent = '✓ Copied'; setTimeout(() => $('#copyBtn').textContent = '📋 Copy result', 1800); };
  try { navigator.clipboard.writeText(t).then(done, () => { $('#copyBtn').textContent = 'Copy blocked'; }); } catch (e) { $('#copyBtn').textContent = 'Copy blocked'; }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') { $('#pickModal').classList.remove('show'); } });

/* ================= boot ================= */
setInterval(() => { const c = shiftClock(); $('#clock').textContent = `${pad2(c.h)}:${pad2(c.m)}`; }, 1000);
$('#footer').innerHTML = `Built by ${esc(AUTHOR)} · ${LEVELS.length} incidents · <a href="walkthrough.html" target="_blank" rel="noopener">Walkthrough</a> · Free &amp; open source${GITHUB_URL ? ` · <a href="${esc(GITHUB_URL)}" target="_blank" rel="noopener">View on GitHub</a>` : ''}`;
if (!LEVELS.length) { $('#log').textContent = 'No levels found — is levels.js loaded?'; return; }
let startIdx = Math.max(0, LEVELS.findIndex(l => l.id === progress.cur));
if (!unlocked(startIdx)) startIdx = 0;
/* Dev shortcut for level authors: open index.html?level=my-level-id to jump straight to a level */
let devJump = false;
try { const q = new URLSearchParams(location.search).get('level'); if (q) { const k = LEVELS.findIndex(l => l.id === q || String(LEVELS.indexOf(l) + 1) === q); if (k >= 0) { startIdx = k; devJump = true; } } } catch (e) {}
loadLevel(startIdx);
const started = progress.cmds > 0;
$('#introBtns').innerHTML = started
  ? `<button class="btn" id="overBtn">Start over</button><button class="btn primary" id="goBtn">Continue · Incident ${LI + 1}</button>`
  : `<button class="btn primary" id="goBtn">Start the shift →</button>`;
if (!devJump) $('#intro').classList.add('show');
$('#goBtn').addEventListener('click', () => { $('#intro').classList.remove('show'); if (!progress.start) { progress.start = Date.now(); save(); } if (matchMedia('(pointer:fine)').matches) input.focus(); });
const over = $('#overBtn');
if (over) over.addEventListener('click', () => { progress = freshProgress(); progress.start = Date.now(); save(); cmdHist = []; loadLevel(0); $('#intro').classList.remove('show'); });

/* test hook (used by the automated level checker) */
window.__DCNS = { load: i => loadLevel(i), run: l => submitLine(l), get level() { return LI; }, get done() { return progress.done.slice(); }, levels: LEVELS };
})();
