# 🌙 DC Night Shift — a Linux escape room

**Learn real Linux troubleshooting by fixing 50 data-center incidents, from easy to advanced. Runs in the browser — no install, no signup, no server.**

![DC Night Shift screenshot](docs/screenshot.png)

▶ **Play it here:** `[https://shah-pasha.github.io/dc-night-shift](https://shah-pasha.github.io/dc-night-shift/)`

It's 03:00 and you're the only engineer on the night shift. Servers are throwing alerts. You type **real Linux commands** into a realistic terminal to find hidden files, search logs, free full disks, fix permissions, restart services, read hardware health, repair networking and more. Every fix reveals an access code — `submit` it to move on.

## Why this exists

I work in data-center operations. Most Linux tutorials teach commands one by one; real incidents need you to *combine* them under pressure. This game teaches the commands **through the incidents you actually meet on the job**, with safe guard-rails: try `rm -rf /` and see what happens. 🙂

## Features

- **50 levels in 3 tiers** — Easy (trainee) → Intermediate (engineer) → Advanced (senior)
- **100+ simulated commands** — `grep`, `awk`, `sed`, `find`, `du`, `systemctl`, `journalctl`, `ss`, `lsof`, `ip`, `firewall-cmd`, `restorecon`, `ipmitool`, `smartctl`, `mdadm`, `dmidecode`, `tar` and more
- **Pipes and redirection** — `grep … | sort | uniq -c | sort -rn`, `>>`, `| sudo tee -a`
- **Realistic behaviour** — permissions, `sudo`, services that fail with real-looking errors, SELinux labels, RAID, routing
- **Teaches good habits** — warns when you overwrite with `>`, delete logs during an incident, use `kill -9` first, or try to disable SELinux
- **Hints** for every level (3 per level — the last one is the answer) and `man` pages
- **Works on phones** — extra keys bar for Tab, ↑, `|` and Enter
- **Progress saved** in your browser
- **Easy to extend** — every level lives in [`levels.js`](levels.js)

## The 50 incidents

### 🟢 Easy — Trainee (16 levels)

| # | Incident | You learn |
|---|---|---|
| 1 | The Hidden Ticket | `ls` `ls -a` `cat` |
| 2 | Find the Rack | `cd` `pwd` `ls` `cd ..` |
| 3 | Lost in the Tree | `pwd` `cd` `cd ~` |
| 4 | The Last Line | `tail` `tail -n` |
| 5 | Read the Header | `head` `head -n` |
| 6 | Needle in the Log | `grep` `wc -l` |
| 7 | Case Matters | `grep -i` |
| 8 | Count the Warnings | `grep -c` `| wc -l` |
| 9 | Lost RMA Form | `find -name` `2>/dev/null` |
| 10 | What's My IP? | `hostname -I` `ip a` |
| 11 | The Biggest Crash | `ls -lh` `ls -lS` |
| 12 | Report Folder | `mkdir -p` `touch` |
| 13 | Backup Before You Touch | `cp` |
| 14 | Typo in the Name | `mv` |
| 15 | How Long Up? | `uptime` |
| 16 | Alert Pile-Up | `ls` `| wc -l` `pipes` |

### 🟠 Intermediate — Engineer (20 levels)

| # | Incident | You learn |
|---|---|---|
| 17 | The Locked Script | `ls -l` `chmod +x` `./script` |
| 18 | Key Too Open | `ssh` `chmod 600` `ls -l` |
| 19 | Not Your File | `ls -l` `sudo chown` `owner:group` |
| 20 | The Dead Web Server | `systemctl status` `journalctl -u` `sudo systemctl start` `curl` |
| 21 | Survive the Reboot | `systemctl is-enabled` `systemctl enable` |
| 22 | Disk Full | `df -h` `du -sh` `find -size` `file` `rm` |
| 23 | Runaway Process | `top` `ps aux` `sensors` `sudo kill` |
| 24 | Memory Hog | `free -h` `ps aux --sort=-%mem` `kill` |
| 25 | Why Did It Crash? | `systemctl --failed` `journalctl -u` `journalctl -n` |
| 26 | Append, Don't Overwrite | `echo` `>> (append)` `> vs >>` |
| 27 | Name Not Known | `/etc/hosts` `sudo tee -a` `getent hosts` |
| 28 | Who Is Knocking? | `sudo grep` `awk` `sort` `uniq -c` `sort -rn` |
| 29 | Port 80 Is Busy | `ss -tulnp` `lsof -i` `kill` `systemctl start` |
| 30 | One Typo Away | `nginx -t` `sed -i` `s/old/new/` |
| 31 | The Midnight Deleter | `crontab -l` `grep -v` `crontab -` |
| 32 | New Colleague | `useradd -m -G` `passwd` `id` |
| 33 | Who Pulled the Plug? | `last` `last reboot` `uptime` |
| 34 | The Log That Ate the Disk | `lsof` `truncate -s 0` `df -h` |
| 35 | Pointing Nowhere | `ls -l` `symlinks` `ln -sfn` |
| 36 | Send Logs to the Vendor | `tar -czf` `tar -tzf` |

### 🔴 Advanced — Senior (14 levels)

| # | Incident | You learn |
|---|---|---|
| 37 | Silent Fan | `ipmitool sel list` `ipmitool sensor` `BMC / iDRAC` |
| 38 | The Service Tag | `dmidecode -s` `ipmitool fru` |
| 39 | RAID Degraded | `/proc/mdstat` `mdadm --detail` `smartctl -i` |
| 40 | The Quiet Dying Disk | `lsblk` `smartctl -A` `Reallocated sectors` |
| 41 | Half a Bond | `ip -br link` `ip link set up` `ethtool` |
| 42 | Slow Lane | `ethtool` `ethtool -S` `ip -br link` |
| 43 | No Way Out | `ip route` `ip route add default` `ping` |
| 44 | Time Is Wrong | `timedatectl` `chronyd` `systemctl enable --now` |
| 45 | Blocked at the Door | `firewall-cmd --list-all` `--add-service` `--permanent` `--reload` |
| 46 | 403 Forbidden | `curl` `ls -Z` `getenforce` `restorecon -Rv` |
| 47 | Memory Errors | `dmesg` `grep -i` `EDAC` `dmidecode -t memory` |
| 48 | Where Did /data Go? | `lsblk` `mount` `/etc/fstab` `df -h` |
| 49 | Restore from Backup | `ls -l` `cp` `nginx -t` `systemctl restart` |
| 50 | The Perfect Storm | `df -h` `truncate` `nginx -t` `sed -i` `systemctl` `firewall-cmd` |

## Stuck? Read the walkthrough

[`walkthrough.html`](walkthrough.html) explains every level step by step: the commands, why they work, where you'll meet the problem in a real data center, and a pro tip. Solutions are hidden until you click.

## Run it locally

No build step. Download the repo and open `index.html` in any browser. That's it.

## Put it online for free (GitHub Pages)

1. Fork or upload this repo to GitHub (public).
2. Go to **Settings → Pages**.
3. Under **Branch**, pick `main` and `/ (root)`, then **Save**.
4. After a minute your game is live at `https://<your-username>.github.io/dc-night-shift/`.
5. Optional: put that link in `GITHUB_URL` at the top of `engine.js` so it shows in the footer and the "Copy result" text.

## Add your own level

Levels are plain JavaScript objects in [`levels.js`](levels.js). A simple "find the code" level needs no programming at all:

```js
L.push({
  id: 'lost-config', tier: 'easy', title: 'Lost Config',
  story: 'The switch config backup is hidden somewhere under /backup.',
  objective: 'Find the file ending in .bak and read it.',
  learn: ['find -name'],
  code: 'FOUND-IT',
  hints: ['find searches folders', 'find /backup -name "*.bak"', 'cat the file it prints'],
  files: { '/backup/net/sw01.cfg.bak': 'hostname sw01\naccess code: FOUND-IT\n' }
});
```

Want a "fix it" level (start a service, change a permission, mount a disk…)? See **[CONTRIBUTING.md](CONTRIBUTING.md)**. Pull requests with new incidents are very welcome!

## Project structure

```
index.html    page layout and styles
engine.js     the simulated Linux shell and game logic
levels.js     all 50 incidents  ← add yours here
walkthrough.html  step-by-step solutions + real-world scenarios
docs/         screenshot for this README
```

## Disclaimer

Everything is simulated in your browser. Host names, tickets and people in the stories are fictional. Commands behave like RHEL 9 but are simplified for learning — always follow your own company's procedures on real systems.

## License

[MIT](LICENSE) © 2026 Shah Pasha Quadri
