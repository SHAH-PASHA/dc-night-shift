/* =====================================================================
 * DC Night Shift — LEVELS
 * ---------------------------------------------------------------------
 * Every incident in the game lives in this file. To add your own level,
 * copy the TEMPLATE below, paste it where you want it in the list and
 * fill it in. See CONTRIBUTING.md for all options.
 *
 * TEMPLATE (simple "find the code" level — no JavaScript needed):
 *
 *   {
 *     id: 'my-level',                 // unique, lowercase-with-dashes
 *     tier: 'easy',                   // 'easy' | 'intermediate' | 'advanced'
 *     title: 'Short Title',
 *     story: 'One or two sentences that set the scene.',
 *     objective: 'What the player must do.',
 *     learn: ['ls', 'cat'],           // commands this level teaches
 *     code: 'SECRET-CODE',            // what the player must "submit"
 *     hints: ['gentle nudge', 'stronger nudge', 'the answer'],
 *     files: {
 *       '~/notes.txt': 'text that appears in the file\n',
 *       '/var/log/app.log': 'line 1\nline 2 code: SECRET-CODE\n'
 *     }
 *   },
 *
 * For "fix it" levels add  check: g => true-when-fixed  and  reward: 'text'.
 * The engine then prints the code once the check passes.
 * ===================================================================== */
(() => {
const K = 1024, M = K * K, G = M * K;
const L = [];

/* ================================ EASY ================================ */

L.push({
  id: 'hidden-ticket', tier: 'easy', title: 'The Hidden Ticket', host: 'dc1-jump01', ip: '10.20.1.5',
  story: 'Your shift just started. Ahmed from the evening shift says he left the incident ticket in your home folder. You look… and see nothing.',
  objective: 'Find the hidden ticket file in your home folder and read the access code inside.',
  learn: ['ls', 'ls -a', 'cat'], code: 'NIGHT-OWL',
  hints: ['Look around: type ls to list files, then read one with cat notes.txt', 'Files whose name starts with a dot (.) are hidden. Plain ls doesn\'t show them — ls -a does.', 'Run ls -a, then cat the file that starts with .ticket (Tab autocompletes the name).'],
  files: {
    '~/notes.txt': 'From: Ahmed (evening shift)\nTo:   Night shift\n\nBusy evening! Rack B07 keeps throwing a PSU alarm on and off.\nI saved the full incident ticket in your home folder —\nas a hidden file, like always. 😅\n',
    '~/shift-checklist.txt': 'NIGHT SHIFT CHECKLIST – DC1\n[ ] Walk Hall 1 and Hall 2: look for red/amber LEDs\n[ ] Read the handover notes\n[ ] Check open incident tickets\n[ ] Verify last night\'s backups\n',
    '~/.ticket_INC-4471': '============ INCIDENT TICKET ============\nID        : INC-4471\nSite      : DC1 · Hall 2 · Rack B07\nSummary   : Intermittent PSU alarm on B07-U22\n-----------------------------------------\nAccess code for your next task: NIGHT-OWL\n=========================================\n'
  }
});

L.push({
  id: 'find-the-rack', tier: 'easy', title: 'Find the Rack', host: 'dc1-jump01', ip: '10.20.1.5',
  story: 'A vendor engineer is on site to replace a PSU. He needs the asset label of server U22 in rack B07, Hall 2. The site layout is stored as folders: /dc/dc1/hall → row → rack → unit.',
  objective: 'Navigate the /dc folder tree to Hall 2 → row B → rack B07 → U22 and read label.txt.',
  learn: ['cd', 'pwd', 'ls', 'cd ..'],
  code: 'ASSET-B07U22',
  hints: ['Start with: cd /dc/dc1   then ls to see what is inside. Keep going one level at a time.', 'Use pwd to check where you are, and cd .. to go back up if you take a wrong turn.', 'cat /dc/dc1/hall2/row-b/b07/u22/label.txt'],
  setup(g) {
    for (const h of ['hall1', 'hall2']) for (const r of ['row-a', 'row-b', 'row-c']) for (const k of ['01', '05', '07']) {
      const rack = r.slice(-1) + k;
      for (const u of ['u10', 'u22', 'u38']) g.file(`/dc/dc1/${h}/${r}/${rack}/${u}/label.txt`, `Asset  : DC1-${h.toUpperCase()}-${rack.toUpperCase()}-${u.toUpperCase()}\nModel  : PowerEdge R760\nStatus : in service\n`);
    }
    g.file('/dc/dc1/hall2/row-b/b07/u22/label.txt', 'Asset  : DC1-HALL2-B07-U22\nModel  : PowerEdge R760\nStatus : PSU2 failed — vendor replacement today\nAccess code: ASSET-B07U22\n');
  }
});

L.push({
  id: 'go-home', tier: 'easy', title: 'Lost in the Tree', host: 'dc1-bkp01', ip: '10.20.1.8',
  story: 'You logged in through a script that dropped you deep inside the backup vault. Your shift welcome note is waiting in your own home folder.',
  objective: 'Find out where you are, go back to your home folder and read welcome.txt.',
  learn: ['pwd', 'cd', 'cd ~'], code: 'HOME-SWEET',
  hints: ['pwd prints where you are right now.', 'cd with nothing after it — or cd ~ — always takes you home.', 'Run: cd   and then: cat welcome.txt'],
  start: '/srv/backup/dc2/vault/2026/12',
  setup(g) {
    g.file('/srv/backup/dc2/vault/2026/12/manifest.txt', 'backup manifest — 1,422 objects\n');
    g.file('~/welcome.txt', 'Welcome to the night shift!\nTip: "cd" with no arguments always brings you home.\nAccess code: HOME-SWEET\n');
  }
});

L.push({
  id: 'last-line', tier: 'easy', title: 'The Last Line', host: 'dc1-jump01', ip: '10.20.1.5',
  story: 'The evening shift writes a 500-line handover log. As always, the most important line is the very last one.',
  objective: 'Read the end of ~/handover.log without scrolling through all 500 lines.',
  learn: ['tail', 'tail -n'], code: 'TAIL-END',
  hints: ['tail shows the end of a file.', 'tail -n 5 handover.log shows the last 5 lines.', 'Run: tail -n 3 ~/handover.log'],
  setup(g) {
    const lines = [];
    for (let i = 1; i < 500; i++) lines.push(`${String(18 + Math.floor(i / 100)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}  routine check ${i}: hall ${1 + (i % 2)} OK`);
    lines.push('23:59  FINAL NOTE: rack B07 still needs PSU swap. Access code: TAIL-END');
    g.file('~/handover.log', lines.join('\n') + '\n');
  }
});

L.push({
  id: 'first-lines', tier: 'easy', title: 'Read the Header', host: 'dc1-jump01', ip: '10.20.1.5',
  story: 'A vendor sent a 300-line diagnostic report. The reference number you need is in the report header — the first few lines.',
  objective: 'Read only the top of ~/vendor-report.txt.',
  learn: ['head', 'head -n'], code: 'HEAD-START',
  hints: ['head is the opposite of tail.', 'head -n 5 file shows the first 5 lines.', 'Run: head -n 5 ~/vendor-report.txt'],
  setup(g) {
    const lines = ['VENDOR DIAGNOSTIC REPORT', 'Case reference: HEAD-START', 'Generated: 2026-12-14 01:20', '----------------------------'];
    for (let i = 1; i <= 296; i++) lines.push(`check ${String(i).padStart(3, '0')}: component ${['CPU', 'DIMM', 'NIC', 'PSU', 'FAN'][i % 5]} … passed`);
    g.file('~/vendor-report.txt', lines.join('\n') + '\n');
  }
});

L.push({
  id: 'needle-in-log', tier: 'easy', title: 'Needle in the Log', host: 'dc1-mon02', ip: '10.20.1.12',
  story: 'The monitoring wall shows rack B07 in RED, but the alert has no details. The answer is in this server\'s system log — all 3,000 lines of it.',
  objective: 'Find the line marked ERROR in /var/log/messages. It contains the escalation code.',
  learn: ['grep', 'wc -l'], code: 'RED-PSU',
  hints: ['Logs live in /var/log. See how long the file is: wc -l /var/log/messages', 'Reading 3,000 lines is too slow. grep prints only the lines containing a word.', 'Run: grep ERROR /var/log/messages'],
  setup(g) {
    g.file('/var/log/messages', g.genLog(g.host, 3000, 0, {
      1640: 'ipmievd[1123]: WARN: Fan 4 speed 14200 RPM above threshold (rack B07-U22)',
      2010: 'ipmievd[1123]: WARN: PSU2 input voltage fluctuation detected (rack B07-U22)',
      2187: 'ipmievd[1123]: ERROR: PSU2 failure on rack B07-U22 - server running on a single PSU. Escalation code: RED-PSU'
    }));
  }
});

L.push({
  id: 'case-matters', tier: 'easy', title: 'Case Matters', host: 'dc1-mon02', ip: '10.20.1.12',
  story: 'The storage controller logs its alerts in lowercase. Your colleague ran grep CRITICAL and found nothing — but the dashboard says there IS a critical alert.',
  objective: 'Find the critical alert in /var/log/storage.log, whatever its upper/lower case.',
  learn: ['grep -i'], code: 'CASE-CLOSED',
  hints: ['Try grep CRITICAL /var/log/storage.log first. Nothing? grep is case-sensitive.', 'grep -i ignores upper/lower case.', 'Run: grep -i critical /var/log/storage.log'],
  setup(g) {
    g.file('/var/log/storage.log', g.genLog(g.host, 800, 3600, { 611: 'raidctl[2201]: critical: controller cache battery failed — write-back disabled. ref: CASE-CLOSED' }, 99).replace(/ERROR|CRITICAL/g, 'x'));
  }
});

L.push({
  id: 'count-warnings', tier: 'easy', title: 'Count the Warnings', host: 'dc1-mon02', ip: '10.20.1.12',
  story: 'Your manager wants a number for the morning report: how many WARN lines did the monitoring log record tonight?',
  objective: 'Count the lines containing WARN in /var/log/monitor.log and submit it as WARN-<number> (for example WARN-12).',
  learn: ['grep -c', '| wc -l'], code: 'WARN-37',
  hints: ['First look at a few: grep WARN /var/log/monitor.log | head', 'grep -c counts matching lines. Or pipe into wc -l.', 'Run: grep -c WARN /var/log/monitor.log   → then submit WARN-<that number>'],
  setup(g) {
    const sp = {}; for (let i = 0; i < 37; i++) sp[23 + i * 41] = `monitor[3001]: WARN: ${['inlet temp 29C on B07', 'fan speed high on C05', 'PSU redundancy degraded on B07', 'NIC flap on ens1f1 (A01)'][i % 4]}`;
    g.file('/var/log/monitor.log', g.genLog(g.host, 1600, 0, sp, 5));
  }
});

L.push({
  id: 'find-by-name', tier: 'easy', title: 'Lost RMA Form', host: 'dc1-jump01', ip: '10.20.1.5',
  story: 'The vendor emailed an RMA form and someone saved it "somewhere on the server". Nobody remembers where. The file name is rma_form.txt.',
  objective: 'Search the whole system for rma_form.txt and read it.',
  learn: ['find -name', '2>/dev/null'], code: 'RMA-77231',
  hints: ['find searches folders. Start at / to search everything.', 'find / -name rma_form.txt   — add 2>/dev/null to hide permission errors.', 'Run: find / -name rma_form.txt 2>/dev/null   then cat the path it prints.'],
  setup(g) {
    g.file('/opt/vendor/docs/2026/dec/rma_form.txt', 'RMA REQUEST\nPart  : PSU 1400W (B07-U22)\nRMA # : RMA-77231\nShip to: DC1 loading dock\n');
    g.file('/opt/vendor/docs/2026/nov/rma_form_old.txt', 'RMA REQUEST (closed)\nRMA # : RMA-61002\n');
    g.file('~/docs/readme.txt', 'Nothing here, sorry.\n');
  }
});

L.push({
  id: 'whats-my-ip', tier: 'easy', title: "What's My IP?", host: 'dc1-stg04', ip: '10.20.1.44',
  story: 'The network team is adding a firewall rule and asks: "What is the IP address of the server you are on?"',
  objective: 'Find this server\'s IP address and submit it (for example: submit 10.0.0.1).',
  learn: ['hostname -I', 'ip a'], code: '10.20.1.44',
  hints: ['The prompt shows the hostname, not the IP.', 'hostname -I prints the IP. ip a shows every interface in detail (look at ens1f0, after "inet").', 'Run: hostname -I   then submit that address.']
});

L.push({
  id: 'biggest-file', tier: 'easy', title: 'The Biggest Crash', host: 'dc1-cmp03', ip: '10.20.1.23',
  story: 'The kernel crashed a few times this week. The vendor only wants the BIGGEST crash dump in /var/crash — it is the complete one.',
  objective: 'Find the largest file in /var/crash and submit its file name.',
  learn: ['ls -lh', 'ls -lS'], code: 'vmcore.20261213-0147',
  hints: ['ls -l shows sizes. Add -h to make them readable (K, M, G).', 'ls -lS sorts by size, biggest first.', 'Run: ls -lhS /var/crash   and submit the name on the first line.'],
  setup(g) {
    g.file('/var/crash/vmcore.20261209-2210', { size: Math.round(1.8 * G), ftype: 'Kdump compressed dump v6' });
    g.file('/var/crash/vmcore.20261211-0312', { size: Math.round(612 * M), ftype: 'Kdump compressed dump v6 (incomplete)' });
    g.file('/var/crash/vmcore.20261213-0147', { size: Math.round(6.4 * G), ftype: 'Kdump compressed dump v6' });
    g.file('/var/crash/vmcore-dmesg.20261213-0147.txt', '[ 9123.44] BUG: unable to handle page fault\n');
  }
});

L.push({
  id: 'make-folders', tier: 'easy', title: 'Report Folder', host: 'dc1-jump01', ip: '10.20.1.5',
  story: 'New rule from your manager: every shift report goes into ~/reports/<year>/<month>/. The folders don\'t exist yet.',
  objective: 'Create the folders ~/reports/2026/12 and an empty file shift-notes.txt inside them.',
  learn: ['mkdir -p', 'touch'], code: 'MKDIR-OK',
  hints: ['mkdir makes a folder. Making several levels at once needs -p.', 'mkdir -p ~/reports/2026/12   then touch creates an empty file.', 'Run: mkdir -p ~/reports/2026/12  then  touch ~/reports/2026/12/shift-notes.txt'],
  check: g => !!g.get('~/reports/2026/12/shift-notes.txt'),
  reward: 'Folder structure created — reports will be easy to find.'
});

L.push({
  id: 'backup-before-edit', tier: 'easy', title: 'Backup Before You Touch', host: 'dc1-web01', ip: '10.20.1.31',
  story: 'Tomorrow the security team will change the SSH config on this server. The golden rule: always keep a copy of a config file before anyone edits it.',
  objective: 'Copy /etc/ssh/sshd_config to your home folder as sshd_config.bak.',
  learn: ['cp'], code: 'COPY-SAFE',
  hints: ['cp SOURCE DESTINATION copies a file.', 'Your home folder is ~', 'Run: cp /etc/ssh/sshd_config ~/sshd_config.bak'],
  check: g => { const a = g.read('~/sshd_config.bak'); return a != null && a === g.read('/etc/ssh/sshd_config'); },
  reward: 'Backup saved. If tomorrow\'s change goes wrong, you can restore it in seconds.'
});

L.push({
  id: 'rename-typo', tier: 'easy', title: 'Typo in the Name', host: 'dc1-jump01', ip: '10.20.1.5',
  story: 'The inventory system imports ~/reports/inventory-DC1.csv every hour — but someone saved it as "invntory-DC1.csv". The import keeps failing.',
  objective: 'Rename the file to inventory-DC1.csv.',
  learn: ['mv'], code: 'MOVE-IT',
  hints: ['In Linux, renaming a file is the same as moving it.', 'mv OLDNAME NEWNAME', 'Run: mv ~/reports/invntory-DC1.csv ~/reports/inventory-DC1.csv'],
  files: { '~/reports/invntory-DC1.csv': 'asset,rack,unit,status\nDC1-0001,B07,U22,RMA\nDC1-0002,B07,U24,OK\n' },
  check: g => !!g.get('~/reports/inventory-DC1.csv') && !g.get('~/reports/invntory-DC1.csv'),
  reward: 'Inventory import succeeded at the next run.'
});

L.push({
  id: 'uptime-days', tier: 'easy', title: 'How Long Up?', host: 'dc1-db02', ip: '10.20.1.52',
  story: 'Audit question: "When was this database server last rebooted?" They want the number of days it has been running.',
  objective: 'Find how many days this server has been up and submit UP-<days> (for example UP-10).',
  learn: ['uptime'], code: 'UP-127',
  hints: ['One short command shows how long the server has been running.', 'uptime prints "up X days".', 'Run: uptime   → submit UP-<days>'],
  setup(g) { g.s.uptimeDays = 127; }
});

L.push({
  id: 'count-files', tier: 'easy', title: 'Alert Pile-Up', host: 'dc1-mon02', ip: '10.20.1.12',
  story: 'Each unread alert is a file in /var/spool/alerts. The dashboard is broken, so nobody knows how many are waiting.',
  objective: 'Count the files in /var/spool/alerts and submit FILES-<number>.',
  learn: ['ls', '| wc -l', 'pipes'], code: 'FILES-23',
  hints: ['ls lists them, but counting by eye is slow.', 'The pipe | sends one command\'s output into another. wc -l counts lines.', 'Run: ls /var/spool/alerts | wc -l'],
  setup(g) { for (let i = 0; i < 23; i++) g.file(`/var/spool/alerts/alert-${String(4410 + i * 7)}.json`, `{"id": ${4410 + i * 7}, "severity": "${['warning', 'minor', 'major'][i % 3]}"}\n`); }
});

/* ============================ INTERMEDIATE ============================ */

L.push({
  id: 'locked-script', tier: 'intermediate', title: 'The Locked Script', host: 'dc1-bkp01', ip: '10.20.2.8',
  story: 'The nightly backup of all switch configs failed at 00:30. The cron log only says: Permission denied. If a switch dies tomorrow, there is no config to restore.',
  objective: 'Find out why ~/scripts/backup.sh won\'t run, fix it, and run it with ./backup.sh',
  learn: ['ls -l', 'chmod +x', './script'], code: 'EXEC-OK',
  hints: ['Go to the folder: cd ~/scripts   and check permissions with ls -l', 'rw-r--r-- has no x (execute), so Linux refuses to run it. chmod changes permissions.', 'Run: chmod +x backup.sh   then:  ./backup.sh'],
  setup(g) {
    g.file('~/scripts/backup.sh', {
      content: '#!/bin/bash\n# Nightly backup of DC1 switch configs (cron runs: ./backup.sh)\nrsync -a /etc/network/switches/ /backup/switches/$(date +%F)/\necho "Backup complete"\n',
      run(g, ctx) {
        const out = 'Syncing /etc/network/switches → /backup/switches/2026-12-14 ...\nBackup complete: 24 configs saved';
        if (ctx.viaBash) return { out, tip: 'It ran because you called bash directly — but cron runs ./backup.sh, which still fails. Fix the execute permission.' };
        g.s.flags.backupRan = true; return out;
      }
    });
    g.file('~/scripts/README.txt', '13 Dec: backup.sh was copied over from a USB stick.\nCopying files can drop the execute (x) permission.\n');
    g.file('/var/log/cron', 'Dec 14 00:30:01 dc1-bkp01 CROND[20411]: (tech) CMD (cd ~/scripts && ./backup.sh)\nDec 14 00:30:01 dc1-bkp01 CROND[20410]: (tech) CMDOUT (/bin/bash: ./backup.sh: Permission denied)\n');
  },
  check: g => !!g.s.flags.backupRan,
  reward: 'Backup job fixed — cron will run it successfully tonight.'
});

L.push({
  id: 'ssh-key-perms', tier: 'intermediate', title: 'Key Too Open', host: 'dc1-jump01', ip: '10.20.2.5',
  story: 'You need to jump to the storage server dc1-stor01, but SSH refuses your key. A colleague "fixed" your key permissions yesterday…',
  objective: 'Make SSH accept your private key, then log in with: ssh tech@dc1-stor01',
  learn: ['ssh', 'chmod 600', 'ls -l'], code: 'KEY-LOCKED',
  hints: ['Try it first: ssh tech@dc1-stor01 — read the warning carefully.', 'A private key must be readable ONLY by you. Check with: ls -l ~/.ssh', 'Run: chmod 600 ~/.ssh/id_rsa   then  ssh tech@dc1-stor01'],
  setup(g) {
    g.file('~/.ssh/id_rsa', { content: '-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQ (demo key)\n-----END OPENSSH PRIVATE KEY-----\n', perm: '-rw-r--r--' });
    g.file('~/.ssh/id_rsa.pub', 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIGt3ZW1v tech@dc1\n');
    g.file('/etc/hosts', g.read('/etc/hosts') + '10.20.4.21  dc1-stor01\n');
  },
  check: g => g.get('~/.ssh/id_rsa').perm.slice(4) === '------' && !!g.s.flags.sshOk,
  reward: 'SSH key secured and login works.'
});

L.push({
  id: 'wrong-owner', tier: 'intermediate', title: 'Not Your File', host: 'dc1-jump01', ip: '10.20.2.5',
  story: 'Your shift report ~/reports/shift-report.txt was created by a root script, so now YOU can\'t write to your own report.',
  objective: 'Make user tech (group tech) the owner of ~/reports/shift-report.txt.',
  learn: ['ls -l', 'sudo chown', 'owner:group'], code: 'CHOWN-OK',
  hints: ['ls -l ~/reports shows the owner (third column).', 'Only root can change ownership: sudo chown USER:GROUP FILE', 'Run: sudo chown tech:tech ~/reports/shift-report.txt'],
  setup(g) { g.file('~/reports/shift-report.txt', { content: 'SHIFT REPORT 14 Dec\n', owner: 'root' }); },
  check: g => g.get('~/reports/shift-report.txt').owner === 'tech',
  reward: 'The report is yours again — you can write to it.'
});

L.push({
  id: 'dead-web-server', tier: 'intermediate', title: 'The Dead Web Server', host: 'dc1-web03', ip: '10.20.2.13',
  story: 'Customers report the DC1 status page is down. Someone did maintenance on this web server earlier tonight…',
  objective: 'Find out why nginx is down and bring it back online.',
  learn: ['systemctl status', 'journalctl -u', 'sudo systemctl start', 'curl'], code: 'GREEN-WEB',
  hints: ['Check the service: systemctl status nginx', 'Logs explain why: journalctl -u nginx — and read the note in your home folder.', 'Maintenance is finished, so: sudo systemctl start nginx   then test with curl localhost'],
  setup(g) {
    g.service('nginx', { desc: 'The nginx HTTP and reverse proxy server', ports: [80], pid: 6011, since: 'Mon 2026-12-14 01:12:40 +03; 2h ago' });
    g.journal('nginx', ['Dec 13 09:02:11 dc1-web03 systemd[1]: Started The nginx HTTP and reverse proxy server.', 'Dec 14 01:12:38 dc1-web03 sudo[18822]:     omar : TTY=pts/1 ; USER=root ; COMMAND=/bin/systemctl stop nginx', 'Dec 14 01:12:40 dc1-web03 systemd[1]: Stopped The nginx HTTP and reverse proxy server.']);
    g.file('~/maintenance.txt', 'Maintenance log – dc1-web03\n01:10  Omar: Stopping nginx to renew the TLS certificate.\n01:55  Omar: Certificate renewed.\n01:58  Omar: Going home — night shift, please START nginx again! 🙏\n');
  },
  check: g => g.service('nginx').active,
  reward: 'Status page is back online (HTTP 200).'
});

L.push({
  id: 'survive-reboot', tier: 'intermediate', title: 'Survive the Reboot', host: 'dc1-cmp11', ip: '10.20.2.41',
  story: 'After last week\'s reboot, monitoring lost this server for 6 hours. Someone started the monitoring agent by hand — but it still won\'t start by itself after the next reboot.',
  objective: 'Make node_exporter start automatically at boot.',
  learn: ['systemctl is-enabled', 'systemctl enable'], code: 'ENABLE-ME',
  hints: ['systemctl status node_exporter — look at the "Loaded:" line: enabled or disabled?', 'Running now ≠ starting at boot. "enable" controls boot.', 'Run: sudo systemctl enable node_exporter'],
  setup(g) { g.service('node_exporter').enabled = false; },
  check: g => g.service('node_exporter').enabled && g.service('node_exporter').active,
  reward: 'node_exporter will now start automatically after every reboot.'
});

L.push({
  id: 'disk-full', tier: 'intermediate', title: 'Disk Full', host: 'dc1-db01', ip: '10.20.2.21',
  story: 'Critical alert: the root filesystem on the inventory database server is 100% full. When the disk fills up, the database stops writing.',
  objective: 'Find what is eating the disk, make sure it is safe to delete, and remove it. Don\'t delete anything important!',
  learn: ['df -h', 'du -sh', 'find -size', 'file', 'rm'], code: 'CLEAN-DISK',
  hints: ['Confirm the problem: df -h', 'Find the biggest folder: du -sh /var/* /home/*  — then drill into the biggest one. (find / -size +1G 2>/dev/null also works.)', 'Read /var/tmp/vendor_debug/README.txt, then: rm /var/tmp/vendor_debug/core.dump.4821'],
  setup(g) {
    g.file('/var/lib/mysql/ibdata1', { size: Math.round(1.2 * G), owner: 'mysql', ftype: 'MySQL InnoDB data file' });
    g.file('/var/lib/mysql/dc1_inventory.ibd', { size: 184 * M, owner: 'mysql', ftype: 'MySQL InnoDB table file' });
    g.dir('/var/tmp/vendor_debug', { owner: 'tech' });
    g.file('/var/tmp/vendor_debug/README.txt', { content: 'Vendor debug session – ticket INC-4390 (RAID controller hang)\nThe dump was uploaded to the vendor on 12 Dec and INC-4390 is CLOSED.\nThis file is safe to delete.\n', owner: 'tech' });
    g.file('/var/tmp/vendor_debug/core.dump.4821', { size: Math.round(37.5 * G), owner: 'tech', mtime: 'Dec 11 22:41', ftype: "ELF 64-bit LSB core file, x86-64, from '/opt/raid/agent'" });
    g.file('~/iso/rhel-9.4-x86_64-dvd.iso', { size: Math.round(8.4 * G), ftype: "ISO 9660 CD-ROM filesystem data 'RHEL-9-4-0-BaseOS-x86_64' (bootable)" });
    g.file('~/iso/README.txt', 'RHEL 9.4 install media — needed for the DC2 rebuild tomorrow. DO NOT DELETE. — Shift lead\n');
    g.s.protect = {
      '/home/tech/iso': '💬 Shift lead (on chat): "STOP! That ISO is needed for tomorrow\'s rebuild — read the README first."\n(rm cancelled. In real life there is no undo.)',
      '/var/lib/mysql': '💬 DBA (on chat): "Whoa — that is the LIVE database!" (rm cancelled)'
    };
  },
  check: g => !g.get('/var/tmp/vendor_debug/core.dump.4821'),
  reward: 'Disk usage dropped to 25% and the database is writing again.'
});

L.push({
  id: 'runaway-process', tier: 'intermediate', title: 'Runaway Process', host: 'dc1-cmp07', ip: '10.20.2.47',
  story: 'Temperature alarm on compute node dc1-cmp07: CPU at 100% for 14 hours and the fans are screaming.',
  objective: 'Find the process eating the CPU, confirm it is safe to stop, and kill it.',
  learn: ['top', 'ps aux', 'sensors', 'sudo kill'], code: 'COOL-CPU',
  hints: ['See what uses the CPU: top (or ps aux). Check temperature: sensors', 'Read ~/handover.txt — who started it, and is it safe to stop?', 'It belongs to another user, so you need root: sudo kill 4821'],
  setup(g) {
    g.proc({ pid: 2210, user: 'root', cpu: 0.4, mem: 1.1, cmd: '/usr/bin/containerd' });
    g.proc({ pid: 4821, user: 'vendor', cpu: 99.7, mem: 1.2, cmd: '/opt/vendor/stress_test --cpu 32 --duration 0', start: 'Dec13' });
    g.file('~/handover.txt', '13 Dec 13:05  Vendor replaced the motherboard and started a CPU burn-in test.\n              Test PASSED at 15:05 — but "--duration 0" means run forever. 🙃\nIt is SAFE to stop stress_test. Do NOT kill anything else on this box.\n');
    g.s.killOnly = [4821]; g.s.killMsg = '💬 Handover note: "Do NOT kill anything else on this box."';
  },
  after(g) { if (!g.hasProc(4821)) g.s.flags.cooled = true; },
  check: g => !g.hasProc(4821),
  reward: 'CPU 100% → 3%. Temperature 94°C → 47°C — alarm cleared.'
});

L.push({
  id: 'memory-hog', tier: 'intermediate', title: 'Memory Hog', host: 'dc1-app05', ip: '10.20.2.55',
  story: 'The app server is swapping and everything is slow. free -h shows almost no available memory.',
  objective: 'Find the process using the most memory and stop it. (It is a forgotten test job of yours.)',
  learn: ['free -h', 'ps aux --sort=-%mem', 'kill'], code: 'MEM-FREE',
  hints: ['free -h shows memory. Then find the culprit with: ps aux --sort=-%mem | head -5', 'Look at the %MEM column and the USER column. If it is your own process, you don\'t need sudo.', 'Run: kill 6633'],
  setup(g) {
    g.proc({ pid: 6633, user: 'tech', cpu: 12.1, mem: 78.4, cmd: 'java -Xmx14g -jar /home/tech/loadtest/leaky-test.jar', start: 'Dec13' });
    g.proc({ pid: 3120, user: 'app', cpu: 3.2, mem: 6.1, cmd: '/opt/inventory/bin/inventory-api' });
  },
  check: g => !g.hasProc(6633),
  reward: '12 GB of memory freed — swap is quiet again.'
});

L.push({
  id: 'service-logs', tier: 'intermediate', title: 'Why Did It Crash?', host: 'dc1-app05', ip: '10.20.2.55',
  story: 'inventory-api crashed at 02:14 and won\'t stay up. Before restarting anything, find the real reason in its logs so the right team gets the ticket.',
  objective: 'Read the logs of the inventory-api service and find the escalation reference.',
  learn: ['systemctl --failed', 'journalctl -u', 'journalctl -n'], code: 'DBA-7731',
  hints: ['systemctl --failed lists broken services. systemctl status inventory-api shows the last lines.', 'journalctl -u inventory-api shows the full service log.', 'Run: journalctl -u inventory-api | grep -i fatal'],
  setup(g) {
    g.service('inventory-api', { desc: 'Inventory REST API', failed: true, since: 'Mon 2026-12-14 02:14:09 +03; 52min ago', pid: 3120 });
    const lines = []; for (let i = 0; i < 30; i++) lines.push(`Dec 14 01:${String(10 + i).padStart(2, '0')}:0${i % 10} dc1-app05 inventory-api[3120]: INFO GET /api/v1/assets 200 ${12 + i}ms`);
    lines.push('Dec 14 02:14:08 dc1-app05 inventory-api[3120]: FATAL: password authentication failed for user "inv_app" — password expired 2026-12-13. Escalate to DBA team, ref DBA-7731');
    lines.push('Dec 14 02:14:09 dc1-app05 systemd[1]: inventory-api.service: Main process exited, code=exited, status=1/FAILURE');
    lines.push("Dec 14 02:14:09 dc1-app05 systemd[1]: inventory-api.service: Failed with result 'exit-code'.");
    g.journal('inventory-api', lines);
  }
});

const SHIFTLOG = '=== SHIFT LOG · DC1 · 14 Dec ===\n00:15  Walked Hall 1 — all green\n01:40  B07-U22 PSU alarm investigated\n';
L.push({
  id: 'append-not-overwrite', tier: 'intermediate', title: 'Append, Don\'t Overwrite', host: 'dc1-jump01', ip: '10.20.2.5',
  story: 'The vendor just replaced the PSU in B07. Log it in ~/shiftlog.txt — but careful: one wrong character wipes the whole night\'s log.',
  objective: 'Add a new line containing "B07 PSU replaced" to the END of ~/shiftlog.txt without deleting existing lines.',
  learn: ['echo', '>> (append)', '> vs >>'], code: 'APPEND-OK',
  hints: ['echo "text" prints text. > sends it into a file and REPLACES the file. >> ADDS to the end.', 'Use >> not >.', 'Run: echo "03:10  B07 PSU replaced" >> ~/shiftlog.txt'],
  files: { '~/shiftlog.txt': SHIFTLOG },
  after(g) { const c = g.read('~/shiftlog.txt'); if (c != null && !c.includes('=== SHIFT LOG')) { g.file('~/shiftlog.txt', SHIFTLOG + c); return '⚠ A single > REPLACED the whole log! (Restored for you in this demo.) Use >> to append.'; } },
  check: g => { const c = g.read('~/shiftlog.txt') || ''; return c.includes('=== SHIFT LOG') && c.includes('01:40') && /B07 PSU replaced/i.test(c); },
  reward: 'Shift log updated — history intact.'
});

const HOSTS_BASE = '127.0.0.1   localhost localhost.localdomain\n::1         localhost localhost.localdomain\n10.20.2.17  dc1-mon02.dc1.local dc1-mon02\n';
L.push({
  id: 'hosts-file', tier: 'intermediate', title: 'Name Not Known', host: 'dc1-mon02', ip: '10.20.2.17',
  story: 'The DNS server is down for maintenance tonight. This monitoring server must reach the time server dc1-ntp01 (10.20.0.5), but the name doesn\'t resolve.',
  objective: 'Add "10.20.0.5 dc1-ntp01" to /etc/hosts (append, don\'t overwrite!), then check with ping dc1-ntp01.',
  learn: ['/etc/hosts', 'sudo tee -a', 'getent hosts'], code: 'HOSTS-OK',
  hints: ['Try ping dc1-ntp01 first. Then look at cat /etc/hosts.', '/etc/hosts belongs to root. "sudo echo ... >> /etc/hosts" fails because the >> is done by your shell, not sudo. Use tee.', 'Run: echo "10.20.0.5 dc1-ntp01" | sudo tee -a /etc/hosts'],
  setup(g) { g.file('/etc/hosts', HOSTS_BASE); },
  after(g) { const c = g.read('/etc/hosts') || ''; if (!c.includes('localhost')) { g.file('/etc/hosts', HOSTS_BASE + c); return '⚠ That overwrote /etc/hosts and removed localhost! (Restored for you.) Use tee -a to APPEND.'; } },
  check: g => g.resolveHost('dc1-ntp01') === '10.20.0.5' && g.resolveHost('localhost') === '127.0.0.1',
  reward: 'dc1-ntp01 resolves again — time sync restored.'
});

L.push({
  id: 'brute-force', tier: 'intermediate', title: 'Who Is Knocking?', host: 'dc1-bastion', ip: '10.20.2.2',
  story: 'The security team sees thousands of failed SSH logins on the bastion host. They want the IP address that tried the MOST times, to block it.',
  objective: 'Find the IP with the most "Failed password" lines in /var/log/secure and submit it.',
  learn: ['sudo grep', 'awk', 'sort', 'uniq -c', 'sort -rn'], code: '185.220.101.47',
  hints: ['/var/log/secure is root-only: sudo grep "Failed password" /var/log/secure | head', 'The IP is the 11th word on each line: awk \'{print $11}\' prints it. Then count with sort | uniq -c', 'Run: sudo grep "Failed password" /var/log/secure | awk \'{print $11}\' | sort | uniq -c | sort -rn | head -3'],
  setup(g) {
    const ips = [['185.220.101.47', 57], ['45.155.205.233', 31], ['103.75.11.9', 12], ['91.240.118.172', 22]];
    const pool = []; ips.forEach(([ip, n]) => { for (let i = 0; i < n; i++) pool.push(ip); });
    let seed = 11; const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const users = ['root', 'admin', 'oracle', 'ubuntu', 'test'];
    const out = []; let t = 3600;
    pool.forEach((ip, i) => {
      t += 1 + Math.floor(r() * 40); const ts = `Dec 14 ${String(Math.floor(t / 3600)).padStart(2, '0')}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
      out.push(`${ts} dc1-bastion sshd[${20000 + i * 3}]: Failed password for ${users[i % 5]} from ${ip} port ${40000 + Math.floor(r() * 20000)} ssh2`);
      if (i % 9 === 0) out.push(`${ts} dc1-bastion sshd[${20001 + i * 3}]: Accepted publickey for monitor from 10.20.9.12 port 51${100 + i} ssh2`);
    });
    g.file('/var/log/secure', { content: out.join('\n') + '\n', perm: '-rw-------' });
  }
});

L.push({
  id: 'port-busy', tier: 'intermediate', title: 'Port 80 Is Busy', host: 'dc1-web04', ip: '10.20.2.14',
  story: 'nginx refuses to start after a reboot. The log says "Address already in use". Something else is sitting on port 80.',
  objective: 'Find what is holding port 80, stop it, and start nginx.',
  learn: ['ss -tulnp', 'lsof -i', 'kill', 'systemctl start'], code: 'PORT-FREE',
  hints: ['Read the error: sudo systemctl start nginx   then   journalctl -u nginx', 'Who owns the port? sudo ss -tulnp   (or sudo lsof -i :80)', 'A leftover test web server (PID 7781). Run: sudo kill 7781   then   sudo systemctl start nginx'],
  setup(g) {
    g.service('nginx', { desc: 'The nginx HTTP and reverse proxy server', ports: [80], pid: 6011, failed: true, since: 'Mon 2026-12-14 01:02:51 +03; 2h ago' });
    g.journal('nginx', ['Dec 14 01:02:51 dc1-web04 nginx[6011]: nginx: [emerg] bind() to 0.0.0.0:80 failed (98: Address already in use)', 'Dec 14 01:02:51 dc1-web04 systemd[1]: Failed to start The nginx HTTP and reverse proxy server.']);
    g.proc({ pid: 7781, user: 'root', cpu: 0.0, mem: 0.2, cmd: 'python3 -m http.server 80', start: '01:01' });
    g.listen(80, 7781);
    g.file('/root/notes.txt', 'started python test server on :80 to check firewall — remember to stop it\n');
  },
  check: g => g.service('nginx').active,
  reward: 'nginx owns port 80 again and the site is up.'
});

const TYPO_CONF = `user nginx;
worker_processes auto;
error_log /var/log/nginx/error.log;

events {
    worker_connections 1024;
}

http {
    server {
        listn 80;
        server_name _;
        root /usr/share/nginx/html;
        index index.html;
    }
}
`;
L.push({
  id: 'config-typo', tier: 'intermediate', title: 'One Typo Away', host: 'dc1-web05', ip: '10.20.2.15',
  story: 'A junior admin edited nginx.conf and restarted nginx. Now it won\'t start at all. There is no text editor on this box — you\'ll need sed.',
  objective: 'Find the typo in /etc/nginx/nginx.conf, fix it, test the config and start nginx.',
  learn: ['nginx -t', 'sed -i', 's/old/new/'], code: 'SED-FIXED',
  hints: ['sudo nginx -t tests the config and shows the exact line with the problem.', 'sed -i \'s/wrong/right/\' FILE replaces text inside a file. The file belongs to root.', "Run: sudo sed -i 's/listn/listen/' /etc/nginx/nginx.conf   then   sudo nginx -t   and   sudo systemctl start nginx"],
  setup(g) {
    g.file('/etc/nginx/nginx.conf', TYPO_CONF);
    g.service('nginx', { desc: 'The nginx HTTP and reverse proxy server', ports: [80], pid: 6011, failed: true, since: 'Mon 2026-12-14 02:31:09 +03; 30min ago' });
    g.journal('nginx', ['Dec 14 02:31:09 dc1-web05 nginx[6011]: nginx: [emerg] unknown directive "listn" in /etc/nginx/nginx.conf:11', 'Dec 14 02:31:09 dc1-web05 systemd[1]: Failed to start The nginx HTTP and reverse proxy server.']);
  },
  check: g => g.service('nginx').active,
  reward: 'Config fixed with sed, nginx is running.'
});

const CRON_GOOD = '30 0 * * * cd ~/scripts && ./backup.sh';
const CRON_ALL = ['# m h dom mon dow command', CRON_GOOD, '* * * * * rm -f /data/reports/*.csv   # test cleanup - REMOVE LATER'];
L.push({
  id: 'rogue-cron', tier: 'intermediate', title: 'The Midnight Deleter', host: 'dc1-rpt01', ip: '10.20.2.61',
  story: 'Every minute, CSV reports in /data/reports disappear. Nobody is logged in… so something scheduled is doing it. Careful: your crontab also has the important nightly backup job.',
  objective: 'Remove ONLY the job that deletes reports from your crontab. Keep the backup job.',
  learn: ['crontab -l', 'grep -v', 'crontab -'], code: 'CRON-CLEAN',
  hints: ['List your scheduled jobs: crontab -l', 'crontab -r deletes EVERYTHING (including the backup). grep -v prints all lines EXCEPT the matching ones.', 'Run: crontab -l | grep -v reports | crontab -    then check with crontab -l'],
  setup(g) {
    g.cron('tech', CRON_ALL);
    g.file('/var/log/cron', 'Dec 14 02:59:01 dc1-rpt01 CROND[9001]: (tech) CMD (rm -f /data/reports/*.csv   # test cleanup - REMOVE LATER)\nDec 14 03:00:01 dc1-rpt01 CROND[9012]: (tech) CMD (rm -f /data/reports/*.csv   # test cleanup - REMOVE LATER)\n', { perm: '-rw-r--r--' });
    g.dir('/data/reports', { owner: 'tech' });
  },
  after(g) { const c = g.s.cron.tech || []; if (!c.some(l => l.includes('backup.sh'))) { g.s.cron.tech = CRON_ALL.slice(); return '⚠ crontab -r deleted ALL your jobs — including the nightly backup! (Restored for you.) Remove only the reports line.'; } },
  check: g => { const c = g.s.cron.tech || []; return c.some(l => l.includes('backup.sh')) && !c.some(l => l.includes('/data/reports')); },
  reward: 'Rogue job removed, backup job kept. Reports survive now.'
});

L.push({
  id: 'new-colleague', tier: 'intermediate', title: 'New Colleague', host: 'dc1-jump01', ip: '10.20.2.5',
  story: 'Faisal joins the night shift tomorrow. He needs an account on the jump host with sudo rights (the "wheel" group) and a password.',
  objective: 'Create user faisal with a home folder, add him to the wheel group and set his password.',
  learn: ['useradd -m -G', 'passwd', 'id'], code: 'WELCOME-FAISAL',
  hints: ['Creating users needs root. useradd -m creates the home folder; -G adds extra groups.', 'sudo useradd -m -G wheel faisal   then   sudo passwd faisal', 'Check with: id faisal'],
  check: g => g.userExists('faisal') && g.hasGroupMember('wheel', 'faisal') && !!g.s.passwords.faisal,
  reward: 'Account ready: faisal can log in and use sudo.'
});

L.push({
  id: 'who-rebooted', tier: 'intermediate', title: 'Who Pulled the Plug?', host: 'dc1-db03', ip: '10.20.2.53',
  story: 'This database server rebooted at 01:47 with no change ticket. Management wants to know which user was logged in right before it went down.',
  objective: 'Find the username of the person who was logged in just before the reboot, and submit it.',
  learn: ['last', 'last reboot', 'uptime'], code: 'KHALID',
  hints: ['uptime confirms a recent reboot. last shows logins and reboots, newest first.', 'Find the reboot line at 01:47, then look at the session just BELOW it (older), ending around 01:46.', 'Run: last   — the user on pts/1 from 01:31 to 01:46 is your answer.'],
  setup(g) {
    g.s.uptimeDays = 0;
    g.s.last = [
      'tech     pts/0        10.20.9.40       Mon Dec 14 02:58   still logged in',
      'reboot   system boot  5.14.0-427.13.1. Mon Dec 14 01:47   still running',
      'khalid   pts/1        10.20.9.77       Mon Dec 14 01:31 - 01:46  (00:15)',
      'monitor  pts/2        10.20.9.12       Mon Dec 14 00:10 - 00:11  (00:00)',
      'sara     pts/1        10.20.9.61       Sun Dec 13 21:02 - 21:40  (00:38)',
      'reboot   system boot  5.14.0-427.13.1. Tue Nov  3 01:02 - 01:46 (40+23:44)'
    ];
  }
});

L.push({
  id: 'truncate-log', tier: 'intermediate', title: 'The Log That Ate the Disk', host: 'dc1-app07', ip: '10.20.2.57',
  story: 'Debug logging was left ON. /var/log/app/debug.log grew to 47 GB and the disk is full. The app (PID 5512) is still writing to that file.',
  objective: 'Free the space WITHOUT deleting the file (deleting an open file does not free space until the app restarts).',
  learn: ['lsof', 'truncate -s 0', 'df -h'], code: 'TRUNC-OK',
  hints: ['df -h confirms. sudo lsof /var/log/app/debug.log shows which process has it open.', 'If you rm a file that a process still has open, the space is NOT freed. Empty it instead.', 'Run: sudo truncate -s 0 /var/log/app/debug.log   then  df -h'],
  setup(g) {
    g.proc({ pid: 5512, user: 'app', cpu: 4.1, mem: 3.2, cmd: '/opt/inventory/bin/inventory-sync --debug' });
    g.file('/var/log/app/debug.log', { size: Math.round(47.1 * G), owner: 'app', ftype: 'ASCII text, with very long lines' });
    g.file('/var/log/app/app.log', { content: 'INFO sync ok\n', owner: 'app' });
    g.open('/var/log/app/debug.log', 5512);
  },
  onRm(g, abs) { if (abs === '/var/log/app/debug.log') return '🛑 PID 5512 still has this file open. If you delete it, the space is NOT freed until the app restarts (and you lose the log). Empty it instead.'; },
  check: g => { const n = g.get('/var/log/app/debug.log'); return !!n && n.size < M && g.diskPct() < 90; },
  reward: 'Disk back to 6% — the app never noticed.'
});

L.push({
  id: 'broken-symlink', tier: 'intermediate', title: 'Pointing Nowhere', host: 'dc1-app08', ip: '10.20.2.58',
  story: 'A cleanup script deleted old releases — including v2.3, which /opt/app/current still points to. The inventory-web service now fails to start. Release v2.4 is already on the server.',
  objective: 'Point /opt/app/current to /opt/app/releases/v2.4 and start inventory-web.',
  learn: ['ls -l', 'symlinks', 'ln -sfn'], code: 'LINK-OK',
  hints: ['ls -l /opt/app shows "current -> releases/v2.3". Does that folder still exist? ls /opt/app/releases', 'ln -s TARGET LINK makes a link. To replace an existing one add -f, and -n because it points to a folder. /opt/app needs sudo.', 'Run: sudo ln -sfn /opt/app/releases/v2.4 /opt/app/current   then   sudo systemctl start inventory-web'],
  setup(g) {
    g.file('/opt/app/releases/v2.4/bin/start', { content: '#!/bin/bash\nexec java -jar ../inventory-web.jar\n', perm: '-rwxr-xr-x' });
    g.file('/opt/app/releases/v2.4/inventory-web.jar', { size: 84 * M, ftype: 'Java archive data (JAR)' });
    g.file('/opt/app/releases/v2.2/bin/start', { content: '#!/bin/bash\n', perm: '-rwxr-xr-x' });
    g.link('/opt/app/current', 'releases/v2.3');
    g.service('inventory-web', { desc: 'Inventory web frontend', pid: 6120, ports: [8080], failed: true, cmd: '/opt/app/current/bin/start', since: 'Mon 2026-12-14 02:00:03 +03; 1h ago',
      onStart: gg => gg.exists('/opt/app/current/bin/start') ? null : 'inventory-web.service: Failed at step EXEC spawning /opt/app/current/bin/start: No such file or directory' });
    g.journal('inventory-web', ['Dec 14 02:00:01 dc1-app08 cleanup-releases[8812]: removed /opt/app/releases/v2.3', 'Dec 14 02:00:03 dc1-app08 systemd[6120]: inventory-web.service: Failed at step EXEC spawning /opt/app/current/bin/start: No such file or directory']);
  },
  check: g => g.service('inventory-web').active,
  reward: 'current → v2.4 and inventory-web is running.'
});

L.push({
  id: 'archive-logs', tier: 'intermediate', title: 'Send Logs to the Vendor', host: 'dc1-app07', ip: '10.20.2.57',
  story: 'The vendor wants all application logs from /var/log/app in ONE compressed file so they can upload it to their support portal.',
  objective: 'Create ~/app-logs.tar.gz containing the folder /var/log/app.',
  learn: ['tar -czf', 'tar -tzf'], code: 'TAR-OK',
  hints: ['tar packs files into one archive. c = create, z = gzip, f = file name.', 'tar -czf NAME.tar.gz FOLDER', 'Run: tar -czf ~/app-logs.tar.gz /var/log/app   then check with  tar -tzf ~/app-logs.tar.gz'],
  setup(g) {
    for (const f of ['app.log', 'app.log.1', 'sync.log', 'error.log']) g.file('/var/log/app/' + f, `2026-12-14 INFO ${f} sample line\n`.repeat(40));
  },
  check: g => { const n = g.get('~/app-logs.tar.gz'); return !!n && !!n.tar && n.tar.some(e => /var\/log\/app\/.+/.test(e.path)); },
  reward: 'Archive ready for the vendor portal.'
});

/* =============================== ADVANCED =============================== */

L.push({
  id: 'ipmi-fan', tier: 'advanced', title: 'Silent Fan', host: 'dc1-cmp14', ip: '10.20.3.44',
  story: 'The front LED of dc1-cmp14 is blinking amber. The OS looks fine — the problem is in the hardware. The BMC (iDRAC) keeps its own hardware event log.',
  objective: 'Use the BMC to find which fan failed and submit its sensor name (for example FAN2).',
  learn: ['ipmitool sel list', 'ipmitool sensor', 'BMC / iDRAC'], code: 'FAN5',
  hints: ['ipmitool talks to the BMC and needs root. Start with the event log: sudo ipmitool sel list', 'The SEL says a fan went critical but not which one. The sensor list shows each fan with its RPM.', 'Run: sudo ipmitool sensor | grep -i fan   — the one with 0 RPM is your answer.'],
  setup(g) {
    g.s.ipmi.sel.push('   3 | 12/14/2026 | 01:52:07 | Fan #0x34 | Lower Critical going low  | Asserted', '   4 | 12/14/2026 | 01:52:09 | Fan #0x34 | Fan redundancy lost        | Asserted');
    g.s.ipmi.sensors = [['Inlet Temp', '24.000', 'degrees C', 'ok'], ['Exhaust Temp', '44.000', 'degrees C', 'nc'], ['CPU1 Temp', '61.000', 'degrees C', 'ok'], ['FAN1', '7320.000', 'RPM', 'ok'], ['FAN2', '7320.000', 'RPM', 'ok'], ['FAN3', '7440.000', 'RPM', 'ok'], ['FAN4', '7200.000', 'RPM', 'ok'], ['FAN5', '0.000', 'RPM', 'cr'], ['FAN6', '7380.000', 'RPM', 'ok'], ['PS1 Status', '0x1', 'discrete', '0x0100'], ['PS2 Status', '0x1', 'discrete', '0x0100']];
  }
});

L.push({
  id: 'service-tag', tier: 'advanced', title: 'The Service Tag', host: 'dc1-cmp14', ip: '10.20.3.44',
  story: 'To ship the replacement fan, the vendor needs this server\'s serial number (service tag). The sticker on the chassis is unreadable.',
  objective: 'Read the system serial number from the firmware and submit it.',
  learn: ['dmidecode -s', 'ipmitool fru'], code: '7QJX9W3',
  hints: ['The BIOS stores hardware info in DMI tables. dmidecode reads them (needs root).', 'sudo dmidecode -t system shows manufacturer, model and serial.', 'Run: sudo dmidecode -s system-serial-number'],
  setup(g) { g.s.dmi['system-serial-number'] = '7QJX9W3'; g.s.ipmi.fru['Product Serial'] = '7QJX9W3'; }
});

L.push({
  id: 'raid-degraded', tier: 'advanced', title: 'RAID Degraded', host: 'dc1-db04', ip: '10.20.3.54',
  story: 'Monitoring says the software RAID-1 on dc1-db04 is DEGRADED. One of the two mirrored disks failed. The DC team will hot-swap it — but they need the SERIAL NUMBER to pull the right drive.',
  objective: 'Find which disk failed in /dev/md0 and submit its serial number.',
  learn: ['/proc/mdstat', 'mdadm --detail', 'smartctl -i'], code: 'WD-WX32D81EKP7N',
  hints: ['cat /proc/mdstat — [U_] means one mirror is missing; (F) marks the failed member.', 'sudo mdadm --detail /dev/md0 shows which device is "faulty". The partition sdb1 lives on disk /dev/sdb.', 'Run: sudo smartctl -i /dev/sdb   and submit the Serial Number.'],
  setup(g) {
    g.s.disks = [{ name: 'sda', size: '447.1G', parts: [{ name: 'sda1', size: '447G', md: 'md0' }] }, { name: 'sdb', size: '447.1G', parts: [{ name: 'sdb1', size: '447G' }] }, { name: 'nvme0n1', size: '50G', parts: [{ name: 'nvme0n1p1', size: '1G' }, { name: 'nvme0n1p2', size: '49G' }] }];
    g.s.mounts = [{ dev: '/dev/nvme0n1p2', mnt: '/', fstype: 'xfs' }, { dev: '/dev/nvme0n1p1', mnt: '/boot', fstype: 'xfs', size: 1014 * M, used: 312 * M }];
    g.s.md = { name: 'md0', level: 'raid1', size: '468.71 GiB', state: 'clean, degraded', devices: [{ dev: 'sda1', state: 'active sync' }, { dev: 'sdb1', state: 'faulty' }] };
    g.file('/proc/mdstat', 'Personalities : [raid1]\nmd0 : active raid1 sda1[0] sdb1[1](F)\n      491475968 blocks super 1.2 [2/1] [U_]\n      bitmap: 3/4 pages [12KB], 65536KB chunk\n\nunused devices: <none>\n');
    g.s.smart = {
      '/dev/sda': { model: 'WDC WD5003AZEX', serial: 'WD-WX12D71HJ2C9', health: 'PASSED', realloc: 0, hours: 21012 },
      '/dev/sdb': { model: 'WDC WD5003AZEX', serial: 'WD-WX32D81EKP7N', health: 'FAILED!', realloc: 2048, hours: 21009, pending: 312 },
      '/dev/nvme0n1': { model: 'SAMSUNG PM9A3', serial: 'S64FNE0R801122', health: 'PASSED', realloc: 0, hours: 9876 }
    };
    g.s.dmesg.push('[86211.102233] md/raid1:md0: Disk failure on sdb1, disabling device.', '[86211.102240] md/raid1:md0: Operation continuing on 1 devices.');
  }
});

L.push({
  id: 'smart-quiet-death', tier: 'advanced', title: 'The Quiet Dying Disk', host: 'dc1-stor02', ip: '10.20.3.62',
  story: 'Every disk on dc1-stor02 says "PASSED" — but read latency on one of them has been climbing for days. SMART health is a summary; the real story is in the attributes.',
  objective: 'Find the disk with a high Reallocated_Sector_Ct and submit its device name (for example SDA).',
  learn: ['lsblk', 'smartctl -A', 'Reallocated sectors'], code: 'SDC',
  hints: ['List the disks: lsblk. Then check each one: sudo smartctl -H /dev/sda … all PASSED?', 'sudo smartctl -A /dev/sdX shows attributes. A healthy disk has Reallocated_Sector_Ct = 0.', 'Check /dev/sda, sdb, sdc and sdd with  sudo smartctl -A  — the one with 1240 reallocated sectors is the answer.'],
  setup(g) {
    g.s.disks = [{ name: 'sda', size: '50G', parts: [{ name: 'sda1', size: '1G' }, { name: 'sda2', size: '49G' }] }, { name: 'sdb', size: '3.6T', parts: [] }, { name: 'sdc', size: '3.6T', parts: [] }, { name: 'sdd', size: '3.6T', parts: [] }];
    g.s.smart = {
      '/dev/sda': { model: 'SAMSUNG MZ7L3480', serial: 'S6KKNA0W411287', health: 'PASSED', realloc: 0, hours: 9876 },
      '/dev/sdb': { model: 'ST4000NM0035', serial: 'ZC1A8K2Q', health: 'PASSED', realloc: 0, hours: 30122, cap: '4,000,787,030,016 bytes [4.00 TB]' },
      '/dev/sdc': { model: 'ST4000NM0035', serial: 'ZC1A9F7M', health: 'PASSED', realloc: 1240, hours: 30118, pending: 88, cap: '4,000,787,030,016 bytes [4.00 TB]' },
      '/dev/sdd': { model: 'ST4000NM0035', serial: 'ZC1A7T3B', health: 'PASSED', realloc: 2, hours: 30120, cap: '4,000,787,030,016 bytes [4.00 TB]' }
    };
  }
});

L.push({
  id: 'nic-down', tier: 'advanced', title: 'Half a Bond', host: 'dc1-stor03', ip: '10.20.3.63',
  story: 'After switch maintenance, the storage network on dc1-stor03 runs on one link instead of two. The second port, ens1f1, was administratively shut down on the server side.',
  objective: 'Bring interface ens1f1 back up and confirm the link is detected.',
  learn: ['ip -br link', 'ip link set up', 'ethtool'], code: 'LINK-UP',
  hints: ['ip -br link shows each interface and its state.', 'Bringing an interface up needs root: sudo ip link set DEV up', 'Run: sudo ip link set ens1f1 up   then   ethtool ens1f1'],
  setup(g) { g.s.net.links.ens1f1.up = false; },
  check: g => g.s.net.links.ens1f1.up,
  reward: 'ens1f1 is UP, link detected — storage traffic is redundant again.'
});

L.push({
  id: 'wrong-speed', tier: 'advanced', title: 'Slow Lane', host: 'dc1-cmp21', ip: '10.20.3.71',
  story: 'Backups on dc1-cmp21 are 25× slower than usual. All four ports should run at 25000 Mb/s. One of them negotiated a lower speed — usually a bad cable or transceiver.',
  objective: 'Find the interface running at the wrong speed and submit its name (for example ENS1F0).',
  learn: ['ethtool', 'ethtool -S', 'ip -br link'], code: 'ENS2F0',
  hints: ['List interfaces: ip -br link', 'ethtool IFACE shows "Speed:". Check each port.', 'Run ethtool on ens1f0, ens1f1, ens2f0 and ens2f1. One says 1000Mb/s (and ethtool -S shows CRC errors).'],
  setup(g) {
    g.s.net.links.ens2f0 = { up: true, carrier: true, ip: null, mac: '3c:ec:ef:1b:10:20', speed: 1000, mtu: 9000, crc: 184223 };
    g.s.net.links.ens2f1 = { up: true, carrier: true, ip: null, mac: '3c:ec:ef:1b:10:21', speed: 25000, mtu: 9000, crc: 0 };
  }
});

L.push({
  id: 'missing-gateway', tier: 'advanced', title: 'No Way Out', host: 'dc1-cmp31', ip: '10.20.3.81',
  story: 'A network script crashed during boot. dc1-cmp31 can talk to servers on its own subnet, but nothing outside it — not even the NTP server at 10.20.0.5.',
  objective: 'Restore the default route via the gateway 10.20.3.1 so ping 10.20.0.5 works.',
  learn: ['ip route', 'ip route add default', 'ping'], code: 'ROUTE-OK',
  hints: ['Compare: ping 10.20.3.1 (same subnet) vs ping 10.20.0.5. Then look at ip route.', 'There is no "default via …" line. Adding routes needs root.', 'Run: sudo ip route add default via 10.20.3.1 dev ens1f0   then  ping 10.20.0.5'],
  setup(g) { g.s.net.routes = g.s.net.routes.filter(r => r.dst !== 'default'); g.s.gw = '10.20.3.1'; },
  check: g => g.s.net.routes.some(r => r.dst === 'default' && r.via === '10.20.3.1'),
  reward: 'Default route restored — the server can reach other networks again.'
});

L.push({
  id: 'time-drift', tier: 'advanced', title: 'Time Is Wrong', host: 'dc1-auth01', ip: '10.20.3.11',
  story: 'Users can\'t log in to the authentication server: their tokens are "from the future". This server\'s clock is 16 minutes behind. Kerberos and TLS hate clock skew.',
  objective: 'Turn time synchronisation back on — and make sure it stays on after reboots.',
  learn: ['timedatectl', 'chronyd', 'systemctl enable --now'], code: 'TIME-SYNC',
  hints: ['timedatectl shows "System clock synchronized" and "NTP service".', 'The NTP client on RHEL is chronyd. It must be running AND enabled.', 'Run: sudo systemctl enable --now chronyd   (or sudo timedatectl set-ntp true), then timedatectl'],
  setup(g) { const c = g.service('chronyd'); c.active = false; c.enabled = false; c.since = 'Fri 2026-12-11 22:10:02 +03; 3 days ago'; g.s.flags.driftMin = 16; g.s.procs = g.s.procs.filter(p => p.pid !== 812); g.s.listen = g.s.listen.filter(l => l.pid !== 812); },
  check: g => g.service('chronyd').active && g.service('chronyd').enabled,
  reward: 'Clock synchronised with ntp.dc1.local — logins work again.'
});

L.push({
  id: 'firewall-http', tier: 'advanced', title: 'Blocked at the Door', host: 'dc1-web06', ip: '10.20.3.16',
  story: 'nginx on dc1-web06 is running and curl localhost works — but nobody from outside can reach the site. The local firewall (firewalld) only allows SSH.',
  objective: 'Allow HTTP through firewalld permanently AND in the running config.',
  learn: ['firewall-cmd --list-all', '--add-service', '--permanent', '--reload'], code: 'FW-OPEN',
  hints: ['See what is allowed: sudo firewall-cmd --list-all', 'Rules added without --permanent vanish on reload/reboot. Rules added only with --permanent are not active until --reload.', 'Run: sudo firewall-cmd --add-service=http --permanent   then   sudo firewall-cmd --reload'],
  setup(g) { g.service('nginx', { desc: 'The nginx HTTP and reverse proxy server', ports: [80], pid: 6011 }); g.start('nginx'); },
  check: g => g.s.fw.runtime.includes('http') && g.s.fw.perm.includes('http'),
  reward: 'HTTP is open now and will stay open after a reboot.'
});

L.push({
  id: 'selinux-403', tier: 'advanced', title: '403 Forbidden', host: 'dc1-web07', ip: '10.20.3.17',
  story: 'A developer built the new status page in his home folder and MOVED it into /usr/share/nginx/html. Permissions look fine, yet nginx returns 403 Forbidden. Rumour says SELinux is to blame.',
  objective: 'Fix the SELinux label of the web files so curl localhost returns the page. Do NOT disable SELinux.',
  learn: ['curl', 'ls -Z', 'getenforce', 'restorecon -Rv'], code: 'SE-LABEL',
  hints: ['curl localhost → 403. getenforce → Enforcing. Compare labels: ls -Z /usr/share/nginx/html', 'Files MOVED (mv) keep their old label (user_home_t). nginx may only read httpd_sys_content_t. restorecon resets labels to the correct defaults.', 'Run: sudo restorecon -Rv /usr/share/nginx/html   then  curl localhost'],
  setup(g) {
    g.service('nginx', { desc: 'The nginx HTTP and reverse proxy server', ports: [80], pid: 6011 }); g.start('nginx');
    g.file('/usr/share/nginx/html/index.html', { content: '<h1>DC1 Status v2: ALL SYSTEMS OPERATIONAL</h1>\n', ctx: 'user_home_t', owner: 'root' });
    g.file('/var/log/audit/audit.log', { content: 'type=SERVICE_START msg=audit(1734139200.001:700): unit=nginx comm="systemd" res=success\n', perm: '-rw-------' });
  },
  check: g => { const n = g.get('/usr/share/nginx/html/index.html'); return !!n && !n.ctx && g.s.selinux === 'Enforcing'; },
  reward: 'Labels restored — nginx serves the page and SELinux stays Enforcing.'
});

L.push({
  id: 'ecc-dimm', tier: 'advanced', title: 'Memory Errors', host: 'dc1-cmp22', ip: '10.20.3.72',
  story: 'dc1-cmp22 rebooted twice this week. The OS logs are clean, but the kernel ring buffer shows hardware trouble. The DC team needs the exact DIMM slot to replace.',
  objective: 'Find which memory slot (DIMM) is reporting errors and submit it as DIMM-<slot> (for example DIMM-A1).',
  learn: ['dmesg', 'grep -i', 'EDAC', 'dmidecode -t memory'], code: 'DIMM-B2',
  hints: ['The kernel logs hardware errors. dmesg shows its messages.', 'dmesg | grep -i error  — look for EDAC lines (EDAC = Error Detection And Correction).', 'The EDAC lines name the slot in brackets. Submit DIMM-<slot>.'],
  setup(g) {
    g.s.dmesg.push('[ 8811.204512] mce: [Hardware Error]: Machine check events logged', '[ 8811.204533] EDAC MC1: 1 CE memory read error on CPU_SrcID#1_Ha#0_Chan#1_DIMM#0 (channel:1 slot:0 page:0x4f2a1 offset:0x480 grain:32 syndrome:0x0 - err_code:0x0000:0x009f socket:1 ha:0 channel_mask:2 rank:0 DIMM_B2)', '[ 9030.118274] EDAC MC1: 214 CE memory read error on CPU_SrcID#1_Ha#0_Chan#1_DIMM#0 (DIMM_B2)', '[ 9932.551002] EDAC MC1: 1 UE memory read error on CPU_SrcID#1_Ha#0_Chan#1_DIMM#0 (DIMM_B2)');
    g.s.ipmi.sel.push('   3 | 12/13/2026 | 22:41:10 | Memory #0x02 | Correctable ECC | Asserted', '   4 | 12/14/2026 | 01:47:31 | Memory #0x02 | Uncorrectable ECC | Asserted');
  }
});

L.push({
  id: 'mount-data', tier: 'advanced', title: 'Where Did /data Go?', host: 'dc1-bkp02', ip: '10.20.3.28',
  story: 'After a reboot the backup agent writes into an EMPTY /data folder on the small root disk instead of the 1.8 TB backup disk. The disk is fine — it simply wasn\'t mounted.',
  objective: 'Mount the backup disk on /data. (The correct entry is already in /etc/fstab.)',
  learn: ['lsblk', 'mount', '/etc/fstab', 'df -h'], code: 'MOUNT-OK',
  hints: ['lsblk shows disks and where they are mounted. Is sdb1 mounted anywhere?', 'cat /etc/fstab shows what SHOULD be mounted. mount needs root.', 'Run: sudo mount /dev/sdb1 /data   (or sudo mount -a)   then  df -h'],
  setup(g) {
    g.s.disks.push({ name: 'sdb', size: '1.8T', model: 'ST2000NM', parts: [{ name: 'sdb1', size: '1.8T' }] });
    g.file('/etc/fstab', g.read('/etc/fstab') + '/dev/sdb1   /data   xfs   defaults   0 0\n');
    const dev = { type: 'dir', perm: 'drwxr-xr-x', owner: 'root', mtime: 'Dec 13 23:00', children: {
      'README.txt': { type: 'file', content: 'DC1 backup volume (sdb1)\n', size: 26, perm: '-rw-r--r--', owner: 'root', mtime: 'Nov 03 01:00' },
      'dc1-db01': { type: 'dir', perm: 'drwxr-xr-x', owner: 'root', mtime: 'Dec 13 23:00', children: { 'full-2026-12-13.tar.gz': { type: 'file', content: '', size: Math.round(312 * G), perm: '-rw-r--r--', owner: 'root', mtime: 'Dec 13 23:58', ftype: 'gzip compressed data' } } }
    } };
    g.s.devfs['/dev/sdb1'] = dev;
    g.s.mountInfo = { '/dev/sdb1': { size: Math.round(1.8 * 1024 * G), used: Math.round(1.1 * 1024 * G) } };
    g.service('backup-agent', { desc: 'DC1 backup agent', pid: 7300, failed: true, since: 'Mon 2026-12-14 01:12:00 +03; 2h ago' });
    g.journal('backup-agent', ['Dec 14 01:12:00 dc1-bkp02 backup-agent[7300]: ERROR /data is not a mount point — refusing to write backups to the root disk']);
  },
  check: g => g.s.mounts.some(m => m.mnt === '/data' && m.dev === '/dev/sdb1'),
  reward: '/data is mounted (1.8 TB) — backups land on the right disk again.'
});

L.push({
  id: 'restore-config', tier: 'advanced', title: 'Restore from Backup', host: 'dc1-web08', ip: '10.20.3.18',
  story: 'A broken automation job emptied /etc/nginx/nginx.conf (0 bytes) and nginx died. Luckily there is a nightly config backup in /backup/nginx/.',
  objective: 'Restore nginx.conf from the newest backup, test it, and start nginx.',
  learn: ['ls -l', 'cp', 'nginx -t', 'systemctl restart'], code: 'RESTORED',
  hints: ['ls -l /etc/nginx shows nginx.conf is 0 bytes. ls -l /backup/nginx shows the backups.', 'Copy the newest backup over the broken file (needs sudo), then sudo nginx -t.', 'Run: sudo cp /backup/nginx/nginx.conf.2026-12-13 /etc/nginx/nginx.conf  →  sudo nginx -t  →  sudo systemctl start nginx'],
  setup(g) {
    g.file('/etc/nginx/nginx.conf', '');
    g.file('/backup/nginx/nginx.conf.2026-12-11', g.read('/etc/nginx/mime.types') ? 'user nginx;\nworker_processes auto;\n\nevents {\n    worker_connections 512;\n}\n\nhttp {\n    server {\n        listen 80;\n        root /usr/share/nginx/html;\n    }\n}\n' : '');
    g.file('/backup/nginx/nginx.conf.2026-12-13', 'user nginx;\nworker_processes auto;\nerror_log /var/log/nginx/error.log;\n\nevents {\n    worker_connections 1024;\n}\n\nhttp {\n    include /etc/nginx/mime.types;\n    server {\n        listen 80;\n        server_name _;\n        root /usr/share/nginx/html;\n        index index.html;\n    }\n}\n');
    g.service('nginx', { desc: 'The nginx HTTP and reverse proxy server', ports: [80], pid: 6011, failed: true, since: 'Mon 2026-12-14 02:40:00 +03; 20min ago' });
    g.journal('nginx', ['Dec 14 02:40:00 dc1-web08 nginx[6011]: nginx: [emerg] no "events" section in configuration', 'Dec 14 02:40:00 dc1-web08 systemd[1]: Failed to start The nginx HTTP and reverse proxy server.']);
  },
  check: g => g.service('nginx').active,
  reward: 'Config restored from backup — nginx is serving again.'
});

const BOSS_CONF = `user nginx;
worker_processes auto;
error_log /var/log/nginx/error.log;

events {
    worker_connections 1024;
}

http {
    server {
        listen 80;
        server_name _;
        root /usr/share/nginx/html
        index index.html;
    }
}
`;
L.push({
  id: 'perfect-storm', tier: 'advanced', title: 'The Perfect Storm', host: 'dc1-web09', ip: '10.20.3.19',
  story: 'Final boss. The main portal dc1-web09 is down and three things went wrong at once: the disk filled up, someone broke the nginx config, and the firewall was reset. Fix ALL of it.',
  objective: 'Free the disk, fix nginx.conf, start nginx, and open HTTP in the firewall (permanently).',
  learn: ['df -h', 'truncate', 'nginx -t', 'sed -i', 'systemctl', 'firewall-cmd'], code: 'SENIOR-ENGINEER',
  hints: ['Go in order: df -h → find the huge file (sudo du -sh /var/log/*) → empty it with sudo truncate -s 0.', 'sudo nginx -t shows the config error (a missing ;). Fix it with sudo sed -i … then sudo systemctl start nginx.', "Commands: sudo truncate -s 0 /var/log/nginx/debug.log · sudo sed -i 's|nginx/html$|nginx/html;|' /etc/nginx/nginx.conf · sudo systemctl start nginx · sudo firewall-cmd --add-service=http --permanent · sudo firewall-cmd --reload"],
  setup(g) {
    g.file('/var/log/nginx/debug.log', { size: Math.round(47.6 * G), owner: 'nginx', ftype: 'ASCII text' });
    g.file('/var/log/nginx/error.log', { content: '2026/12/14 02:51:10 [emerg] 6011#0: open() "/var/log/nginx/access.log" failed (28: No space left on device)\n', owner: 'nginx' });
    g.file('/etc/nginx/nginx.conf', BOSS_CONF);
    g.service('nginx', { desc: 'The nginx HTTP and reverse proxy server', ports: [80], pid: 6011, failed: true, since: 'Mon 2026-12-14 02:51:10 +03; 10min ago',
      onStart: gg => gg.diskPct() >= 98 ? 'nginx: [emerg] open() "/var/log/nginx/error.log" failed (28: No space left on device)' : null });
    g.journal('nginx', ['Dec 14 02:51:10 dc1-web09 nginx[6011]: nginx: [emerg] open() "/var/log/nginx/access.log" failed (28: No space left on device)', 'Dec 14 02:51:10 dc1-web09 systemd[1]: Failed to start The nginx HTTP and reverse proxy server.']);
    g.s.flags.allowLogRm = false;
  },
  check: g => g.service('nginx').active && g.s.fw.runtime.includes('http') && g.s.fw.perm.includes('http') && g.diskPct() < 90,
  reward: 'Disk freed, config fixed, nginx running, firewall open. The portal is back. You are officially a senior engineer. 🏆'
});

window.DCNS_LEVELS = L;
})();
