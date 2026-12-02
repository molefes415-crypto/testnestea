// The Android-only TradeNest app lives on the same tradenestea.app origin at
// /android. Its page is a standalone document (own <head>, scripts and styles),
// so it is returned as raw HTML instead of being rendered through React.
// The HTML is loaded lazily so the 434 KB document never enters the client
// bundle of the main app.
import referenceLogo from "@/android-app/assets/tradenest-android-logo.png.asset.json";

export async function androidAppResponse(): Promise<Response> {
  const [{ default: source }, { default: presentation }, { default: css }, { default: theme }] = await Promise.all([
    import("@/android-app/tradenest-android.html?raw"),
    import("@/android-app/reference.jsx?raw"),
    import("@/android-app/reference.css?raw"),
    import("@/styles.css?raw"),
  ]);
  const tokens = theme.match(/\.android-reference-tokens\s*\{[^}]+\}/)?.[0] || "";
  const home = `case 'home':
            if (['still_pane','sicario_nova','specter_x','neuro_scalper','universe'].includes(interfaceMode)) return <AndroidReferenceHome eas={eas} selectedEA={selectedEA} setSelectedEA={handleSwitchEA} onAddEA={handleAddEA} onRemoveEA={handleRemoveEA} onStartTrading={handleStartTrading} showDraggableIcon={showDraggableIcon} botSettings={botSettings} themeColor={themeColor} interfaceMode={interfaceMode} onOpenChartAnalyzer={handleOpenChartAnalyzer} allowedSymbols={allowedSymbols} onAllowedChange={handleAllowedChange}/>;`;
  const scannerControls = `<div className="ar-auto-trade"><h3>ϟ &nbsp; AUTO TRADE</h3><div className="ar-auto-fields"><fieldset><legend>Lot ({customLot || '0.01'})</legend><input aria-label="Lot size" type="number" min="0.01" step="0.01" value={customLot} placeholder="0.01" onChange={e=>setCustomLot(e.target.value)}/></fieldset><fieldset><legend>Trades ({tradeCount})</legend><input aria-label="Trade count" type="number" min="1" value={tradeCount} onChange={e=>setTradeCount(Math.max(1,parseInt(e.target.value,10)||1))}/></fieldset></div><div className="scanner-pills">{allowedList.map(s=><AndroidButton key={s} aria-pressed={symbol===s} className={symbol===s?'selected':''} onClick={()=>{setSymbol(s);setResult(null);}}>{s}</AndroidButton>)}</div><p>{symbol ? 'Selected '+symbol : 'No allowed symbols selected.'}</p></div>
              {!preview && <AndroidButton className="scanner-upload" onClick={()=>galleryRef.current?.click()}><CameraIcon/><strong>DROP CHART HERE</strong></AndroidButton>}
              <section className="ar-scanner-section"><h3>TRADING SESSION</h3><div className="scanner-pills">{SESSIONS.map(s=><AndroidButton key={s.id} className={session===s.id?'selected':''} aria-pressed={session===s.id} onClick={()=>setSession(s.id)}>{s.label.toUpperCase()}</AndroidButton>)}</div></section>
              <section className="ar-scanner-section"><h3>TRADING MODE</h3><div className="scanner-pills">{[{id:'scalp',label:'SCALPING'},{id:'day',label:'DAY TRADE'},{id:'swing',label:'SWING TRADE'}].map(s=><AndroidButton key={s.id} className={tradeStyle===s.id?'selected':''} aria-pressed={tradeStyle===s.id} onClick={()=>setTradeStyle(s.id)}>{s.label}</AndroidButton>)}</div></section>
              <AndroidButton className="ar-upload-bottom" onClick={()=>galleryRef.current?.click()}>↥ &nbsp; UPLOAD CHART SCREENSHOT</AndroidButton>`;
  const html = source
    .replace('<html lang="en">', '<html lang="en" class="android-reference-tokens">')
    .replace('</head>', `<meta name="description" content="TradeNest EA Android workspace with neon robot interfaces, Neural Scanner and account management."><meta property="og:title" content="TradeNest EA Android"><meta property="og:description" content="TradeNest EA Android workspace with neon robot interfaces, Neural Scanner and account management."><meta property="og:type" content="website"><meta name="twitter:card" content="summary_large_image"><style>${tokens}\n${css}</style></head>`)
    .replace('    const App = ', `${presentation.replaceAll("'/tradenest-logo.png'", JSON.stringify(referenceLogo.url))}\n    const App = `)
    .replace('<WelcomeScreen onContinue={()=>setAuthStep(\'login\')}/>', '<AndroidWelcomeScreen onContinue={()=>setAuthStep(\'login\')}/>')
    .replace(/(    const PayFastPaywall =[\s\S]*?)      return \(\s*<div style=[\s\S]*?(?=    const LoginScreen =)/, '$1      return <AndroidSubscriptionPresentation email={email} status={status} msg={msg} opened={opened} openPayFast={openPayFast} checkPayFast={checkPayFast} onCancel={onCancel}/>;\n    };\n\n')
    .replace(/(    const LoginScreen =[\s\S]*?)      return \(\s*<div style=[\s\S]*?(?=    \/\/ ====== Main App)/, '$1      return <AndroidLoginPresentation name={name} setName={setName} email={email} setEmail={setEmail} err={err} setErr={setErr} loading={loading} submit={submit} onBack={onBack}/>;\n    };\n\n')
    .replace(/\{\(analyzing \|\| result\) && <RobotScanBox scan=\{\{[\s\S]*?subtitle:analyzing \? 'Analyzing live market' : 'Analysis complete'\}\}\/\>\}/, '{analyzing && <RobotScanBox scan={{phase:"loading",symbol,subtitle:"Analyzing live market"}}/>}{result && <AndroidSignalCard result={result} symbol={symbol}/>}')
    .replace("case 'home':", home)
    .replace("case 'settings': return <SettingsView", "case 'settings': return <AndroidReferenceSettings")
    .replace('<BottomTabBar activeTab={activeTab} onTabChange={setActiveTab} tc={themeColor}/>', '<AndroidReferenceNavigation activeTab={activeTab} onTabChange={tab=>{setShowChartAnalyzer(false);setActiveTab(tab);}} tc={themeColor} selectedEA={selectedEA} botSettings={botSettings} running={showDraggableIcon} onScanner={handleOpenChartAnalyzer} onAdd={()=>setShowAddRobot(true)} onColorChange={handleColorChange}/>')
    .replace('<h1 style={{fontSize:16,fontWeight:700,letterSpacing:1,color:\'white\'}}>{botName||eaName}</h1>', '')
    .replace('<p style={{fontSize:10,color:\'rgba(255,255,255,0.3)\',marginTop:2,fontFamily:\'Orbitron\',letterSpacing:1}}>{allowedKeys.length} ACTIVE SYMBOL{allowedKeys.length!==1?\'S\':\'\'}</p>', '')
    .replace("const ANDROID_ALLOWED_INTERFACES = ['normal','square','glass','universe'];", "const ANDROID_ALLOWED_INTERFACES = ['normal','square','glass','universe','still_pane','sicario_nova','specter_x','neuro_scalper'];")
    .replace("window.__TN_THEME_ACCENT__ = themeColor?.accent || '#8b8b8b';", "document.documentElement.style.setProperty('--android-accent',themeColor?.accent || 'var(--android-default-accent)'); window.__TN_THEME_ACCENT__ = themeColor?.accent || '#8b8b8b';")
    .replace('<div className="scanner-header"><div><h2>TRADENEST SCANNER</h2><p>AI VISION · LIVE BROKER PRICES</p></div>', '<div className="scanner-header"><div className="ar-scanner-emblem"><SparklesIcon/></div><div><h2>NEURAL SCANNER</h2><p>5 AI MODELS · LIVE CONSENSUS</p></div>')
    .replace("const SESSIONS = [{id:'asia',label:'Asia'},{id:'london',label:'London'},{id:'newyork',label:'NY'},{id:'overlap',label:'Overlap'},{id:'any',label:'Any'}];", "const SESSIONS = [{id:'newyork',label:'NY OPEN'},{id:'ny_lunch',label:'NY LUNCH'},{id:'london',label:'LONDON OPEN'},{id:'london_killzone',label:'LONDON KILLZONE'},{id:'any',label:'ANY'}];")
    .replace(/              <div className="scanner-field"><label>SYMBOL<\/label>[\s\S]*?\{\/\* Preview \(uploaded screenshot\) \*\/\}/, `${scannerControls}\n              {/* Preview (uploaded screenshot) */}`)
    .replace(/                    \{\/\* Voice bar \*\/\}[\s\S]*?                  <\/div>\s*\);/, '                  </div>\n                );')
    .replace(/              \{\/\* Ask the AI — custom prompt \*\/\}[\s\S]*?(?=              \{\/\* Deepzin-style)/, '')
    .replace("Analyze {preview?'Screenshot + Live Chart':'Live Chart'}", 'ANALYZE MARKET');
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
