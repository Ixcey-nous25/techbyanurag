import { t as __exportAll } from "./rolldown-runtime_D3KUYPsf.mjs";
import { S as addAttribute, _ as renderTemplate, l as renderComponent, v as maybeRenderHead } from "./server_CYv7wWA5.mjs";
import { n as $$SiteHeader, r as $$BaseLayout, s as createComponent, t as $$SiteFooter } from "./SiteFooter_Dx6J8yQD.mjs";
import { t as getCollection } from "./_astro_content_Bd_z1blE.mjs";
// src/pages/notes/index.astro
var notes_exports = /* @__PURE__ */ __exportAll({
	default: () => $$Index,
	file: () => $$file,
	url: () => $$url
});
var $$Index = createComponent(async ($$result, $$props, $$slots) => {
	const notes = (await getCollection("notes")).sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
	const tone = {
		beginner: "border-mint-500/40 text-mint-400",
		intermediate: "border-signal-400/40 text-signal-400",
		advanced: "border-alert-400/40 text-alert-400"
	};
	return renderTemplate`${renderComponent($$result, "BaseLayout", $$BaseLayout, {
		"title": "Notes — Anurag Network",
		"description": "Structured study notes on offensive security, recon, and infrastructure."
	}, { "default": ($$result) => renderTemplate`${renderComponent($$result, "SiteHeader", $$SiteHeader, {})}${maybeRenderHead($$result)}<main class="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24"><p class="font-mono text-xs text-mint-400">// notes — CMS-ready module</p><h1 class="mt-2 font-display text-3xl font-600 text-slate-50 sm:text-4xl">Study <span class="text-glow text-mint-400">notes</span></h1><p class="mt-3 max-w-xl text-sm text-slate-400">Structured write-ups and methodology notes. Each entry is a content file with its own metadata — ready to be served from notes.techbyanurag.me or swapped to a headless CMS later without changing a single page.</p>${notes.length === 0 ? renderTemplate`<p class="mt-12 rounded-lg border border-dashed border-ink-600 p-8 text-center font-mono text-sm text-slate-500">No notes published yet.</p>` : renderTemplate`<div class="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">${notes.map((note) => renderTemplate`<a${addAttribute(`/notes/${note.id}/`, "href")} class="group flex flex-col rounded-xl border border-ink-700/80 bg-ink-900/60 p-5 transition duration-200 hover:-translate-y-1 hover:border-mint-500/40 hover:bg-ink-850"><div class="flex items-center justify-between gap-2"><span${addAttribute(`rounded-full border px-2.5 py-0.5 font-mono text-[11px] ${tone[note.data.difficulty]}`, "class")}>${note.data.difficulty}</span><time class="font-mono text-[11px] text-slate-500"${addAttribute(note.data.pubDate.toISOString(), "datetime")}>${note.data.pubDate.toISOString().slice(0, 10)}</time></div><h2 class="mt-4 font-display text-base font-500 leading-snug text-slate-100 group-hover:text-mint-300">${note.data.title}</h2><p class="mt-2 flex-1 text-sm text-slate-400">${note.data.description}</p><div class="mt-4 flex flex-wrap gap-1.5">${note.data.tags.map((tag) => renderTemplate`<span class="rounded bg-ink-800 px-2 py-0.5 font-mono text-[10px] text-slate-400">#${tag}</span>`)}</div></a>`)}</div>`}</main>${renderComponent($$result, "SiteFooter", $$SiteFooter, {})}` })}`;
}, "/src/pages/notes/index.astro", void 0);
var $$file = "/workspaces/techbyanurag/src/pages/notes/index.astro";
var $$url = "/notes";
// \0virtual:astro:page:src/pages/notes/index@_@astro
var page = () => notes_exports;
export { page };
