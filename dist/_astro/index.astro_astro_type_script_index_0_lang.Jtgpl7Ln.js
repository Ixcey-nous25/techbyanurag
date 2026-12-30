import{t}from"./supabase.Dn29es9V.js";var e=document.getElementById(`notes-index`),n={beginner:`border-mint-500/40 text-mint-400`,intermediate:`border-signal-400/40 text-signal-400`,advanced:`border-alert-400/40 text-alert-400`},r=t=>t.replace(/&/g,`&amp;`).replace(/</g,`&lt;`).replace(/>/g,`&gt;`).replace(/"/g,`&quot;`),i=t=>{let e=n[t.difficulty]??n.intermediate,i=new Date(t.created_at).toISOString(),a=i.slice(0,10);return`
      <a href="/notes/${encodeURIComponent(t.slug)}/" class="group flex flex-col rounded-xl border border-ink-700/80 bg-ink-900/60 p-5 transition duration-200 hover:-translate-y-1 hover:border-mint-500/40 hover:bg-ink-850">
        <div class="flex items-center justify-between gap-2">
          <span class="rounded-full border px-2.5 py-0.5 font-mono text-[11px] ${e}">${r(t.difficulty)}</span>
          <time class="font-mono text-[11px] text-slate-500" datetime="${i}">${a}</time>
        </div>
        <h2 class="mt-4 font-display text-base font-500 leading-snug text-slate-100 group-hover:text-mint-300">${r(t.title)}</h2>
        <p class="mt-2 flex-1 text-sm text-slate-400">${r(t.description)}</p>
        <div class="mt-4 flex flex-wrap gap-1.5">
          ${(t.tags??[]).map(t=>`<span class="rounded bg-ink-800 px-2 py-0.5 font-mono text-[10px] text-slate-400">#${r(t)}</span>`).join(``)}
        </div>
      </a>`};(async()=>{if(e)try{let{data:n,error:r}=await t().from(`notes`).select(`slug, title, description, tags, difficulty, created_at`).eq(`published`,!0).order(`created_at`,{ascending:!1});if(r)throw r;if(!n)return;for(let t of n)e.querySelector(`a[href^="/notes/${encodeURIComponent(t.slug)}/"]`)?.remove(),e.insertAdjacentHTML(`afterbegin`,i(t)),document.getElementById(`notes-empty`)?.remove()}catch(t){console.warn(`Could not load notes from the database:`,t)}})();