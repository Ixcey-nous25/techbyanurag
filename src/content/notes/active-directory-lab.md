---
title: 'Setting up an Active Directory lab for attack practice'
description: 'A minimal but realistic home lab: one DC, two workstations, and the attack paths worth rehearsing.'
tags: ['active-directory', 'home-lab', 'windows']
difficulty: 'advanced'
pubDate: 2026-06-05
---

## The minimal topology

- One Windows Server as the Domain Controller
- Two Windows 10/11 endpoints, one with a local admin weakness
- A Linux attacker box on the same isolated host-only network

## First attack paths to rehearse

1. **Kerberoasting** — any authenticated domain user to service account hash
2. **AS-REP roasting** — misconfigured accounts with no preauth
3. **NTLM relay** — coercion plus a relay to the DC
4. **Unconstrained delegation** — when it exists and how to spot it

## Keep it honest

Resist the urge to install every vulnerable service. A lab with three deliberate
misconfigurations teaches more than one with thirty.
