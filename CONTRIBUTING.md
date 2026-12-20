# Contributing a level

Thanks for helping! Every incident in DC Night Shift is one object in `levels.js`. You don't need to touch `engine.js`.

## 1. Pick the level type

**Type A — "find the code".** The player investigates, finds a code in some output, and submits it. No JavaScript logic needed.

**Type B — "fix it".** The player changes the system (chmod, start a service, mount a disk…). You write a small `check` function; when it returns `true`, the game prints the code automatically.

## 2. All fields

| Field | Required | What it does |
|---|---|---|
| `id` | yes | Unique id, lowercase-with-dashes. Progress is saved by id, so don't rename it later. |
| `tier` | yes | `'easy'`, `'intermediate'` or `'advanced'`. Keep levels of the same tier next to each other. |
| `title` | yes | Short name shown in the level list. |
| `story` | yes | One or two sentences of context. |
| `objective` | yes | Exactly what the player must do. |
| `learn` | yes | Commands/concepts the level teaches (shown as chips). |
| `code` | yes | What the player must `submit`. Case doesn't matter. |
| `hints` | yes | Three hints, from gentle to "here is the answer". |
| `host`, `ip` | no | Server name and IP in the prompt. Generated if missing. |
| `files` | no | `{ path: 'content' }` or `{ path: { content, size, owner, perm, ftype } }`. `~` means `/home/tech`. |
| `start` | no | Folder the player starts in (default `~`). |
| `setup(g)` | no | Function to build anything else: processes, services, logs, disks, network… |
| `check(g)` | no | Returns `true` when the problem is fixed (Type B). |
| `reward` | no | Text printed when `check` passes. |
| `after(g, line)` | no | Runs after every command. Return a string to print a warning (e.g. to undo a destructive mistake). |
| `onRm(g, path)` | no | Return a message to block deleting a specific path. |

## 3. The `g` helper (used in `setup`, `check`, `after`)

```js
g.file(path, content, opts)     // create/replace a file   opts: { size, owner, perm, ftype, ctx, run }
g.dir(path, opts)               // create a folder
g.link(path, target)            // create a symlink
g.get(path) / g.read(path)      // node / text content (null if missing)
g.exists(path)
g.proc({ pid, user, cpu, mem, cmd })        // add a process
g.hasProc(pid)
g.service(name, { desc, active, enabled, failed, ports, pid, onStart })   // add a systemd service
g.service(name)                 // get it later: g.service('nginx').active
g.start(name)                   // start a service during setup
g.journal(name, [lines])        // journalctl -u NAME lines
g.cron(user, [lines])           // crontab entries
g.listen(port, pid)             // something listening on a port (ss / lsof / curl)
g.open(path, pid)               // a process holding a file open (lsof)
g.genLog(host, lines, startSec, { index: 'special line' })   // realistic random syslog
g.diskPct()                     // root filesystem usage %
g.userExists(name) · g.hasGroupMember(group, user) · g.resolveHost(name)
g.s                             // the full raw state (net, fw, selinux, mounts, disks, smart, ipmi, dmi, md, dmesg, last, flags…)
g.K / g.M / g.G                 // 1024, 1024², 1024³ — for file sizes
```

Example of a Type B level:

```js
L.push({
  id: 'start-cron', tier: 'intermediate', title: 'No Scheduled Jobs',
  story: 'No scheduled job has run since the reboot.',
  objective: 'Start the crond service.',
  learn: ['systemctl start'], code: 'CRON-UP',
  hints: ['systemctl status crond', 'Starting services needs sudo', 'sudo systemctl start crond'],
  setup(g) { g.service('crond').active = false; },
  check: g => g.service('crond').active,
  reward: 'crond is running — scheduled jobs are back.'
});
```

## 4. Test it

1. Open `index.html?level=your-level-id` in the browser to jump straight to it.
2. Play it like a beginner: are the story and hints clear? Can it be solved only with the commands the game supports (type `help`)?
3. Try the wrong ways too, and make sure nothing breaks.

## 5. Style tips

- Base incidents on things that really happen in data centers and server rooms.
- Keep the story to 1–2 sentences and the objective concrete.
- The last hint should give the exact command.
- Use fictional names, hosts and IPs (10.20.x.x).

Open a pull request with your level and a one-line description. Thank you! 🙏
