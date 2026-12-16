import React, { useMemo, useState } from 'react';

const initialClients = [
  { id: 1, name: 'José Pedro', phone: '(64) 99999-1234', visits: 4 },
  { id: 2, name: 'Carlos Henrique', phone: '(64) 98888-5678', visits: 7 },
  { id: 3, name: 'Pedro Silva', phone: '(64) 97777-4321', visits: 2 },
];

function App() {
  const [clients, setClients] = useState(initialClients);
  const [activeTab, setActiveTab] = useState('cliente');
  const [selectedId, setSelectedId] = useState(1);
  const [search, setSearch] = useState('');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [notice, setNotice] = useState('');

  const selected = clients.find(c => c.id === selectedId) || clients[0];
  const filtered = useMemo(() => clients.filter(c =>
    (c.name + ' ' + c.phone).toLowerCase().includes(search.toLowerCase())
  ), [clients, search]);

  function addVisit() {
    if (selected.visits >= 10) return;
    setClients(prev => prev.map(c => c.id === selected.id ? { ...c, visits: c.visits + 1 } : c));
    setNotice(selected.visits === 9 ? 'Recompensa desbloqueada: 1 corte de cabelo grátis!' : 'Visita registrada com sucesso!');
  }

  function createClient(e) {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim()) return;
    const client = { id: Date.now(), name: newName.trim(), phone: newPhone.trim(), visits: 0 };
    setClients(prev => [...prev, client]);
    setSelectedId(client.id);
    setNewName('');
    setNewPhone('');
    setNotice('Cliente cadastrado nesta demonstração.');
  }

  return (
    <main className="shell">
      <header className="brand">
        <div>
          <div className="brand-name">BEST</div>
          <div className="brand-sub">BARBEARIA</div>
        </div>
        <div className="scissors">✂</div>
      </header>

      <section className="intro">
        <span className="eyebrow">CLUBE DE FIDELIDADE</span>
        <h1>Seu estilo merece recompensa.</h1>
        <p>Um ponto por visita. Complete 10 visitas e ganhe um corte de cabelo grátis.</p>
      </section>

      <nav className="tabs" aria-label="Navegação">
        <button className={activeTab === 'cliente' ? 'tab active' : 'tab'} onClick={() => {setActiveTab('cliente'); setNotice('');}}>Cartão do cliente</button>
        <button className={activeTab === 'barbeiro' ? 'tab active' : 'tab'} onClick={() => {setActiveTab('barbeiro'); setNotice('');}}>Painel do barbeiro</button>
      </nav>

      {activeTab === 'cliente' ? (
        <section className="card">
          <div className="card-top">
            <span className="mini-brand">BEST BARBEARIA</span>
            <span className="status">FIDELIDADE</span>
          </div>
          <div className="eyebrow gold">CARTÃO DE FIDELIDADE</div>
          <h2>{selected.name}</h2>
          <div className="progress-line">
            <strong>{selected.visits}<small> / 10 visitas</small></strong>
            <span>{Math.round(selected.visits / 10 * 100)}%</span>
          </div>
          <div className="stamps">
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i} className={i < selected.visits ? 'stamp filled' : 'stamp'}>{i < selected.visits ? '✓' : i + 1}</div>
            ))}
          </div>
          {selected.visits >= 10 ? (
            <div className="reward"><strong>RECOMPENSA DESBLOQUEADA</strong><span>Você ganhou 1 corte de cabelo grátis!</span></div>
          ) : (
            <div className="remaining">Faltam <strong>{10 - selected.visits} visitas</strong> para ganhar um corte de cabelo grátis.</div>
          )}
          <div className="card-footer">BEST BARBEARIA <span>•</span> SEU CARTÃO EXCLUSIVO</div>
        </section>
      ) : (
        <section className="panel">
          <div className="panel-heading">
            <div><span className="eyebrow">ÁREA ADMINISTRATIVA</span><h2>Painel do barbeiro</h2></div>
            <span className="status">DEMONSTRAÇÃO</span>
          </div>

          <label className="label" htmlFor="search">Buscar cliente por nome ou telefone</label>
          <input id="search" className="field" value={search} onChange={e => setSearch(e.target.value)} placeholder="Ex.: José Pedro ou 99999..." />

          <div className="client-list">
            {filtered.map(client => (
              <button key={client.id} className={client.id === selectedId ? 'client-row chosen' : 'client-row'} onClick={() => {setSelectedId(client.id); setNotice('');}}>
                <span><strong>{client.name}</strong><small>{client.phone}</small></span>
                <b>{client.visits}/10 <small>pontos</small></b>
              </button>
            ))}
            {filtered.length === 0 && <p className="empty">Nenhum cliente encontrado.</p>}
          </div>

          <div className="selected-client">
            <span className="eyebrow">CLIENTE SELECIONADO</span>
            <h3>{selected.name}</h3>
            <div className="big-points">{selected.visits}<small> / 10 pontos</small></div>
            <button className="primary" onClick={addVisit} disabled={selected.visits >= 10}>＋ Registrar visita</button>
            {selected.visits >= 10 && <p className="success-text">Corte de cabelo grátis liberado!</p>}
          </div>

          <form className="new-client" onSubmit={createClient}>
            <h3>Cadastrar novo cliente</h3>
            <input className="field" value={newName} onChange={e => setNewName(e.target.value)} placeholder="Nome completo" required />
            <input className="field" value={newPhone} onChange={e => setNewPhone(e.target.value)} placeholder="Telefone / WhatsApp" required />
            <button className="secondary" type="submit">Cadastrar cliente</button>
          </form>
        </section>
      )}

      {notice && <div className="notice" role="status">{notice}</div>}
      <footer>BEST BARBEARIA <span>•</span> FIDELIDADE DIGITAL</footer>
      <p className="disclaimer">Protótipo demonstrativo. Os dados ainda ficam apenas nesta sessão e não são compartilhados entre dispositivos. Antes de usar com clientes reais, será necessário conectar um banco de dados e proteger o acesso do barbeiro.</p>
    </main>
  );
}

export default App;