---
title: 'Nmap recon pipeline for serious bug hunting'
description: 'A structured workflow for asset discovery, port analysis, and turning noisy scans into high-signal targets.'
tags: ['recon', 'nmap', 'methodology']
difficulty: 'intermediate'
pubDate: 2026-11-02
---

## Why a pipeline beats a one-liner

Most hunters run `nmap -sV` and stop. The goal here is repeatability: the same scan,
parsed the same way, every time.

## Phase 1 — discovery

Start with a fast sweep across your target range:

```bash
nmap -sn -T4 10.10.0.0/24 -oA sweep
```

## Phase 2 — deep enumeration

For every live host, follow up with version and script detection:

```bash
nmap -sV -sC -p- --min-rate 2000 <host> -oA deep/<host>
```

## Phase 3 — triage

Sort by what actually matters:

1. Anything authenticated that accepts defaults
2. Admin surfaces exposed to the wrong interface
3. Version noise only where it maps to a known CVE

## Notes for the future

Pipe results into a small parser that tags findings by confidence. The same JSON
format will later feed the Labs graph on this site.
