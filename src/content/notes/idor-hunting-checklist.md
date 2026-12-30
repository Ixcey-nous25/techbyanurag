---
title: 'IDOR hunting: a checklist that still works'
description: 'Object-level authorization failures remain the most common high finding. Here is the systematic way to find them.'
tags: ['idor', 'web', 'methodology']
difficulty: 'beginner'
pubDate: 2026-09-18
---

## The pattern

Every endpoint that takes an identifier is a candidate. The question is never
"can I read it" but "can I read *someone else's*".

## The checklist

- Swap UUIDs between two test accounts on every endpoint
- Watch for encoded or sequential IDs in API responses, not just URLs
- Test the *write* paths too — DELETE and PUT are forgotten more than GET
- Check secondary identifiers: email in body params, filenames, tenant slugs

## Escalation mindset

An IDOR that reads a username is low. An IDOR that reads an invoice, resets an MFA
secret, or dumps a tenant's records is a report worth writing.

## Documenting it

Show the request from account A, the response for account B, and one sentence on
business impact. That is the whole report.
