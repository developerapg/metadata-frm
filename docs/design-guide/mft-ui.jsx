// MFT Design System — Components & tokens
// All exports go to window.*

const FONT = "'IBM Plex Sans', sans-serif";
const MONO = "'IBM Plex Mono', monospace";

// ─── Layout ──────────────────────────────────────────────────────────────────
function Row({ gap=8, align='center', justify='flex-start', wrap=false, style={}, children }) {
  return <div style={{ display:'flex', flexDirection:'row', alignItems:align, justifyContent:justify, gap, flexWrap:wrap?'wrap':'nowrap', ...style }}>{children}</div>;
}
function Col({ gap=8, align='stretch', justify='flex-start', style={}, children }) {
  return <div style={{ display:'flex', flexDirection:'column', alignItems:align, justifyContent:justify, gap, ...style }}>{children}</div>;
}
function Sp({ n=1 }) { return <div style={{ flexShrink:0, height:n*6, width:n*6 }}/>; }

// ─── Text ─────────────────────────────────────────────────────────────────────
function T({ s=13, w=400, c='var(--t1)', mono=false, upper=false, children, style={} }) {
  return <span style={{ fontFamily:mono?MONO:FONT, fontSize:s, fontWeight:w, color:c, letterSpacing:upper?'0.07em':'normal', textTransform:upper?'uppercase':'none', lineHeight:1.45, ...style }}>{children}</span>;
}

// ─── Icons ───────────────────────────────────────────────────────────────────
const ICONS = {
  db:       'M12 3C7.6 3 4 4.7 4 7v10c0 2.3 3.6 4 8 4s8-1.7 8-4V7c0-2.3-3.6-4-8-4zm0 2c3.9 0 6 1.2 6 2s-2.1 2-6 2-6-1.2-6-2 2.1-2 6-2zm6 5.3c-1.3.9-3.6 1.4-6 1.4s-4.7-.5-6-1.4V10c0 .8 2.1 2 6 2s6-1.2 6-2v.3zm0 4c-1.3.9-3.6 1.4-6 1.4s-4.7-.5-6-1.4V14c0 .8 2.1 2 6 2s6-1.2 6-2v.3z',
  edit:     'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 000-1.41l-2.34-2.34a1 1 0 00-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
  play:     'M8 5v14l11-7z',
  plus:     'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
  x:        'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
  settings: 'M19.43 12.98c.04-.32.07-.64.07-.98s-.03-.66-.07-.98l2.11-1.65a.5.5 0 00.12-.64l-2-3.46a.5.5 0 00-.61-.22l-2.49 1a7.37 7.37 0 00-1.67-.97l-.38-2.65A.49.49 0 0014 3h-4a.49.49 0 00-.49.42l-.38 2.65a7.37 7.37 0 00-1.67.97l-2.49-1a.48.48 0 00-.61.22l-2 3.46a.48.48 0 00.12.64l2.11 1.65a7.6 7.6 0 00-.07.98c0 .32.03.66.07.98l-2.11 1.65a.49.49 0 00-.12.64l2 3.46c.13.22.38.3.61.22l2.49-1c.52.38 1.08.7 1.67.97l.38 2.65c.06.24.27.42.49.42h4c.24 0 .44-.18.49-.42l.38-2.65a7.37 7.37 0 001.67-.97l2.49 1c.23.09.48 0 .61-.22l2-3.46a.49.49 0 00-.12-.64l-2.11-1.65zM12 15.5a3.5 3.5 0 110-7 3.5 3.5 0 010 7z',
  search:   'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0016 9.5 6.5 6.5 0 109.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
  check:    'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
  warn:     'M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z',
  chevD:    'M16.59 8.59L12 13.17 7.41 8.59 6 10l6 6 6-6z',
  chevL:    'M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z',
  chevR:    'M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
  grip:     'M11 18c0 1.1-.9 2-2 2s-2-.9-2-2 .9-2 2-2 2 .9 2 2zm-2-8c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm6 4c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
  trash:    'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
  back:     'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',
};
function Ico({ n, size=14, c='currentColor', style={} }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill={c} style={{ flexShrink:0, display:'block', ...style }}><path d={ICONS[n]||ICONS.x}/></svg>;
}

// ─── Button ───────────────────────────────────────────────────────────────────
function Btn({ label, ico, variant='ghost', size='md', onClick, style={}, disabled=false }) {
  const V = {
    primary: { bg:'var(--accent)',   c:'#fff',          border:'transparent' },
    ghost:   { bg:'transparent',     c:'var(--t2)',      border:'var(--border)' },
    subtle:  { bg:'var(--bg-4)',     c:'var(--t1)',      border:'var(--border)' },
    danger:  { bg:'var(--err-dim)',  c:'var(--err)',     border:'var(--err-border)' },
    link:    { bg:'transparent',     c:'var(--accent)',  border:'transparent' },
  };
  const S = { sm:{px:8,py:3,fs:11}, md:{px:12,py:5,fs:13}, lg:{px:16,py:8,fs:14} };
  const v = V[variant]||V.ghost, s = S[size]||S.md;
  return (
    <div onClick={!disabled?onClick:undefined} style={{
      display:'inline-flex', alignItems:'center', gap:6,
      padding:`${s.py}px ${s.px}px`,
      background:v.bg, color:v.c,
      border:`1px solid ${v.border}`,
      borderRadius:4, fontFamily:FONT, fontSize:s.fs, fontWeight:500,
      cursor:disabled?'not-allowed':'pointer', opacity:disabled?.5:1,
      whiteSpace:'nowrap', userSelect:'none', ...style,
    }}>
      {ico && <Ico n={ico} size={s.fs} c={v.c}/>}
      {label && <span>{label}</span>}
    </div>
  );
}

// ─── Input ────────────────────────────────────────────────────────────────────
function Inp({ label, val='', ph='', req=false, type='text', w, mono=false, style={} }) {
  return (
    <Col gap={4} style={{ width:w, ...style }}>
      {label && <T s={11} c='var(--t3)' upper>{label}{req && <span style={{ color:'var(--err)', marginLeft:2 }}>*</span>}</T>}
      <div style={{ border:'1px solid var(--border)', borderRadius:4, background:'var(--bg-3)', padding:'6px 10px', fontFamily:mono?MONO:FONT, fontSize:13, color:val?'var(--t1)':'var(--t3)' }}>
        {type==='password'&&val ? '••••••••' : val || <span style={{ opacity:.5 }}>{ph||'—'}</span>}
      </div>
    </Col>
  );
}

// ─── Select ───────────────────────────────────────────────────────────────────
function Sel({ label, val='', req=false, w, style={} }) {
  return (
    <Col gap={4} style={{ width:w, ...style }}>
      {label && <T s={11} c='var(--t3)' upper>{label}{req && <span style={{ color:'var(--err)', marginLeft:2 }}>*</span>}</T>}
      <Row style={{ border:'1px solid var(--border)', borderRadius:4, background:'var(--bg-3)', padding:'6px 10px', fontFamily:FONT, fontSize:13, color:val?'var(--t1)':'var(--t3)' }} justify='space-between'>
        <span>{val || <span style={{ opacity:.5 }}>Seleccionar…</span>}</span>
        <Ico n="chevD" size={14} c="var(--t3)"/>
      </Row>
    </Col>
  );
}

// ─── Checkbox ─────────────────────────────────────────────────────────────────
function Chk({ label, checked=false }) {
  return (
    <Row gap={8} align='center'>
      <div style={{ width:14, height:14, border:`1.5px solid ${checked?'var(--accent)':'var(--border-strong)'}`, borderRadius:3, background:checked?'var(--accent)':'transparent', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
        {checked && <Ico n="check" size={10} c="#fff"/>}
      </div>
      {label && <T s={13}>{label}</T>}
    </Row>
  );
}

// ─── Badge ────────────────────────────────────────────────────────────────────
function Badge({ label, v='neutral' }) {
  const V = {
    success: { bg:'var(--success-dim)', c:'var(--success)' },
    warn:    { bg:'var(--warn-dim)',    c:'var(--warn)' },
    error:   { bg:'var(--err-dim)',     c:'var(--err)' },
    neutral: { bg:'var(--bg-4)',        c:'var(--t2)' },
    accent:  { bg:'var(--accent-dim)',  c:'var(--accent)' },
  };
  const s = V[v]||V.neutral;
  return <span style={{ display:'inline-flex', alignItems:'center', gap:4, padding:'2px 8px', borderRadius:3, background:s.bg, color:s.c, fontFamily:FONT, fontSize:11, fontWeight:500 }}>{label}</span>;
}

// ─── Tag (monospace label) ─────────────────────────────────────────────────────
function Tag({ label, accent=false }) {
  return <span style={{ display:'inline-flex', padding:'1px 6px', borderRadius:3, background:accent?'var(--accent-dim)':'var(--bg-4)', border:`1px solid ${accent?'var(--accent)30':'var(--border)'}`, fontFamily:MONO, fontSize:11, color:accent?'var(--accent)':'var(--t3)' }}>{label}</span>;
}

// ─── Table row ────────────────────────────────────────────────────────────────
function TRow({ cells=[], header=false, alt=false, actions, onClick }) {
  return (
    <div onClick={onClick} style={{ display:'flex', alignItems:'center', padding:'8px 20px', background:header?'var(--bg-3)':alt?'rgba(255,255,255,0.015)':'transparent', borderBottom:'1px solid var(--border)', cursor:onClick?'pointer':'default', gap:0, minHeight:38 }}>
      {cells.map((c,i) => (
        <div key={i} style={{ flex:c.flex||1, fontFamily:c.mono?MONO:FONT, fontSize:header?11:13, fontWeight:header?600:400, color:header?'var(--t3)':'var(--t1)', letterSpacing:header?'0.07em':'normal', textTransform:header?'uppercase':'none', paddingRight:12, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', display:'flex', alignItems:'center', gap:6 }}>
          {c.v}
        </div>
      ))}
      {actions && <div style={{ display:'flex', gap:6, flexShrink:0, marginLeft:'auto' }}>{actions}</div>}
    </div>
  );
}

// ─── Field card (designer canvas) ─────────────────────────────────────────────
function FieldCard({ label, type, active=false, req=false }) {
  return (
    <div style={{ border:`1px solid ${active?'var(--accent)':'var(--border)'}`, borderRadius:6, background:'var(--bg-3)', padding:'10px 12px', boxShadow:active?'0 0 0 3px var(--accent-dim)':'none' }}>
      <Row justify='space-between' align='center' style={{ marginBottom:8 }}>
        <Row gap={6}>
          <Ico n="grip" size={12} c="var(--t3)" style={{ cursor:'grab' }}/>
          <T s={13} w={500}>{label}{req&&<span style={{ color:'var(--err)', marginLeft:2 }}>*</span>}</T>
        </Row>
        <Tag label={type}/>
      </Row>
      <div style={{ height:30, borderRadius:4, border:'1px solid var(--border)', background:'var(--bg-2)', display:'flex', alignItems:'center', padding:'0 10px' }}>
        <T s={12} c='var(--t3)'>{label.toLowerCase()}…</T>
      </div>
    </div>
  );
}

// ─── Tree item ────────────────────────────────────────────────────────────────
function TreeItem({ name, type, flag, inCanvas, isLast }) {
  return (
    <div style={{ display:'flex', alignItems:'center', gap:8, padding:'6px 12px 6px 18px', borderBottom:`1px solid var(--border)18`, background:inCanvas?'var(--accent-dim)':'transparent', cursor:inCanvas?'default':'pointer', opacity:inCanvas?.55:1 }}>
      <T s={11} c='var(--border-strong)' mono style={{ flexShrink:0 }}>{isLast?'└─':'├─'}</T>
      <div style={{ width:13, height:13, border:`1.5px solid ${inCanvas?'var(--accent)':'var(--border-strong)'}`, borderRadius:2, background:inCanvas?'var(--accent)':'transparent', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
        {inCanvas && <Ico n="check" size={8} c="#fff"/>}
      </div>
      <T s={12} w={inCanvas?400:500} style={{ flex:1 }}>{name}</T>
      <T s={11} c='var(--t3)' mono>{type}</T>
      {flag && <Tag label={flag} accent={flag==='FK'}/>}
    </div>
  );
}

// ─── Drag zone ────────────────────────────────────────────────────────────────
function DragZone({ label='Arrastra campos aquí', style={} }) {
  return (
    <div style={{ border:`1.5px dashed var(--border-strong)`, borderRadius:6, background:'transparent', display:'flex', alignItems:'center', justifyContent:'center', height:54, color:'var(--t3)', fontFamily:FONT, fontSize:12, fontStyle:'italic', ...style }}>{label}</div>
  );
}

// ─── Log line ─────────────────────────────────────────────────────────────────
function LogLine({ ok=true, warn=false, text }) {
  return (
    <div style={{ fontFamily:MONO, fontSize:11, color:warn?'var(--warn)':ok?'var(--success)':'var(--t2)', padding:'3px 14px', borderBottom:`1px solid var(--border)10` }}>
      <span style={{ marginRight:8 }}>{warn?'⚠':ok?'✓':'·'}</span>{text}
    </div>
  );
}

// ─── Modal ───────────────────────────────────────────────────────────────────
function MFTModal({ title, onClose, children, w=500 }) {
  return (
    <div style={{ position:'absolute', inset:0, background:'rgba(0,0,0,0.65)', backdropFilter:'blur(3px)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:100 }}>
      <Col gap={0} style={{ width:w, borderRadius:8, overflow:'hidden', border:'1px solid var(--border-strong)', background:'var(--bg-2)', boxShadow:'0 32px 80px rgba(0,0,0,0.5)' }}>
        <Row style={{ padding:'14px 18px', borderBottom:'1px solid var(--border)', background:'var(--bg-3)' }} justify='space-between' align='center'>
          <T s={15} w={600}>{title}</T>
          <div onClick={onClose} style={{ cursor:'pointer', padding:4 }}><Ico n="x" size={16} c="var(--t2)"/></div>
        </Row>
        <div style={{ padding:22 }}>{children}</div>
      </Col>
    </div>
  );
}

// ─── Divider ──────────────────────────────────────────────────────────────────
function Divider({ label }) {
  return (
    <Row gap={8} align='center'>
      <div style={{ flex:1, height:1, background:'var(--border)' }}/>
      {label && <T s={11} c='var(--t3)'>{label}</T>}
      {label && <div style={{ flex:1, height:1, background:'var(--border)' }}/>}
    </Row>
  );
}

// ─── Sidebar ─────────────────────────────────────────────────────────────────
function MFTSidebar({ active, connections, onConn, onAddConn }) {
  const Item = ({ ico, label, mod }) => (
    <div style={{ display:'flex', alignItems:'center', gap:9, padding:'7px 16px', background:active===mod?'var(--accent-dim)':'transparent', borderLeft:`2px solid ${active===mod?'var(--accent)':'transparent'}`, cursor:'pointer', userSelect:'none' }}>
      <Ico n={ico} size={14} c={active===mod?'var(--accent)':'var(--t3)'}/>
      <T s={13} w={active===mod?500:400} c={active===mod?'var(--accent)':'var(--t2)'}>{label}</T>
    </div>
  );
  return (
    <Col gap={0} style={{ width:205, background:'var(--bg-2)', borderRight:'1px solid var(--border)', flexShrink:0, overflow:'hidden' }}>
      {/* Logo */}
      <Row gap={10} style={{ padding:'14px 16px 12px', borderBottom:'1px solid var(--border)' }} align='center'>
        <div style={{ width:26, height:26, borderRadius:6, background:'var(--accent)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
          <Ico n="db" size={14} c="#fff"/>
        </div>
        <T s={14} w={600}>MFT</T>
        <Badge label="Beta" v="neutral"/>
      </Row>

      {/* Connections */}
      <div style={{ padding:'10px 0 4px' }}>
        <T s={10} c='var(--t3)' upper style={{ padding:'0 16px', letterSpacing:'0.1em' }}>Conexiones</T>
      </div>
      {connections.map((c,i) => (
        <div key={i} onClick={()=>onConn(c)} style={{ display:'flex', alignItems:'center', gap:8, padding:'5px 16px', background:c.active?'var(--bg-4)':'transparent', cursor:'pointer', userSelect:'none' }}>
          <div style={{ width:7, height:7, borderRadius:'50%', flexShrink:0, background:c.active?'var(--success)':'var(--t3)' }}/>
          <T s={13} w={c.active?500:400} c={c.active?'var(--t1)':'var(--t2)'}>{c.name}</T>
        </div>
      ))}
      <div onClick={onAddConn} style={{ display:'flex', alignItems:'center', gap:6, padding:'5px 16px', cursor:'pointer', userSelect:'none' }}>
        <Ico n="plus" size={12} c="var(--t3)"/>
        <T s={12} c='var(--t3)'>Nueva conexión</T>
      </div>

      {/* Modules */}
      <div style={{ padding:'14px 0 4px' }}>
        <T s={10} c='var(--t3)' upper style={{ padding:'0 16px', letterSpacing:'0.1em' }}>Módulos</T>
      </div>
      <Item ico="db"       label="Schema Ingestion" mod="ingestion"/>
      <Item ico="edit"     label="Form Designer"    mod="designer"/>
      <Item ico="play"     label="Runtime"          mod="runtime"/>

      <div style={{ flex:1 }}/>
      <div style={{ borderTop:'1px solid var(--border)', padding:'4px 0' }}>
        <div style={{ display:'flex', alignItems:'center', gap:9, padding:'7px 16px', cursor:'pointer' }}>
          <Ico n="settings" size={14} c="var(--t3)"/>
          <T s={13} c='var(--t3)'>Configuración</T>
        </div>
      </div>
    </Col>
  );
}

// ─── Breadcrumb ───────────────────────────────────────────────────────────────
function Breadcrumb({ items=[] }) {
  return (
    <Row gap={6} style={{ padding:'8px 20px', borderBottom:'1px solid var(--border)', background:'var(--bg-2)', flexShrink:0 }}>
      {items.map((item,i) => (
        <React.Fragment key={i}>
          {i>0 && <Ico n="chevR" size={12} c="var(--t3)"/>}
          <T s={12} c={i===items.length-1?'var(--t1)':'var(--t3)'} w={i===items.length-1?500:400}>{item}</T>
        </React.Fragment>
      ))}
    </Row>
  );
}

// ─── Status bar ───────────────────────────────────────────────────────────────
function StatusBar({ left, right }) {
  return (
    <Row style={{ padding:'4px 20px', borderTop:'1px solid var(--border)', background:'var(--bg-2)', flexShrink:0 }} justify='space-between' align='center'>
      <T s={11} c='var(--t3)'>{left}</T>
      {right}
    </Row>
  );
}

// ─── Shared data ─────────────────────────────────────────────────────────────
const CONNECTIONS = [
  {name:'northwind_db', host:'localhost', schema:'public', active:true},
  {name:'crm_prod',     host:'10.0.0.5', schema:'crm',    active:false},
  {name:'inventory_v2', host:'10.0.0.8', schema:'inv',    active:false},
];

// Export everything
Object.assign(window, {
  FONT, MONO, CONNECTIONS,
  Row, Col, Sp, T, Ico,
  Btn, Inp, Sel, Chk, Badge, Tag,
  TRow, FieldCard, TreeItem, DragZone, LogLine,
  MFTModal, Divider, MFTSidebar, Breadcrumb, StatusBar,
});
