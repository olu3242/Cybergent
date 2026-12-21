"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowLeft, ArrowRight, Check, CheckCircle2, ChevronDown, Clock, FileCheck2, Fingerprint, LockKeyhole, Menu, RotateCcw, ShieldAlert, X } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { Logo } from "@/components/logo";

const links = [["How It Works","#how-it-works"],["Live Demo","#live-demo"],["Use Cases","#use-cases"],["FAQ","#faq"]];
const scenarios = [
  { tab:"Allowed", tone:"green", agent:"Inventory Assistant", action:"Check stock levels", scope:"Internal · inventory records", title:"Routine work keeps moving.", body:"A verified internal agent requests a permitted inventory check. It clears without waiting for a manager.", result:"Allowed — no approval needed", detail:"Identity verified · within permitted scope", icon:CheckCircle2 },
  { tab:"Approval Required", tone:"amber", agent:"Partner Billing Assistant", action:"Export 37 customer invoices", scope:"Approved vendor · sensitive export", title:"Sensitive work waits for you.", body:"An approved billing assistant requests a customer invoice export. Cybergents pauses the request until an authorized manager decides.", result:"Paused — Manager Approval Required", detail:"Identity verified · approval required", icon:Clock },
  { tab:"Blocked", tone:"red", agent:"Unverified External Bot", action:"Access customer personal data", scope:"External · customer information", title:"Unknown callers stay outside.", body:"An external bot requests protected customer information without verified identity or authority. The request is denied before access.", result:"Blocked — access denied", detail:"Identity unverified · access denied", icon:ShieldAlert },
] as const;
const pillars = [
  {icon:Fingerprint,title:"Verify Every Caller",body:"Distinguish your own agents from approved vendors and unknown callers before they touch protected business systems."},
  {icon:LockKeyhole,title:"Pause High-Stakes Actions",body:"Set human approval thresholds for payouts, sensitive exports and record changes. Keep routine work moving."},
  {icon:FileCheck2,title:"Audit-Ready Proof",body:"Maintain independent, tamper-evident records of requests, human decisions and confirmed outcomes."},
];
const industries = [
  {title:"Finance & Accounting",photo:"finance",alt:"Finance professional reviewing paperwork at a desk",body:"Put a human decision between an automated request and a payment or financial export."},
  {title:"E-Commerce & Support",photo:"commerce",alt:"Staff working with orders and packages",body:"Control who can issue refunds, change orders or access customer information."},
  {title:"Healthcare & Regulated Ops",photo:"health",alt:"Medical professional working at an office computer",body:"Keep sensitive record access and operational changes under accountable oversight."},
  {title:"Legal & Client Services",photo:"legal",alt:"Colleagues working around a conference table",body:"Review confidential document sharing and maintain a clear record of approvals."},
];
const faqs = [
  ["Will it work with the identity and AI tools we already use?","Cybergents is designed to work alongside existing identity providers, agent tools and connected business systems. Your walkthrough identifies which connections fit your environment."],
  ["Will approvals slow down every workflow?","Routine, authorized requests can proceed automatically. Human review is reserved for actions that cross the thresholds you set."],
  ["What happens when an unauthorized agent tries to access data?","Protected requests without verified identity or sufficient authority are denied at the control point. The decision is recorded for review."],
  ["Can we govern third-party AI agents as well?","Yes, the governance model distinguishes internal agents from approved vendors and unknown callers. Vendor access is limited to verified, permitted actions on supported connections."],
];
function Reveal({ children, delay=0, className="" }: {children:ReactNode;delay?:number;className?:string}) {
  const reduced = useReducedMotion();
  return <motion.div data-reveal className={className} animate={reduced?{opacity:1,y:0}:undefined} initial={reduced?false:{opacity:0,y:18}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:0.13}} transition={{duration:reduced?0:0.42,delay:reduced?0:delay}}>{children}</motion.div>;
}
function Beacon({tone}:{tone:string}) {return <span aria-hidden="true" className={"dc-beacon "+tone}/>;}
function CTA({children="Request a Demo",className=""}:{children?:ReactNode;className?:string}) {return <a href="#early" className={"dc-primary "+className}>{children}<ArrowRight size={17} aria-hidden="true"/></a>;}
function Header() {
  const [open,setOpen]=useState(false);
  return <header className="dc-header sticky top-0 z-50 backdrop-blur-md">
    <div className="dc-wrap dc-nav"><Logo onDark/><nav aria-label="Primary navigation" className="dc-desktop-nav">{links.map(([label,id])=><a key={id} href={id}>{label}</a>)}</nav>
      <div className="dc-nav-actions"><Link href="/login">Sign In</Link><CTA/></div>
      <button type="button" className="dc-icon dc-menu" aria-label={open?"Close menu":"Open menu"} aria-expanded={open} aria-controls="dc-mobile" onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button>
    </div>
    {open&&<nav id="dc-mobile" aria-label="Mobile navigation" className="dc-mobile-nav">{links.map(([label,id])=><a key={id} href={id} onClick={()=>setOpen(false)}>{label}</a>)}<Link href="/login">Sign In</Link><a className="dc-primary" href="#early" onClick={()=>setOpen(false)}>Request a Demo</a></nav>}
  </header>;
}
function Intercept({compact=false}:{compact?:boolean}) {
  const [decision,setDecision]=useState<"pending"|"approved"|"blocked">("pending");
  const status=decision==="pending"?"Paused — Manager Approval Required":decision==="approved"?"Approved — request may proceed":"Blocked — request denied";
  const tone=decision==="pending"?"amber":decision==="approved"?"green":"red";
  const reduced=useReducedMotion();
  return <div className={"dc-intercept "+(compact?"dc-compact":"")}>
    <div className="dc-intercept-head"><span><LockKeyhole size={15}/> Request intercepted</span><span className="dc-sample">SIMULATED</span></div>
    <div className="dc-intercept-body"><div className="dc-agent"><div className="dc-agent-icon"><FileCheck2 size={22}/></div><div><small>Partner Billing Assistant</small><strong>Export 37 customer invoices</strong></div></div>
      <motion.div key={decision} initial={reduced?false:{opacity:.5,y:4}} animate={{opacity:1,y:0}} role="status" className={"dc-state "+tone}><Beacon tone={tone}/>{status}</motion.div>
      <div className="dc-request-details"><span>Caller <b>Verified vendor</b></span><span>Action <b>Sensitive data export</b></span></div>
      {decision==="pending"?<div className="dc-decisions"><button className="dc-approve" onClick={()=>setDecision("approved")}><Check size={16}/> Approve</button><button className="dc-block" onClick={()=>setDecision("blocked")}><X size={16}/> Block</button></div>:<button className="dc-reset" onClick={()=>setDecision("pending")}><RotateCcw size={15}/> Run scenario again</button>}
    </div><div className="dc-intercept-foot"><FileCheck2 size={15}/> Decision recorded in sample audit trail</div>
  </div>;
}
function Scenarios() {
  const [index,setIndex]=useState(0),[direction,setDirection]=useState(1),[hover,setHover]=useState(false),[interaction,setInteraction]=useState(false);
  const reduced=useReducedMotion();
  const current=scenarios[index] ?? scenarios[0];
  function go(i:number,d:number){setInteraction(true);setDirection(d);setIndex((i+scenarios.length)%scenarios.length);}
  useEffect(()=>{if(hover||interaction||reduced)return;const timer=window.setInterval(()=>{setDirection(1);setIndex(i=>(i+1)%scenarios.length);},6500);return()=>clearInterval(timer);},[hover,interaction,reduced]);
  return <section id="live-demo" className="dc-section dc-scenario-section"><div className="dc-wrap">
    <Reveal className="dc-section-head"><div><p className="dc-kicker">Live demo</p><h2>See governance in action.</h2></div><p>Explore three simulated requests. See the difference between an action that can proceed, one that needs you and one that must stop.</p></Reveal>
    <div className="dc-scenarios" role="region" aria-roledescription="carousel" aria-label="Security decision scenarios" onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)} onFocusCapture={()=>setHover(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))setHover(false);}}>
      <div className="dc-carousel-top"><div className="dc-tabs" role="group" aria-label="Choose a scenario">{scenarios.map((s,i)=><button key={s.tab} aria-pressed={i===index} className={i===index?"active":""} onClick={()=>go(i,i>index?1:-1)}><Beacon tone={s.tone}/>{s.tab}</button>)}</div><div className="dc-controls"><button className="dc-icon" aria-label="Previous scenario" onClick={()=>go(index-1,-1)}><ArrowLeft size={18}/></button><button className="dc-icon" aria-label="Next scenario" onClick={()=>go(index+1,1)}><ArrowRight size={18}/></button></div></div>
      <div className="dc-slide-window"><AnimatePresence mode="wait" initial={false} custom={direction}><motion.div key={index} className="dc-slide" initial={reduced?false:{opacity:0,x:direction*30}} animate={{opacity:1,x:0}} exit={reduced?{opacity:0}:{opacity:0,x:-direction*30}} transition={{duration:reduced?0:.23}}>
        <div className="dc-slide-copy"><span className={"dc-slide-symbol "+current.tone}><current.icon size={32}/></span><h3>{current.title}</h3><p>{current.body}</p><span className="dc-slide-count">Scenario {index+1} of 3</span></div>
        {index===1?<Intercept compact/>:<div className="dc-sample-card"><div className="dc-intercept-head"><span><LockKeyhole size={15}/> Request evaluated</span><span className="dc-sample">SIMULATED</span></div><div className="dc-intercept-body"><small>{current.agent}</small><h4>{current.action}</h4><p>{current.scope}</p><div className={"dc-state "+current.tone}><Beacon tone={current.tone}/>{current.result}</div><div className="dc-evidence"><FileCheck2 size={18}/>{current.detail}</div></div></div>}
      </motion.div></AnimatePresence></div>
      <div className="dc-carousel-bottom"><span aria-live={interaction?"polite":"off"}>{current.tab}</span><button onClick={()=>setInteraction(v=>!v)} aria-pressed={interaction} className="dc-text-button">{interaction?"Resume auto-play":"Pause auto-play"}</button></div>
    </div>
  </div></section>;
}
function Industries(){
  const track=useRef<HTMLDivElement>(null);
  function scroll(dir:number){const el=track.current;if(el)el.scrollBy({left:dir*(el.querySelector<HTMLElement>("article")?.offsetWidth??300)+dir*16,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});}
  return <section id="use-cases" className="dc-section dc-industries"><div className="dc-wrap"><Reveal className="dc-section-head"><div><p className="dc-kicker">Use cases</p><h2>Control where it matters.</h2></div><div className="dc-controls"><button className="dc-icon" aria-label="Previous industry" onClick={()=>scroll(-1)}><ArrowLeft size={18}/></button><button className="dc-icon" aria-label="Next industry" onClick={()=>scroll(1)}><ArrowRight size={18}/></button></div></Reveal><div ref={track} className="dc-industry-track" tabIndex={0} role="region" aria-label="Industry use cases; scroll horizontally">{industries.map((x,i)=><Reveal key={x.title} delay={i*.08} className="dc-industry-item"><article><div className="dc-photo"><Image src={"/photos/"+x.photo+".jpg"} alt={x.alt} fill sizes="(max-width: 600px) 84vw, 390px"/></div><div className="dc-industry-copy"><h3>{x.title}</h3><p>{x.body}</p></div></article></Reveal>)}</div></div></section>;
}
function FAQ(){
  const [open,setOpen]=useState<number|null>(null);const reduced=useReducedMotion();
  return <section id="faq" className="dc-section dc-faq"><div className="dc-wrap dc-faq-grid"><Reveal><p className="dc-kicker">FAQ</p><h2>Good questions.<br/>Clear answers.</h2></Reveal><div>{faqs.map(([q,a],i)=><Reveal key={q} delay={i*.1}><div className="dc-faq-item"><h3><button id={"question-"+i} aria-expanded={open===i} aria-controls={"answer-"+i} onClick={()=>setOpen(open===i?null:i)}>{q}<ChevronDown className={open===i?"dc-rotated":""} size={20}/></button></h3><motion.div id={"answer-"+i} role="region" aria-labelledby={"question-"+i} aria-hidden={open!==i} initial={false} animate={{height:open===i?"auto":0,opacity:open===i?1:0}} transition={{duration:reduced?0:.25}} className="dc-answer"><p>{a}</p></motion.div></div></Reveal>)}</div></div></section>;
}
function DemoForm({restricted}:{restricted:boolean}){
  const [state,setState]=useState<"idle"|"sending"|"done"|"error"|"preview">("idle"),[msg,setMsg]=useState("");
  const reduced=useReducedMotion();
  async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget;const data=Object.fromEntries(new FormData(form));if(restricted){setState("preview");setMsg("Form validated. No information was submitted in this review.");return;}setState("sending");setMsg("");try{const r=await fetch("/api/early-access",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(data)});if(r.ok){setState("done");setMsg("Thank you. We’ll be in touch to arrange your demo.");form.reset();}else{setState("error");setMsg(r.status===503?"Demo requests are temporarily unavailable. Your details were not saved.":"We could not save your request. Please try again.");}}catch{setState("error");setMsg("Network error. Please try again.");}}
  return <form className="dc-form" onSubmit={submit}><div className="dc-form-title"><h3>Request a Demo</h3><p>Tell us a little about your business.</p></div><div className="dc-fields"><label>Full Name<input name="name" required maxLength={200} autoComplete="name" placeholder="Jane Smith"/></label><label>Work Email<input name="email" type="email" required maxLength={320} autoComplete="email" placeholder="jane@company.com"/></label><label>Company Name<input name="biz" required maxLength={300} autoComplete="organization" placeholder="Company name"/></label><label>Primary Use Case<select name="use" required defaultValue=""><option value="" disabled>Select a use case</option><option value="Internal agent defense">Internal agent governance</option><option value="External agent handshake">Third-party vendor governance</option><option value="Audit package">Audit and evidence</option><option>Not sure yet</option></select></label></div><div hidden aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off"/></label></div><button className="dc-primary dc-submit" disabled={state==="sending"} type="submit">{state==="sending"?"Sending…":"Request a Demo"}<ArrowRight size={17}/></button>{restricted&&<p className="dc-form-note">Review mode · no information is sent or stored.</p>}<AnimatePresence>{msg&&<motion.p key={msg} initial={reduced?false:{opacity:0,y:5}} animate={{opacity:1,y:0}} exit={{opacity:0}} role="status" className={"dc-form-status "+state}>{msg}</motion.p>}</AnimatePresence></form>;
}
export function DirectionCLanding({previewRestricted}:{previewRestricted:boolean}){
  const [legal,setLegal]=useState<"Privacy Policy"|"Terms of Service"|null>(null);const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{if(legal)dialog.current?.showModal();else dialog.current?.close();},[legal]);
  return <div className="dc-site"><Header/><main id="main"><section className="dc-hero"><div className="dc-wrap dc-hero-grid"><div className="dc-hero-copy"><div className="dc-eyebrow"><Beacon tone="green"/> AI AGENT GOVERNANCE &amp; CONTROL</div><h1>Let AI work.<br/>Keep control.</h1><p>Verify every AI agent before it accesses your business. Put human approval ahead of sensitive actions, and keep a clear record of what follows.</p><div className="dc-hero-actions"><CTA/><a href="#live-demo" className="dc-secondary">Explore Live Scenarios <ArrowDown size={17}/></a></div><div className="dc-hero-trust"><span><Check size={15}/> Verified identity</span><span><Check size={15}/> Human approval</span><span><Check size={15}/> Audit-ready evidence</span></div></div><div className="dc-hero-visual"><div className="dc-hero-photo"><Image src="/photos/hero.jpg" alt="Colleagues working together at an office table" fill priority sizes="(max-width: 900px) 100vw, 650px"/></div><Intercept/></div></div></section>
  <Scenarios/><section id="how-it-works" className="dc-section dc-pillars"><div className="dc-wrap"><Reveal className="dc-section-head"><div><p className="dc-kicker">How it works</p><h2>Confidence at every decision.</h2></div><p>Govern AI activity without adding unnecessary friction to your everyday operations.</p></Reveal><div className="dc-pillar-grid">{pillars.map((p,i)=><Reveal key={p.title} delay={i*.1}><article><p.icon size={30} strokeWidth={1.5}/><h3>{p.title}</h3><p>{p.body}</p></article></Reveal>)}</div></div></section>
  <Industries/><FAQ/>
  <section id="early" className="dc-demo dc-section"><div className="dc-wrap dc-demo-grid"><Reveal><p className="dc-kicker">Request a demo</p><h2>Build trust into<br/>your AI workflows.</h2><p>See how Cybergents can fit the way your business works today.</p><ul>{["Custom workflow walkthrough","Live approval threshold setup","Early access onboarding roadmap"].map(x=><li key={x}><CheckCircle2 size={21}/>{x}</li>)}</ul></Reveal><Reveal delay={.1}><DemoForm restricted={previewRestricted}/></Reveal></div></section>
  </main><footer className="dc-footer"><div className="dc-wrap"><div className="dc-footer-top"><div><Logo onDark/><p>AI autonomy. Human accountability.</p></div><nav aria-label="Footer navigation">{links.map(([l,h])=><a key={h} href={h}>{l}</a>)}<Link href="/login">Sign In</Link></nav></div><div className="dc-footer-bottom"><span>© 2026 Cybergents. All rights reserved.</span><div><button onClick={()=>setLegal("Privacy Policy")}>Privacy Policy</button><button onClick={()=>setLegal("Terms of Service")}>Terms of Service</button></div></div></div></footer><dialog ref={dialog} aria-labelledby="dc-legal-title" className="dc-dialog" onCancel={()=>setLegal(null)} onClose={()=>setLegal(null)}><div className="dc-dialog-title"><h2 id="dc-legal-title">{legal}</h2><button className="dc-icon" aria-label="Close" onClick={()=>setLegal(null)}><X size={20}/></button></div><p>{legal==="Privacy Policy"?"This review does not send or store form information. The published privacy policy requires owner approval before release.":"The interactive examples are simulations, not actual security operations. Published terms require owner approval before release."}</p></dialog></div>;
}
