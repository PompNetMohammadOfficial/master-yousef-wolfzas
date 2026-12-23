// MASTER YOUSEF WOLF — self-hosted visual theme.
// CSS only. It does not change forms, routes, authentication, users or subscriptions.
export const WOLF_THEME_CSS = `
:root{
  --wolf-bg:#07070b;
  --wolf-ink:#f6f0e4;
  --wolf-muted:#b8b0a3;
  --wolf-gold:#e7bd63;
  --wolf-gold-2:#ffe6ad;
  --wolf-gold-3:#b9924a;
  --wolf-red:#a51f2b;
  --wolf-line:rgba(231,189,99,.20);
  --wolf-card:rgba(18,16,21,.88);
}
html{color-scheme:dark}
html body{
  min-height:100vh;
  color:var(--wolf-ink)!important;
  background:
    radial-gradient(ellipse at 82% -8%, rgba(231,189,99,.16), transparent 40%),
    radial-gradient(ellipse at 8% 8%, rgba(165,31,43,.22), transparent 40%),
    radial-gradient(ellipse at 50% 110%, rgba(231,189,99,.07), transparent 46%),
    linear-gradient(150deg,#0a0a0f 0%,#131118 50%,#07070a 100%)!important;
  background-attachment:fixed!important;
  font-family:Vazirmatn,"IRANSans",system-ui,Tahoma,sans-serif!important;
}
html body::before{
  content:"";position:fixed;inset:0;z-index:0;pointer-events:none;
  background-image:
    linear-gradient(rgba(231,189,99,.035) 1px, transparent 1px),
    linear-gradient(90deg, rgba(231,189,99,.035) 1px, transparent 1px);
  background-size:46px 46px;
  mask-image:radial-gradient(circle at 50% 20%, #000 0%, transparent 72%);
  -webkit-mask-image:radial-gradient(circle at 50% 20%, #000 0%, transparent 72%);
}
html body>*{position:relative;z-index:1}
html body :is(h1,h2,h3,h4,.page-title,.title){
  color:var(--wolf-gold-2)!important;
  text-shadow:0 0 26px rgba(231,189,99,.16);
  letter-spacing:.2px;
}
html body :is(a){color:var(--wolf-gold)}
html body :is(.card,.panel,.box,.login-card,.auth-card,.modal-content,.widget,.user-card,.stat-card,.dashboard-card,[class*="rounded-md"].shadow-xl,[class*="rounded-lg"].shadow-xl){
  background:linear-gradient(160deg, rgba(40,33,33,.92), rgba(12,12,16,.96))!important;
  border:1px solid var(--wolf-line)!important;
  border-radius:20px!important;
  box-shadow:0 22px 60px rgba(0,0,0,.42), inset 0 1px 0 rgba(255,255,255,.045), 0 0 40px rgba(231,189,99,.05)!important;
  color:var(--wolf-ink)!important;
}
html body :is(input,select,textarea){
  background:rgba(8,8,12,.86)!important;
  border:1px solid rgba(231,189,99,.24)!important;
  border-radius:12px!important;
  color:var(--wolf-ink)!important;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.03);
  transition:border-color .18s ease, box-shadow .18s ease;
}
html body :is(input,select,textarea):focus{
  outline:none!important;
  border-color:rgba(231,189,99,.72)!important;
  box-shadow:0 0 0 3px rgba(231,189,99,.16), 0 0 22px rgba(231,189,99,.12)!important;
}
html body :is(button,.btn,[type="submit"],[type="button"]){
  border-radius:13px!important;
  transition:transform .16s ease, filter .16s ease, box-shadow .16s ease;
}
html body :is(button,.btn,[type="submit"])[class*="bg-blue"],html body :is(button,.btn,[type="submit"])[class*="bg-green"]{
  background:linear-gradient(135deg,var(--wolf-gold-2),var(--wolf-gold) 45%,var(--wolf-gold-3))!important;
  color:#1a1408!important;
  border:1px solid rgba(255,230,173,.65)!important;
  font-weight:800!important;
  box-shadow:0 10px 28px rgba(231,189,99,.18)!important;
}
html body :is(button,.btn,[type="submit"]):hover{filter:brightness(1.07);transform:translateY(-1px)}
html body :is(.bg-blue-50,.bg-blue-900\/20,.bg-blue-950\/40,.bg-blue-600){
  background:rgba(231,189,99,.10)!important;
  border-color:rgba(231,189,99,.30)!important;
  color:var(--wolf-gold-2)!important;
}
html body :is(.text-blue-500,.text-blue-600,.text-blue-400){color:var(--wolf-gold)!important}
html body :is(table){border-color:var(--wolf-line)!important}
html body :is(th){color:var(--wolf-gold-2)!important}
html body :is(.dark\\:bg-amoled-card, .dark\\:bg-amoled-bg, .dark\\:bg-amoled-input, .bg-white){
  background-color:rgba(18,16,21,.92)!important;
}
html body :is(.dark\\:text-zinc-100,.text-gray-900){color:var(--wolf-ink)!important}
html body :is(.dark\\:text-zinc-300,.dark\\:text-gray-300,.dark\\:text-gray-400,.text-gray-600){color:var(--wolf-muted)!important}
html body ::-webkit-scrollbar{width:10px;height:10px}
html body ::-webkit-scrollbar-track{background:#0a0a0f}
html body ::-webkit-scrollbar-thumb{background:linear-gradient(180deg,var(--wolf-gold-3),var(--wolf-red));border-radius:999px}
html body ::selection{background:rgba(231,189,99,.32);color:#fff}
@media (max-width:640px){
  html body{padding-left:10px!important;padding-right:10px!important}
  html body :is(.card,.panel,.box,.login-card,.auth-card){border-radius:16px!important;padding:18px!important}
}
@media (prefers-reduced-motion:reduce){
  html body *{transition:none!important;animation:none!important}
}
/* WOLF signature UI layer: CSS-only enhancements; no form, route or data mutations. */
html body:has(input[type='password']) form{position:relative;padding-top:22px!important}
html body:has(input[type='password']) form:before{content:'MASTER YOUSEF WOLF  /  SECURE ADMIN ACCESS';display:block;margin:0 0 18px;padding:13px 15px;border:1px solid rgba(231,189,99,.34);border-radius:14px;background:linear-gradient(110deg,rgba(231,189,99,.13),rgba(165,31,43,.10));color:var(--wolf-gold-2);font-size:12px;font-weight:800;letter-spacing:.7px;text-align:center}
html body:has(input[type='password']) form:after{content:'ورود امن مدیر · نشست زمان‌دار · اطلاعات ورود را محرمانه نگه دارید';display:block;margin-top:14px;padding-top:12px;border-top:1px solid var(--wolf-line);color:var(--wolf-muted);font-size:11px;text-align:center;line-height:1.9}
html body:has(nav a[href]) main,html body:has(nav a[href]) [role='main']{isolation:isolate}
html body nav a[href]{transition:background .18s ease,border-color .18s ease,transform .18s ease}
html body nav a[href]:hover{border-color:rgba(231,189,99,.5)!important;background:rgba(231,189,99,.09)!important;transform:translateY(-1px)}
html body :is(.dashboard,.dashboard-content,#dashboard,[class*='dashboard']) :is(.card,.panel,.widget,.stat-card){position:relative;overflow:hidden}
html body :is(.dashboard,.dashboard-content,#dashboard,[class*='dashboard']) :is(.card,.panel,.widget,.stat-card):before{content:'';position:absolute;inset:0 auto 0 0;width:2px;background:linear-gradient(180deg,transparent,var(--wolf-gold),transparent);opacity:.7;pointer-events:none}
html body :is(.sidebar,.side-nav,aside) a[aria-current='page'],html body nav a[aria-current='page']{background:rgba(231,189,99,.12)!important;border-color:rgba(231,189,99,.4)!important;color:var(--wolf-gold-2)!important}
@media(max-width:640px){html body:has(input[type='password']) form:before{font-size:10px;letter-spacing:.3px}}
`;
