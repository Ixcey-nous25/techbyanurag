import { t as __exportAll } from "./rolldown-runtime_D3KUYPsf.mjs";
import { S as addAttribute, _ as renderTemplate, l as renderComponent, v as maybeRenderHead } from "./server_CYv7wWA5.mjs";
import { n as $$SiteHeader, r as $$BaseLayout, s as createComponent, t as $$SiteFooter } from "./SiteFooter_Dx6J8yQD.mjs";
import { t as $$Icon } from "./Icon_D5tk81u8.mjs";
// src/components/Hero.astro
var $$Hero = createComponent(($$result, $$props, $$slots) => {
	return renderTemplate`${maybeRenderHead($$result)}<section class="relative overflow-hidden"><div class="grid-bg absolute inset-0" aria-hidden="true"></div><div class="relative mx-auto max-w-6xl px-4 pb-20 pt-20 sm:px-6 sm:pt-28 md:pb-28 md:pt-36"><p class="mb-4 inline-flex items-center gap-2 rounded-full border border-mint-500/30 bg-mint-500/10 px-3 py-1 font-mono text-xs text-mint-300"><span class="h-1.5 w-1.5 animate-pulse rounded-full bg-mint-400"></span>offensive security · open for collaboration</p><h1 class="max-w-3xl font-display text-4xl font-700 leading-tight tracking-tight text-slate-50 sm:text-5xl md:text-6xl">Breaking systems <span class="text-glow text-mint-400">so they can't be broken.</span></h1><p class="mt-6 max-w-xl text-base text-slate-400 sm:text-lg">I'm Anurag — a security researcher mapping vulnerabilities, hardening infrastructure, and documenting every lesson along the way.</p><div class="mt-8 flex flex-col gap-3 sm:flex-row"><a href="#victories" class="inline-flex items-center justify-center rounded-md bg-mint-500 px-5 py-2.5 font-mono text-sm font-500 text-ink-950 transition hover:bg-mint-400 hover:shadow-[0_0_24px_rgba(52,211,153,0.35)]">View victories</a><a href="/labs" class="inline-flex items-center justify-center rounded-md border border-ink-600 px-5 py-2.5 font-mono text-sm text-slate-300 transition hover:border-mint-500/50 hover:text-mint-300">Explore the labs</a></div><dl class="mt-16 grid grid-cols-2 gap-4 sm:grid-cols-4">${[
		{
			k: "CVEs",
			v: "12+"
		},
		{
			k: "Programs",
			v: "30+"
		},
		{
			k: "Hall of Fames",
			v: "8"
		},
		{
			k: "Notes Published",
			v: "40+"
		}
	].map(({ k, v }) => renderTemplate`<div class="rounded-lg border border-ink-700/80 bg-ink-900/60 p-4 transition hover:border-mint-500/40"><dd class="font-display text-2xl font-600 text-mint-400 sm:text-3xl">${v}</dd><dt class="mt-1 font-mono text-xs text-slate-500">${k}</dt></div>`)}</dl></div></section>`;
}, "/src/components/Hero.astro", void 0);
// src/components/Background.astro
var $$Background = createComponent(($$result, $$props, $$slots) => {
	return renderTemplate`${maybeRenderHead($$result)}<section id="background" class="scroll-mt-20 border-t border-ink-700/40 py-20 md:py-28"><div class="mx-auto max-w-6xl px-4 sm:px-6"><p class="font-mono text-xs text-mint-400">// 01 — background</p><h2 class="mt-2 font-display text-3xl font-600 text-slate-50 sm:text-4xl">The path so far</h2><ol class="mt-12 space-y-0 border-l border-ink-600">${[
		{
			year: "2022",
			title: "Foundations",
			body: "Started with networking fundamentals, Linux internals, and scripting. First home lab, first CTF, first taste of a shell I was not supposed to have."
		},
		{
			year: "2023",
			title: "Offensive craft",
			body: "Moved into web exploitation and active directory attacks. Grinded HTB and TryHackMe, reached top ranks, and began reporting real findings."
		},
		{
			year: "2024",
			title: "First victories",
			body: "First valid CVE, first bug bounty payouts, first hall of fame recognitions. Shifted from following methodology to building my own recon pipeline."
		},
		{
			year: "2026",
			title: "Anurag Network studio",
			body: "Formalized research into a brand: vulnerability breakdowns, public tooling, and structured study notes for the next generation of attackers-turned-defenders."
		}
	].map((item) => renderTemplate`<li class="group relative pl-8 pb-12 last:pb-0"><span class="absolute -left-[7px] top-1 h-3.5 w-3.5 rounded-full border-2 border-mint-500 bg-ink-950 transition group-hover:bg-mint-500 group-hover:shadow-[0_0_12px_rgba(52,211,153,0.6)]"></span><p class="font-mono text-xs text-mint-400">${item.year}</p><h3 class="mt-1 font-display text-lg font-500 text-slate-100">${item.title}</h3><p class="mt-2 max-w-2xl text-sm text-slate-400">${item.body}</p></li>`)}</ol></div></section>`;
}, "/src/components/Background.astro", void 0);
// src/components/Victories.astro
var $$Victories = createComponent(($$result, $$props, $$slots) => {
	const victories = [
		{
			severity: "Critical",
			title: "Pre-auth RCE in enterprise file manager",
			detail: "Chained an unauthenticated path traversal with a deserialization flaw to achieve remote code execution. Patched within 72 hours of disclosure.",
			tag: "CVE-2025-XXXX",
			tone: "alert"
		},
		{
			severity: "High",
			title: "IDOR exposing tenant financial records",
			detail: "Sequential object references on an internal reporting API allowed cross-tenant access. Reported with a working PoC and remediation guidance.",
			tag: "Private program",
			tone: "warn"
		},
		{
			severity: "High",
			title: "Auth bypass in SSO handshake",
			detail: "Signature verification dropped during token exchange, permitting full account takeover on enterprise accounts via crafted SAML responses.",
			tag: "Hall of Fame",
			tone: "alert"
		},
		{
			severity: "Medium",
			title: "Stored XSS in multi-tenant CMS",
			detail: "Sanitizer bypass via SVG upload led to persistent script execution against admin sessions. Escalated to session hijack in the PoC.",
			tag: "Bounty",
			tone: "signal"
		},
		{
			severity: "Medium",
			title: "Subdomain takeover chain",
			detail: "Dangling CNAME records across three acquisition properties, escalated into cookie-scoping abuse against the primary domain.",
			tag: "Bounty",
			tone: "signal"
		},
		{
			severity: "Low",
			title: "Rate-limit bypass on OTP flow",
			detail: "Header rotation and endpoint aliasing defeated throttling, enabling account enumeration. Fixed with server-side fingerprinting.",
			tag: "Private program",
			tone: "mint"
		}
	];
	const toneMap = {
		alert: "border-alert-400/40 text-alert-400",
		warn: "border-warn-400/40 text-warn-400",
		signal: "border-signal-400/40 text-signal-400",
		mint: "border-mint-500/40 text-mint-400"
	};
	return renderTemplate`${maybeRenderHead($$result)}<section id="victories" class="scroll-mt-20 border-t border-ink-700/40 py-20 md:py-28"><div class="mx-auto max-w-6xl px-4 sm:px-6"><p class="font-mono text-xs text-mint-400">// 02 — victories</p><h2 class="mt-2 font-display text-3xl font-600 text-slate-50 sm:text-4xl">Confirmed findings</h2><p class="mt-3 max-w-xl text-sm text-slate-400">A selection of validated vulnerabilities across bounty programs, private disclosures, and research.</p><div class="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">${victories.map((v) => renderTemplate`<article${addAttribute(`group flex flex-col rounded-xl border bg-ink-900/60 p-5 transition duration-200 hover:-translate-y-1 hover:bg-ink-850 ${toneMap[v.tone].split(" ")[0]}`, "class")}><div class="flex items-center justify-between gap-2"><span${addAttribute(`rounded-full border px-2.5 py-0.5 font-mono text-[11px] ${toneMap[v.tone]}`, "class")}>${v.severity}</span><span class="font-mono text-[11px] text-slate-500">${v.tag}</span></div><h3 class="mt-4 font-display text-base font-500 leading-snug text-slate-100">${v.title}</h3><p class="mt-2 text-sm text-slate-400">${v.detail}</p></article>`)}</div></div></section>`;
}, "/src/components/Victories.astro", void 0);
// src/components/Focus.astro
var $$Focus = createComponent(($$result, $$props, $$slots) => {
	return renderTemplate`${maybeRenderHead($$result)}<section id="focus" class="scroll-mt-20 border-t border-ink-700/40 py-20 md:py-28"><div class="mx-auto max-w-6xl px-4 sm:px-6"><p class="font-mono text-xs text-mint-400">// 03 — focus</p><h2 class="mt-2 font-display text-3xl font-600 text-slate-50 sm:text-4xl">Technical focus</h2><div class="mt-10 grid gap-4 md:grid-cols-3">${[
		{
			icon: "target",
			title: "Web exploitation",
			body: "Deep-dive analysis of modern web stacks: auth flows, business logic, deserialization, and the forgotten endpoints nobody watches."
		},
		{
			icon: "terminal",
			title: "Network & infrastructure",
			body: "From packet to perimeter: Active Directory attack paths, segmentation review, and the misconfigurations that outlive every firewall rule."
		},
		{
			icon: "lock",
			title: "Adversary tradecraft",
			body: "Recon pipelines, tooling development, and detection engineering — understanding the attacker to sharpen the defender."
		}
	].map((p) => renderTemplate`<div class="group rounded-xl border border-ink-700/80 bg-ink-900/60 p-6 transition hover:border-mint-500/40 hover:bg-ink-850"><span class="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-mint-500/10 ring-1 ring-mint-500/30">${renderComponent($$result, "Icon", $$Icon, {
		"name": p.icon,
		"class": "h-5 w-5 text-mint-400"
	})}</span><h3 class="mt-4 font-display text-lg font-500 text-slate-100">${p.title}</h3><p class="mt-2 text-sm text-slate-400">${p.body}</p></div>`)}</div></div></section>`;
}, "/src/components/Focus.astro", void 0);
// src/pages/index.astro
var pages_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Index,
	file: () => $$file,
	url: () => ""
});
var $$Index = createComponent(($$result, $$props, $$slots) => {
	return renderTemplate`${renderComponent($$result, "BaseLayout", $$BaseLayout, {}, { "default": ($$result) => renderTemplate`${renderComponent($$result, "SiteHeader", $$SiteHeader, {})}${maybeRenderHead($$result)}<main>${renderComponent($$result, "Hero", $$Hero, {})}${renderComponent($$result, "Background", $$Background, {})}${renderComponent($$result, "Victories", $$Victories, {})}${renderComponent($$result, "Focus", $$Focus, {})}</main>${renderComponent($$result, "SiteFooter", $$SiteFooter, {})}` })}`;
}, "/src/pages/index.astro", void 0);
var $$file = "/workspaces/techbyanurag/src/pages/index.astro";
// \0virtual:astro:page:src/pages/index@_@astro
var page = () => pages_exports;
export { page };
