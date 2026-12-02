// Presentation-only replacements. All account/trade callbacks remain owned by App.
const AndroidButton = ({className='', children, buttonRef, ...props}) => <button ref={buttonRef} className={`ar-button ${className}`} {...props}>{children}</button>;
const AndroidAccentIcon = () => <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C10 7 5 10 5 15a7 7 0 0 0 14 0c0-5-5-8-7-13Zm-3 13c0 2 1 3 3 4-3 0-5-2-3-4Z"/></svg>;
const AndroidQuotesIcon = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m3 17 6-6 4 4 7-8M15 7h5v5"/></svg>;
const AndroidTrashIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h12l-1 15H7L6 6ZM4 3h6V1h4v2h6v2H4Z"/></svg>;
const AndroidCalendarIcon = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 2v6M17 2v6M3 11h18M7 15h3M14 15h3M7 18h3"/></svg>;
const AndroidStatusIcon = () => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="m12 3 9 5v8l-9 5-9-5V8l9-5Zm0 10v8M3 8l9 5 9-5M7 5.8l9 5"/></svg>;
const AndroidLogo = ({src, className=''}) => <div className={`ar-logo ${className}`}><img src={src || '/tradenest-logo.png'} alt="TradeNest EA robot" className={src ? '' : 'ar-default-logo'}/></div>;
const AndroidReferenceNavigation = ({activeTab,onTabChange,tc,selectedEA,botSettings,running,onScanner,onAdd,onColorChange}) => {
  const [open,setOpen]=useState(false);
  const [hideImage,setHideImage]=useState(false);
  const triggerRef=useRef(null);
  const drawerRef=useRef(null);
  const close=()=>{setOpen(false);triggerRef.current?.focus();};
  useEffect(()=>{document.documentElement.classList.toggle('ar-hide-hero',hideImage);return()=>document.documentElement.classList.remove('ar-hide-hero');},[hideImage]);
  useEffect(()=>{
    if(!open)return;
    const previous=document.body.style.overflow;document.body.style.overflow='hidden';
    drawerRef.current?.querySelector('button')?.focus();
    const key=e=>{if(e.key==='Escape'){e.preventDefault();close();}if(e.key==='Tab'){const controls=Array.from(drawerRef.current?.querySelectorAll('button,input')||[]);const first=controls[0],last=controls[controls.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}};
    document.addEventListener('keydown',key);return()=>{document.body.style.overflow=previous;document.removeEventListener('keydown',key);};
  },[open]);
  const go=tab=>{onTabChange(tab);close();};
  const command=callback=>{callback?.();close();};
  const items=[['home','Home',<HomeIcon/>],['metatrader','MetaTrader',<AndroidQuotesIcon/>],['fundamentals','Fundamentals',<AndroidCalendarIcon/>],['performance','Performance',<ChartIcon/>],['settings','Settings',<SettingsIcon/>]];
  return <>
    <header className="ar-app-toolbar"><AndroidButton buttonRef={triggerRef} aria-label="Open sidebar" aria-expanded={open} aria-controls="android-sidebar" onClick={()=>setOpen(true)}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 5h16v14H4zM15 5v14M8 9h3M8 13h3"/></svg></AndroidButton></header>
    {open && <><div className="ar-sidebar-backdrop" onClick={close}/><aside ref={drawerRef} id="android-sidebar" className="ar-sidebar" role="dialog" aria-modal="true" aria-label="App sidebar">
      <div className="ar-sidebar-heading"><AndroidButton aria-label="Close sidebar" onClick={close}>×</AndroidButton><div className="ar-sidebar-brand"><AndroidLogo/><strong>TRADENEST EA</strong></div></div>
      <div className="ar-sidebar-robot" data-running={running}><span className="ar-sidebar-status-icon"><AndroidStatusIcon/></span><span><strong>{selectedEA?botSettings.name||selectedEA.name:'ROBOT STATUS'}</strong><small><i/>{running?'RUNNING':'IDLE'}</small></span></div>
      <nav aria-label="Main navigation">{items.map(([key,label,icon])=><AndroidButton key={key} className={`ar-sidebar-nav ${activeTab===key?'selected':''}`} aria-current={activeTab===key?'page':undefined} onClick={()=>go(key)}><span>{icon}</span><strong>{label}</strong><span className="ar-nav-chevron" aria-hidden="true">›</span></AndroidButton>)}</nav>
      <div className="ar-sidebar-commands"><AndroidButton aria-label="Chart Scanner" onClick={()=>command(onScanner)}><span><ChartIcon/></span><strong>Chart Scanner</strong><span className="ar-sidebar-command-end"><AndroidAccentIcon/></span></AndroidButton><AndroidButton aria-label="Add New EA" onClick={()=>command(onAdd)}><span><PlusIcon/></span><strong>Add New Robot</strong></AndroidButton></div>
      <h2>APPEARANCE</h2><div className="ar-sidebar-appearance"><label><span>Hide Robot Image</span><input type="checkbox" checked={hideImage} onChange={e=>setHideImage(e.target.checked)}/></label></div>
      <div className="ar-sidebar-appearance"><h3><AndroidAccentIcon/> Glow Color</h3><div className="ar-sidebar-swatches">{Object.entries(colorMap).map(([name,color])=><AndroidButton key={name} aria-label={`${name} glow`} aria-pressed={tc?.accent===color.accent} style={{'--swatch':color.accent}} onClick={()=>onColorChange(color,name)}/>)}</div></div><small className="ar-sidebar-version">TRADENEST / ANDROID</small>
    </aside></>}
  </>;
};
const AndroidActions = ({layout, running, onQuotes, onTrade, onRemove}) => <div className={`ar-actions ar-actions-${layout}`}>
  <AndroidButton className="ar-side-action" aria-label="Quotes" onClick={onQuotes}><span className="ar-action-icon"><AndroidQuotesIcon/></span><small>QUOTES</small></AndroidButton>
  <AndroidButton className="ar-trade-action" aria-label={running?'Stop robot':'Start robot'} onClick={onTrade}><span className="ar-action-icon">{running?<SquareIcon size={22} color="currentColor"/>:<PlayIcon size={22} color="currentColor"/>}</span>{layout==='separate' && <small>{running?'STOP':'TRADE'}</small>}</AndroidButton>
  <AndroidButton className="ar-side-action" aria-label="Remove robot" onClick={onRemove}><span className="ar-action-icon"><AndroidTrashIcon/></span><small>REMOVE</small></AndroidButton>
</div>;

const AndroidReferenceHome = ({eas,selectedEA,setSelectedEA,onAddEA,onRemoveEA,onStartTrading,showDraggableIcon,botSettings,themeColor,interfaceMode,onOpenChartAnalyzer,allowedSymbols,onAllowedChange}) => {
  const [quotesEA,setQuotesEA] = useState(null);
  const [addOpen,setAddOpen] = useState(false);
  const mode = ['still_pane','sicario_nova','specter_x','neuro_scalper'].includes(interfaceMode) ? interfaceMode : 'circle';
  const name = (botSettings.name || selectedEA?.name || 'TRADENEST EA').toUpperCase();
  const image = botSettings.image || selectedEA?.mentorLogo || null;
  const trade = () => selectedEA && onStartTrading(selectedEA);
  const quotes = () => selectedEA && setQuotesEA(selectedEA);
  const remove = () => selectedEA && onRemoveEA(selectedEA.id);
  const running = !!showDraggableIcon;
  const actions = layout => <AndroidActions layout={layout} running={running} onQuotes={quotes} onTrade={trade} onRemove={remove}/>;
  if(quotesEA) return <QuotesView eaName={quotesEA.name} onBack={()=>setQuotesEA(null)} botName={botSettings.name} isVIP={false} themeColor={themeColor} licenseSymbols={quotesEA.symbols} allowedSymbols={allowedSymbols||{}} onAllowedChange={onAllowedChange}/>;
  return <main className={`ar-home ar-home-${mode}`} style={{'--android-accent':themeColor?.accent || 'var(--android-default-accent)'}}>
    {selectedEA ? <>
      {mode==='still_pane' ? <>
        <div className="ar-landscape-frame"><AndroidLogo src={image}/></div>
        <h1>{name}</h1>
        <div className="ar-engine-tools"><AndroidButton onClick={quotes}>QUOTES</AndroidButton><AndroidButton onClick={remove}>REMOVE</AndroidButton></div>
        <AndroidButton className="ar-engine" onClick={trade}>{running?<SquareIcon size={18} color="currentColor"/>:<PlayIcon size={18} color="currentColor"/>}{running?'STOP ENGINE':'START ENGINE'}</AndroidButton>
        <p className="ar-brand">TradeNest EA</p>
      </> : mode==='specter_x' ? <>
        <div className="ar-portrait-frame"><AndroidLogo src={image}/><h1>{name}</h1></div>
        {actions('separate')}<p className="ar-brand">TradeNest EA</p>
      </> : mode==='sicario_nova' ? <div className="ar-unified-frame">
        <AndroidLogo src={image}/><h1>{name}</h1>{actions('integrated')}<p className="ar-brand">TradeNest EA</p>
      </div> : mode==='neuro_scalper' ? <div className="ar-divided-frame">
        <AndroidLogo src={image}/><div className="ar-divided-footer"><h1>{name}</h1>{actions('divided')}<p className="ar-brand">TradeNest EA</p></div>
      </div> : <>
        <AndroidLogo src={image} className="ar-circle-logo"/><h1>{name}</h1>
        <div className="ar-divider">{running?'MONITORING SIGNALS':'ROBOT READY'}</div>
        {actions('circle')}<p className="ar-brand">TradeNest EA</p>
        <div className="ar-divider ar-robot-divider">CONNECTED ROBOT</div>
        <div className="ar-robot-list">{eas.map(ea=><AndroidButton key={ea.id} className="ar-robot-item" onClick={()=>setSelectedEA(ea)}><AndroidLogo src={ea.mentorLogo||image}/><span><strong>{ea.name}</strong><small>{running && selectedEA?.id===ea.id ? <><i/> ONLINE</> : 'READY'}</small></span><b>›</b></AndroidButton>)}</div>
      </>}
    </> : <div className="ar-empty"><AndroidLogo/><h1>TRADENEST EA</h1><AndroidButton className="ar-engine" onClick={()=>setAddOpen(true)}><PlusIcon/> ADD ROBOT</AndroidButton></div>}
    {mode!=='circle' && eas.length>1 && <div className="ar-home-secondary">{eas.map(ea=><AndroidButton key={ea.id} className="ar-robot-item" onClick={()=>setSelectedEA(ea)}><AndroidLogo src={ea.mentorLogo||image}/><strong>{ea.name}</strong><b>›</b></AndroidButton>)}</div>}
    <LicenseKeyModal isOpen={addOpen} onClose={()=>setAddOpen(false)} onSuccess={onAddEA} tc={themeColor}/>
  </main>;
};

const AndroidReferenceSettings = ({themeColor,onColorChange,themeName,botSettings,interfaceMode,onInterfaceModeChange,background,onBackgroundChange,onCustomBgImage,onCustomBgVideo,autoScanEnabled,onAutoScanChange,onOpenChartAnalyzer,allowedSymbols}) => {
  const cardModes=['still_pane','specter_x','sicario_nova','neuro_scalper'];
  const circleModes=['normal','square','glass','universe'];
  const [expanded,setExpanded]=useState(cardModes.includes(interfaceMode)?'card':'circle');
  const [themeIndex,setThemeIndex]=useState(0);
  const [brightness,setBrightness]=useState(100);
  const uploadRef=useRef(null);
  const colorRef=useRef(null);
  const themeRef=useRef(null);
  const themeEntries=[['white',colorMap.white],...Object.entries(colorMap).filter(([n])=>n!=='white')];
  const applyColor=(hex,name='custom')=>onColorChange?.({accent:hex,dark:hex,glow:hex},name);
  const pickBackground=e=>{const file=e.target.files?.[0];if(!file)return;const reader=new FileReader();reader.onloadend=()=>{if(file.type.startsWith('video/')){onCustomBgImage?.(null);onCustomBgVideo?.(reader.result);}else{onCustomBgVideo?.(null);onCustomBgImage?.(reader.result);}};reader.readAsDataURL(file);};
  const backgrounds=[{id:'robot',label:'Robot Art'},...BACKGROUND_OPTIONS.filter(b=>b.video).map((b,i)=>({id:b.id,label:`Video ${i+1}`})),{id:'vid_markets',label:'Video 6'},{id:'v1',label:'Video 7'}];
  return <main className="ar-settings" style={{'--android-accent':themeColor?.accent || 'var(--android-default-accent)'}}>
    <h1>Settings</h1>
    <section><h2>INTERFACE</h2><div className="ar-settings-panel ar-interface-panel">
      {[['circle','CIRCLE',circleModes],['card','CARD',cardModes]].map(([id,label,modes])=><div key={id} className="ar-interface-group">
        <AndroidButton className={`ar-group-trigger ${expanded===id?'is-open':''} ${id==='circle'?'ar-circle-trigger':''}`} aria-expanded={expanded===id} onClick={()=>setExpanded(expanded===id?null:id)}>{label}<span>{expanded===id?'⌃':'⌄'}</span></AndroidButton>
        {expanded===id && <div className="ar-interface-options">{modes.map((mode,i)=><AndroidButton key={mode} className={interfaceMode===mode?'selected':''} aria-pressed={interfaceMode===mode} onClick={()=>onInterfaceModeChange?.(mode)}>INTERFACE {i+1}</AndroidButton>)}</div>}
      </div>)}
    </div></section>
    <section><h2>CUSTOM ACCENT</h2><div className="ar-settings-panel ar-accent-panel"><p>Fine tune your perfect color brightness</p><div className="ar-accent-row"><input aria-label="Accent brightness" type="range" min="15" max="100" value={brightness} onChange={e=>{const value=Number(e.target.value);setBrightness(value);const base=colorMap[themeName]?.accent||colorMap.red.accent;const match=/^#([a-f0-9]{6})$/i.exec(base);if(match){const hex=match[1];const channels=[0,2,4].map(n=>Math.round(parseInt(hex.slice(n,n+2),16)*value/100).toString(16).padStart(2,'0'));onColorChange?.({accent:`#${channels.join('')}`,dark:base,glow:base},themeName||'red');}}}/><AndroidButton aria-label="Choose accent color" onClick={()=>colorRef.current?.click()}><AndroidAccentIcon/></AndroidButton><input ref={colorRef} type="color" aria-label="Custom accent color" value={/^#[a-f0-9]{6}$/i.test(themeColor?.accent||'')?themeColor.accent:colorMap.red.accent} onChange={e=>applyColor(e.target.value)} className="ar-hidden-input"/></div></div></section>
    <section><h2>THEME COLOURS</h2><div className="ar-settings-panel ar-theme-panel"><p>Swipe to preview different themes</p><div className="ar-theme-strip" ref={themeRef} onScroll={e=>{const node=e.currentTarget;const item=node.firstElementChild;if(item)setThemeIndex(Math.min(themeEntries.length-1,Math.round(node.scrollLeft/(item.getBoundingClientRect().width+14))));}}>{themeEntries.map(([name,value])=><AndroidButton key={name} className={`ar-theme-preview ${themeName===name?'selected':''}`} style={{'--preview-accent':value.accent}} onClick={()=>{setBrightness(100);onColorChange?.(value,name);}} aria-label={`${name} theme`}><AndroidLogo src={botSettings.image}/><strong>{name.toUpperCase()}</strong></AndroidButton>)}</div><div className="ar-theme-dots">{themeEntries.map(([name],i)=><AndroidButton key={name} aria-label={`Preview ${name} theme`} className={i===themeIndex?'selected':''} onClick={()=>themeRef.current?.children[i]?.scrollIntoView({behavior:'smooth',block:'nearest',inline:'center'})}/>)}</div></div></section>
    <section><h2>BACKGROUND EFFECTS</h2><div className="ar-settings-panel ar-background-panel"><p>Choose your global app background</p><div className="ar-background-options">{backgrounds.map(b=><AndroidButton key={b.label} className={background===b.id?'selected':''} onClick={()=>{onCustomBgImage?.(null);onCustomBgVideo?.(null);onBackgroundChange?.(b.id);}}>{b.label}</AndroidButton>)}</div><AndroidButton className="ar-custom-background" onClick={()=>uploadRef.current?.click()}><span>↥</span><span><strong>CUSTOM BACKGROUND</strong><small>Upload your own image or video</small></span></AndroidButton><input className="ar-hidden-input" ref={uploadRef} type="file" accept="image/*,video/*" onChange={pickBackground}/></div></section>
    <section className="ar-scanner-settings"><h2>AUTO SCANNER</h2><div className="ar-auto-switch-row"><span><SparklesIcon/> Auto Scanner</span><AndroidButton className="ar-switch" role="switch" aria-label="Auto Scanner" aria-checked={!!autoScanEnabled} onClick={()=>onAutoScanChange?.(!autoScanEnabled)}><span/></AndroidButton></div>{autoScanEnabled && <AutoScanPicks allowedSymbols={allowedSymbols} accent={themeColor?.accent||colorMap.red.accent}/>}</section>
  </main>;
};

const AndroidWelcomeScreen = ({onContinue}) => <main className="ar-entry ar-welcome"><AndroidLogo className="ar-entry-logo"/><h1>TRADENEST EA</h1><strong className="ar-welcome-tagline">UNLEASH TRADENEST PRECISION</strong><p>A cutting-edge mobile hosting platform designed to empower traders with a secure, reliable, and user-friendly environment for running their automated trading systems.</p><AndroidButton className="ar-entry-start" onClick={onContinue}>START NOW</AndroidButton></main>;

const AndroidLoginPresentation = ({name,setName,email,setEmail,err,setErr,loading,submit,onBack}) => <main className="ar-entry ar-login"><AndroidButton className="ar-entry-back" aria-label="Back to welcome" onClick={onBack}>←</AndroidButton><AndroidLogo className="ar-entry-logo"/><h1>Sign In</h1><p className="ar-login-caption">The Future of Mobile Expert Advisors</p><form className="ar-login-form" onSubmit={e=>{e.preventDefault();if(!loading)submit();}}><h2>Access Account</h2><label htmlFor="ar-mentor">MENTOR ID</label><input id="ar-mentor" autoComplete="off" value={name} onChange={e=>{setName(e.target.value);setErr('');}} placeholder="Mentor ID"/><label htmlFor="ar-email">EMAIL ADDRESS</label><input id="ar-email" type="email" autoComplete="email" value={email} onChange={e=>{setEmail(e.target.value);setErr('');}} placeholder="Email address"/>{err && <p className="ar-entry-error" role="alert">{err}</p>}<AndroidButton className="ar-entry-primary" type="submit" disabled={loading}>{loading?'CHECKING…':'LOGIN TO ENGINE'}</AndroidButton></form></main>;

const AndroidSubscriptionPresentation = ({email,status,msg,opened,openPayFast,checkPayFast,onCancel}) => {
  const [accepted,setAccepted]=useState(false);
  const busy=['processing','verifying','done'].includes(status);
  const modalRef=useRef(null);
  useEffect(()=>{const before=document.activeElement;const overflow=document.body.style.overflow;document.body.style.overflow='hidden';modalRef.current?.querySelector('input')?.focus();const key=e=>{if(e.key==='Escape')onCancel?.();if(e.key==='Tab'){const all=Array.from(modalRef.current?.querySelectorAll('button:not(:disabled),input')||[]);const first=all[0],last=all[all.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}};document.addEventListener('keydown',key);return()=>{document.body.style.overflow=overflow;document.removeEventListener('keydown',key);before?.focus?.();};},[]);
  return <div className="ar-pay-overlay"><section ref={modalRef} className="ar-pay-dialog" role="dialog" aria-modal="true" aria-labelledby="ar-pay-title"><header><strong>TRADE <span>NEST EA</span></strong><small>MOBILE VPS</small></header><h2 id="ar-pay-title">Unlock Automated Trading Access 🚀</h2><p>Get access to TradeNest EA and connect your supported Expert Advisor through our secure hosting platform.</p><h3 className="ar-pay-accent">⚡ Simple Access. Powerful Automation.</h3><p>Your email <strong>{email}</strong> is not activated yet.</p><h3>Your subscription includes:</h3><ul><li>🔐 Secure EA hosting</li><li>⚡ Fast &amp; reliable connection</li><li>📱 Mobile-friendly access</li><li>🤖 Automated EA support</li><li>🛠 Easy activation &amp; management</li></ul><h3>Subscription Access</h3><div className="ar-pay-price"><strong>R580 <small>/ month</small></strong><span>PayFast</span></div><label className="ar-pay-consent"><input type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/> I accept the Terms &amp; Conditions</label><AndroidButton className="ar-entry-primary" disabled={!accepted||busy} onClick={openPayFast}>{status==='processing'?'OPENING PAYFAST…':status==='done'?'PAYMENT VERIFIED':opened?'REOPEN PAYFAST':'ACTIVATE ACCESS'}</AndroidButton><AndroidButton className="ar-pay-check" disabled={busy} onClick={()=>checkPayFast(4)}>{status==='verifying'?'VERIFYING PAYMENT…':"I'VE PAID · CHECK STATUS"}</AndroidButton>{msg && <p className="ar-pay-message" role="status">{msg}</p>}<AndroidButton className="ar-pay-close" onClick={onCancel}>CLOSE</AndroidButton><small className="ar-pay-note">Access requires verified payment and mentor activation. Browser checkout alone does not activate access.</small></section></div>;
};

const AndroidSignalCard = ({result,symbol}) => {
  if(!result)return null;
  const direction=String(result.direction||'NEUTRAL').toUpperCase();
  const directional=['BUY','SELL'].includes(direction);
  const confidence=result.confidence==null?null:Number(result.confidence);
  const conf=Number.isFinite(confidence)?Math.max(0,Math.min(100,confidence)):null;
  const bull=result.bullishPercentage==null?null:Number(result.bullishPercentage);
  const bear=result.bearishPercentage==null?null:Number(result.bearishPercentage);
  const hasBalance=Number.isFinite(bull)&&Number.isFinite(bear)&&bull>=0&&bear>=0&&bull<=100&&bear<=100&&Math.abs(bull+bear-100)<1;
  const fmt=v=>v==null||v===''?'—':String(v);
  return <section className="ar-signal-card" data-direction={direction} aria-label="Chart diagnostics" aria-live="polite"><header><span>CHART DIAGNOSTICS</span><small>AI ANALYSIS</small></header><div className="ar-signal-top"><div><h2>{directional?direction:'NEUTRAL'}<br/>{directional?symbol:'WAIT'}</h2><small className="ar-signal-direction">● {directional?direction==='BUY'?'BULLISH DIRECTION':'BEARISH DIRECTION':'NO CLEAR DIRECTION'}</small></div><div className="ar-confidence"><strong>{conf??'—'}</strong><small>CONF</small></div></div><div className="ar-signal-analysis"><h3>⚙ NEURAL ANALYSIS</h3><p>{result.analysis||result.reason||'Analysis details unavailable.'}</p></div><div className="ar-balance-labels"><strong>BULLISH</strong><span>BEARISH</span></div><div className="ar-balance-track" aria-label={hasBalance?`Bullish ${bull}%, bearish ${bear}%`:'Directional percentages unavailable'}>{hasBalance && <><span className="ar-bull-fill" style={{width:`${bull}%`}}/><span className="ar-bear-fill" style={{width:`${bear}%`}}/></>}</div><div className="ar-balance-values"><span>{hasBalance?`${bull}%`:'—'}</span><span>{hasBalance?`${bear}%`:'—'}</span></div><dl className="ar-signal-details">{[['BIAS',result.bias],['STRUCTURE',result.structure],['VOLATILITY',result.volatility],['MOMENTUM',result.momentum]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{fmt(value).toUpperCase()}</dd></div>)}</dl>{directional && <dl className="ar-signal-levels">{[['ENTRY',result.entry],['STOP LOSS',result.sl],['TAKE PROFIT',result.tp]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{fmt(value)}</dd></div>)}</dl>}<footer>NEURAL DIAGNOSTICS · NOT FINANCIAL ADVICE</footer></section>;
};