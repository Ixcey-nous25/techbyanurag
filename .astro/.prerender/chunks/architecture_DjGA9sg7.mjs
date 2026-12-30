import { t as __exportAll } from "./rolldown-runtime_D3KUYPsf.mjs";
import { _ as renderTemplate, l as renderComponent, v as maybeRenderHead } from "./server_CYv7wWA5.mjs";
import { i as site, n as $$SiteHeader, r as $$BaseLayout, s as createComponent, t as $$SiteFooter } from "./SiteFooter_Dx6J8yQD.mjs";
import { t as $$Icon } from "./Icon_D5tk81u8.mjs";
// src/pages/architecture.astro
var architecture_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Architecture,
	file: () => $$file,
	url: () => $$url
});
var $$Architecture = createComponent(($$result, $$props, $$slots) => {
	const layers = [
		{
			icon: "shield",
			name: "Main hub",
			host: "techbyanurag.me",
			body: "The orchestrator: background timeline, victories grid, and technical focus. Pure static output, no runtime dependencies."
		},
		{
			icon: "graph",
			name: "Labs module",
			host: "labs.techbyanurag.me",
			body: "Self-contained 3D vulnerability graph. Zero shared state or imports with the hub — it deploys as its own bundle the moment DNS points at it."
		},
		{
			icon: "notes",
			name: "Notes CMS",
			host: "notes.techbyanurag.me",
			body: "File-based publishing: markdown in, structured pages out. Built on content collections so a headless CMS can replace the loader without touching a page."
		}
	];
	const flow = [
		{
			step: "01",
			title: "Content",
			body: "Markdown notes and dataset-driven findings enter through their own modules."
		},
		{
			step: "02",
			title: "Build",
			body: "Static generation bundles each module independently with strict typing and clean output."
		},
		{
			step: "03",
			title: "Deploy",
			body: "Every module maps to a production origin in one config file — flip DNS, ship."
		},
		{
			step: "04",
			title: "Measure",
			body: "Privacy-focused analytics observe traffic without cookies or tracking identifiers."
		}
	];
	return renderTemplate`${renderComponent($$result, "BaseLayout", $$BaseLayout, {
		"title": "Architecture — Anurag Network",
		"description": "How the Anurag Network hub is structured: decoupled modules, subdomain-ready deployment, and privacy-first analytics."
	}, { "default": ($$result) => renderTemplate`${renderComponent($$result, "SiteHeader", $$SiteHeader, {})}${maybeRenderHead($$result)}<main class="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24"><p class="font-mono text-xs text-mint-400">// architecture — system flows</p><h1 class="mt-2 font-display text-3xl font-600 text-slate-50 sm:text-4xl">Built like a <span class="text-glow text-mint-400">production system</span></h1><p class="mt-3 max-w-xl text-sm text-slate-400">The hub is three decoupled modules with one shared design language. Each maps to its own origin and ships independently.</p><div class="mt-10 grid gap-4 md:grid-cols-3">${layers.map((layer) => renderTemplate`<div class="flex flex-col rounded-xl border border-ink-700/80 bg-ink-900/60 p-6 transition hover:border-mint-500/40"><span class="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-mint-500/10 ring-1 ring-mint-500/30">${renderComponent($$result, "Icon", $$Icon, {
		"name": layer.icon,
		"class": "h-5 w-5 text-mint-400"
	})}</span><h2 class="mt-4 font-display text-lg font-500 text-slate-100">${layer.name}</h2><p class="mt-1 font-mono text-[11px] text-mint-400">${layer.host}</p><p class="mt-3 text-sm text-slate-400">${layer.body}</p></div>`)}</div><h2 class="mt-20 font-display text-2xl font-600 text-slate-50">Delivery flow</h2><ol class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">${flow.map((f) => renderTemplate`<li class="relative rounded-xl border border-ink-700/80 bg-ink-900/60 p-5"><span class="font-mono text-xs text-mint-400">${f.step}</span><h3 class="mt-2 font-display text-base font-500 text-slate-100">${f.title}</h3><p class="mt-2 text-sm text-slate-400">${f.body}</p></li>`)}</ol><div class="mt-12 rounded-xl border border-ink-700/80 bg-ink-900/60 p-6"><h2 class="font-display text-lg font-500 text-slate-100">Analytics posture</h2><p class="mt-2 text-sm text-slate-400">Metrics run through ${site.analytics.enabled ? "Simple Analytics" : "no provider yet"} — no cookies, no fingerprinting, no personal data leaving the visitor's browser. The script only loads in production builds, so local development stays silent.</p></div></main>${renderComponent($$result, "SiteFooter", $$SiteFooter, {})}` })}`;
}, "/src/pages/architecture.astro", void 0);
var $$file = "/workspaces/techbyanurag/src/pages/architecture.astro";
var $$url = "/architecture";
// \0virtual:astro:page:src/pages/architecture@_@astro
var page = () => architecture_exports;
export { page };
