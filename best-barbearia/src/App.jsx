
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './supabase.js';

function onlyNumbers(value) {
  return value.replace(/\D/g, '');
}

function formatDate(date) {
  return new Date(date).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function App() {
  const [activeTab, setActiveTab] = useState('cliente');

  const [phone, setPhone] = useState('');
  const [card, setCard] = useState(null);
  const [clientLoading, setClientLoading] = useState(false);
const [pushLoading, setPushLoading] = useState(false);
  const [pushTestLoading, setPushTestLoading] = useState(false);
const [pushEnabled, setPushEnabled] = useState(false);
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  const [clients, setClients] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState('');

  const [visits, setVisits] = useState([]);
  const [rewards, setRewards] = useState([]);

  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');

  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [savingVisit, setSavingVisit] = useState(false);
  const [undoingVisit, setUndoingVisit] = useState(false);
  const [redeeming, setRedeeming] = useState(false);
  const [giftOpen, setGiftOpen] = useState(false);

  const visitLock = useRef(false);
  const undoLock = useRef(false);
  const rewardLock = useRef(false);
  const giftSeen = useRef(new Set());

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session) {
      loadAdminData();
    } else {
      setClients([]);
      setVisits([]);
      setRewards([]);
      setSelectedId('');
    }
  }, [session]);

  async function loadAdminData() {
    setLoading(true);

    const [customersResult, visitsResult, rewardsResult] =
      await Promise.all([
        supabase.from('customers').select('*').order('name'),
        supabase
          .from('visits')
          .select('id, customer_id, created_at, voided_at'),
        supabase
          .from('rewards')
          .select('id, customer_id, redeemed_at')
      ]);

    if (
      customersResult.error ||
      visitsResult.error ||
      rewardsResult.error
    ) {
      setNotice(
        customersResult.error?.message ||
        visitsResult.error?.message ||
        rewardsResult.error?.message
      );
      setLoading(false);
      return;
    }

    const customerData = customersResult.data || [];

    setClients(customerData);
    setVisits(visitsResult.data || []);
    setRewards(rewardsResult.data || []);

    setSelectedId(current => {
      if (customerData.some(client => client.id === current)) {
        return current;
      }
      return customerData[0]?.id || '';
    });

    setLoading(false);
  }

  const clientsWithVisits = useMemo(() => {
    return clients.map(client => {
      const lastReward = rewards
        .filter(reward => reward.customer_id === client.id)
        .map(reward => new Date(reward.redeemed_at).getTime())
        .sort((a, b) => b - a)[0] || 0;

      const count = visits.filter(visit =>
        visit.customer_id === client.id &&
        !visit.voided_at &&
        new Date(visit.created_at).getTime() > lastReward
      ).length;

      return { ...client, visits: count };
    });
  }, [clients, visits, rewards]);

  const selected = clientsWithVisits.find(
    client => client.id === selectedId
  );

  const filtered = clientsWithVisits.filter(client =>
    `${client.name} ${client.phone}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const selectedHistory = useMemo(() => {
    if (!selectedId) return [];

    const visitEvents = visits
      .filter(visit => visit.customer_id === selectedId)
      .map(visit => ({
        id: visit.id,
        type: visit.voided_at ? 'cancelled' : 'visit',
        date: visit.voided_at || visit.created_at
      }));

    const rewardEvents = rewards
      .filter(reward => reward.customer_id === selectedId)
      .map(reward => ({
        id: reward.id,
        type: 'reward',
        date: reward.redeemed_at
      }));

    return [...visitEvents, ...rewardEvents].sort(
      (a, b) => new Date(b.date) - new Date(a.date)
    );
  }, [selectedId, visits, rewards]);
  async function sendTestNotification() {
  if (!selected?.id) {
    setNotice('Selecione um cliente primeiro.');
    return;
  }

  setPushTestLoading(true);
  setNotice('');

  try {
    const { data, error } = await supabase.functions.invoke('send-push', {
      body: {
        customer_id: selected.id,
        title: 'Best Barbearia 🔔',
        body: 'Teste realizado! As notificações da Best Barbearia estão funcionando.',
        url: '/'
      }
    });

    if (error) throw error;

    if (!data?.sent) {
      throw new Error('Nenhuma notificação foi enviada.');
    }

    setNotice('Notificação de teste enviada!');
  } catch (error) {
    console.error(error);
    setNotice('Erro no teste: ' + error.message);
  } finally {
    setPushTestLoading(false);
  }
}
async function enableNotifications() {
  if (!card?.found) return;

  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    setNotice('Seu navegador não oferece suporte a notificações.');
    return;
  }

  setPushLoading(true);
  setNotice('');

  try {
    const permission = await Notification.requestPermission();

    if (permission !== 'granted') {
      setNotice('Você precisa permitir as notificações.');
      return;
    }

    const registration = await navigator.serviceWorker.ready;

    const publicKey = 'BKtPMShIVwW8RAbkDBV-UVoZmRvs3zyW8wTjdENsywCQrQ3K0Pi9dF4RrwHQMMwrZElfunK-Xv2RqWJ1LE3O0Ec';

    const applicationServerKey = Uint8Array.from(
      atob(publicKey.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - publicKey.length % 4) % 4)),
      char => char.charCodeAt(0)
    );

    let subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey
      });
    }

    const keys = subscription.toJSON().keys;

    const { error } = await supabase.rpc('register_push_subscription', {
      p_phone: onlyNumbers(phone),
      p_endpoint: subscription.endpoint,
      p_p256dh: keys.p256dh,
      p_auth: keys.auth
    });

    if (error) throw error;

    setPushEnabled(true);
    setNotice('Notificações ativadas com sucesso!');
  } catch (error) {
    console.error(error);
    setNotice('Não foi possível ativar as notificações.');
  } finally {
    setPushLoading(false);
  }
}
  async function consultCard(event) {
    event.preventDefault();

    setClientLoading(true);
    setCard(null);
    setNotice('');

    const normalizedPhone = onlyNumbers(phone);

    const { data, error } = await supabase.rpc('get_loyalty_card', {
      p_phone: normalizedPhone
    });

    if (error) {
      setNotice('Não foi possível consultar o cartão. Tente novamente.');
    } else if (!data?.found) {
      setCard({ found: false });
    } else {
      setCard(data);

      const key = `cliente-${normalizedPhone}`;

      if (
        Number(data.visits) >= 10 &&
        !giftSeen.current.has(key)
      ) {
        giftSeen.current.add(key);
        setGiftOpen(true);
      }
    }

    setClientLoading(false);
  }

  async function login(event) {
    event.preventDefault();

    setLoginLoading(true);
    setNotice('');

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      setNotice('E-mail ou senha incorretos.');
    }

    setLoginLoading(false);
  }

  async function logout() {
    await supabase.auth.signOut();

    setClients([]);
    setVisits([]);
    setRewards([]);
    setSelectedId('');
    setNotice('');
    setPassword('');
  }

  async function createClient(event) {
    event.preventDefault();
    setNotice('');

    const name = newName.trim();
    const normalizedPhone = onlyNumbers(newPhone);

    if (!name || normalizedPhone.length < 10) {
      setNotice('Informe o nome e um telefone válido.');
      return;
    }

    const { data, error } = await supabase
      .from('customers')
      .insert([{ name, phone: normalizedPhone }])
      .select()
      .single();

    if (error) {
      setNotice(
        error.code === '23505'
          ? 'Esse telefone já está cadastrado.'
          : error.message
      );
      return;
    }

    setNewName('');
    setNewPhone('');
    setSelectedId(data.id);
    setNotice('Cliente cadastrado com sucesso!');

    await loadAdminData();
  }

  async function addVisit() {
    if (
      !selected ||
      selected.visits >= 10 ||
      visitLock.current
    ) {
      return;
    }

    visitLock.current = true;
    setSavingVisit(true);
    setNotice('');

    try {
      const { error } = await supabase.rpc('add_customer_visit', {
        p_customer_id: selected.id
      });

      if (error) {
        setNotice('Erro ao registrar visita: ' + error.message);
        return;
      }

    if (selected.visits === 8) {
  try {
    const { error: pushError } = await supabase.functions.invoke('send-push', {
      body: {
        customer_id: selected.id,
        title: 'Best Barbearia 💈',
        body: 'Você está quase lá! Falta apenas 1 visita para conquistar seu corte grátis. Estamos esperando você!',
        url: '/'
      }
    });

    if (pushError) {
      console.error('Erro na notificação de 9 visitas:', pushError);
    }
  } catch (error) {
    console.error('Erro na notificação de 9 visitas:', error);
  }
}
if (selected.visits === 9) {
  try {
    const { error: pushError } = await supabase.functions.invoke('send-push', {
      body: {
        customer_id: selected.id,
        title: 'Best Barbearia 🎁',
        body: 'Parabéns! Você conquistou um corte grátis! Venha aproveitar sua recompensa.',
        url: '/'
      }
    });

    if (pushError) {
      console.error('Erro na notificação de 10 visitas:', pushError);
    }
  } catch (error) {
    console.error('Erro na notificação de 10 visitas:', error);
  }
}
if (selected.visits === 9) {
  const key = `admin-${selected.id}`;

  if (!giftSeen.current.has(key)) {
    giftSeen.current.add(key);
    setGiftOpen(true);
  }
}
      setNotice(
        selected.visits === 9
          ? 'Visita registrada! O corte grátis foi liberado!'
          : 'Visita registrada com sucesso!'
      );

      await loadAdminData();
    } finally {
      visitLock.current = false;
      setSavingVisit(false);
    }
  }

  async function undoLastVisit() {
    if (
      !selected ||
      selected.visits === 0 ||
      undoLock.current
    ) {
      return;
    }

    undoLock.current = true;
    setUndoingVisit(true);
    setNotice('');

    try {
      const { data, error } = await supabase.rpc(
        'undo_last_customer_visit',
        { p_customer_id: selected.id }
      );

      if (error) {
        setNotice('Erro ao desfazer visita: ' + error.message);
        return;
      }

      if (!data) {
        setNotice('Não existe visita para desfazer neste ciclo.');
        return;
      }

      setNotice('Última visita desfeita com sucesso!');
      await loadAdminData();
    } finally {
      undoLock.current = false;
      setUndoingVisit(false);
    }
  }

  async function redeemReward() {
    if (
      !selected ||
      selected.visits < 10 ||
      rewardLock.current
    ) {
      return;
    }

    rewardLock.current = true;
    setRedeeming(true);
    setNotice('');

    try {
      const { error } = await supabase
        .from('rewards')
        .insert([{ customer_id: selected.id }]);

      if (error) {
        setNotice('Erro ao registrar o resgate: ' + error.message);
        return;
      }

      setNotice(
        'Corte grátis resgatado! Um novo ciclo de visitas começou.'
      );

      await loadAdminData();
    } finally {
      rewardLock.current = false;
      setRedeeming(false);
    }
  }

  function renderStamps(count) {
    return (
      <div className="stamps">
        {Array.from({ length: 10 }, (_, index) => (
          <div
            key={index}
            className={index < count ? 'stamp filled' : 'stamp'}
          >
            {index < count ? '✓' : index + 1}
          </div>
        ))}
      </div>
    );
  }

  function renderHistory() {
    return (
      <div className="new-client">
        <h3>Histórico do cliente</h3>

        {selectedHistory.length === 0 ? (
          <p className="empty">
            Nenhuma movimentação registrada para este cliente.
          </p>
        ) : (
          <div className="client-list">
            {selectedHistory.map(item => (
              <div
                key={`${item.type}-${item.id}`}
                className="client-row"
                style={{ cursor: 'default' }}
              >
                <span>
                  <strong>
                    {item.type === 'visit' && '✓ Visita registrada'}
                    {item.type === 'cancelled' && '↶ Visita desfeita'}
                    {item.type === 'reward' && '★ Corte grátis resgatado'}
                  </strong>
                  <small>{formatDate(item.date)}</small>
                </span>

                <b style={{
                  color:
                    item.type === 'cancelled'
                      ? '#d98c75'
                      : item.type === 'reward'
                        ? '#e0c16b'
                        : '#a9c995'
                }}>
                  {item.type === 'visit' && '+1 ponto'}
                  {item.type === 'cancelled' && 'Cancelada'}
                  {item.type === 'reward' && 'Resgate'}
                </b>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  function renderGift() {
    if (!giftOpen) return null;

    return (
      <div className="gift-overlay">
        <div className="gift-content">
          <div className="gift-scene">
            <div className="gift-glow"></div>
            <div className="gift-box">
              <div className="gift-ribbon"></div>
              <div className="gift-bow"></div>
            </div>
          </div>

          <h2>PARABÉNS!</h2>

          <p>
            Você conquistou sua recompensa!
            <br />
            <strong>1 CORTE DE CABELO GRÁTIS!</strong>
          </p>

          <button
            className="gift-close"
            onClick={() => setGiftOpen(false)}
          >
            Aproveitar minha recompensa
          </button>
        </div>
      </div>
    );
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
        <p>
          Um ponto por visita. Complete 10 visitas e ganhe um corte de cabelo grátis.
        </p>
      </section>

      <nav className="tabs">
        <button
          className={activeTab === 'cliente' ? 'tab active' : 'tab'}
          onClick={() => {
            setActiveTab('cliente');
            setNotice('');
          }}
        >
          Cartão do cliente
        </button>

        <button
          className={activeTab === 'barbeiro' ? 'tab active' : 'tab'}
          onClick={() => {
            setActiveTab('barbeiro');
            setNotice('');
          }}
        >
          Painel do barbeiro
        </button>
      </nav>

      {activeTab === 'cliente' && (
        <section className="card">
          <div className="card-top">
            <span className="mini-brand">BEST BARBEARIA</span>
            <span className="status">FIDELIDADE</span>
          </div>

          <div className="eyebrow gold">CARTÃO DE FIDELIDADE</div>

          <form onSubmit={consultCard}>
            <label className="label" htmlFor="client-phone">
              Consulte seu cartão pelo telefone
            </label>

            <input
              id="client-phone"
              className="field"
              value={phone}
              onChange={event => setPhone(event.target.value)}
              placeholder="Digite seu telefone"
              required
            />

            <button className="primary" disabled={clientLoading}>
              {clientLoading ? 'Consultando...' : 'Consultar meu cartão'}
            </button>
          </form>

          {card?.found === false && (
            <p className="notice">
              Não encontramos um cartão com esse telefone.
            </p>
          )}

          {card?.found && (
            <>
              <h2>{card.name}</h2>

              <div className="progress-line">
                <strong>
                  {card.visits}
                  <small> / 10 visitas</small>
                </strong>
                <span>{Math.min(card.visits * 10, 100)}%</span>
              </div>

              {renderStamps(Math.min(card.visits, 10))}
<button
  className="secondary"
  onClick={enableNotifications}
  disabled={pushLoading || pushEnabled}
  style={{ marginTop: 15 }}
>
  {pushLoading
    ? 'Ativando...'
    : pushEnabled
      ? '✓ Notificações ativadas'
      : '🔔 Ativar notificações'}
</button>
              {card.visits >= 10 ? (
                <div className="reward">
                  <strong>RECOMPENSA DESBLOQUEADA</strong>
                  <span>Você ganhou 1 corte de cabelo grátis!</span>
                </div>
              ) : (
                <div className="remaining">
                  Faltam <strong>{10 - card.visits} visitas</strong> para ganhar um corte grátis.
                </div>
              )}
            </>
          )}

          <div className="card-footer">
            BEST BARBEARIA <span>•</span> SEU CARTÃO EXCLUSIVO
          </div>
        </section>
      )}

      {activeTab === 'barbeiro' && (
        <section className="panel">
          {!session ? (
            <>
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">ÁREA RESTRITA</span>
                  <h2>Login do barbeiro</h2>
                </div>
                <span className="status">ADMIN</span>
              </div>

              <form onSubmit={login}>
                <label className="label">E-mail</label>
                <input
                  className="field"
                  type="email"
                  value={email}
                  onChange={event => setEmail(event.target.value)}
                  placeholder="Seu e-mail"
                  required
                />

                <label className="label">Senha</label>
                <input
                  className="field"
                  type="password"
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                  placeholder="Sua senha"
                  required
                />

                <button className="primary" disabled={loginLoading}>
                  {loginLoading ? 'Entrando...' : 'Entrar no painel'}
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">ÁREA ADMINISTRATIVA</span>
                  <h2>Painel do barbeiro</h2>
                </div>

                <button className="secondary" onClick={logout}>
                  Sair
                </button>
              </div>

              <label className="label">
                Buscar cliente por nome ou telefone
              </label>

              <input
                className="field"
                value={search}
                onChange={event => setSearch(event.target.value)}
                placeholder="Digite o nome ou telefone"
              />

              {loading && (
                <p className="empty">Carregando clientes...</p>
              )}

              <div className="client-list">
                {filtered.map(client => (
                  <button
                    key={client.id}
                    className={
                      client.id === selectedId
                        ? 'client-row chosen'
                        : 'client-row'
                    }
                    onClick={() => setSelectedId(client.id)}
                  >
                    <span>
                      <strong>{client.name}</strong>
                      <small>{client.phone}</small>
                    </span>

                    <b>
                      {client.visits}/10 <small>pontos</small>
                    </b>
                  </button>
                ))}

                {!loading && filtered.length === 0 && (
                  <p className="empty">Nenhum cliente encontrado.</p>
                )}
              </div>

              {selected && (
                <>
                  <div className="selected-client">
                    <span className="eyebrow">CLIENTE SELECIONADO</span>
                    <h3>{selected.name}</h3>

                    <div className="big-points">
                      {selected.visits}
                      <small> / 10 pontos</small>
                    </div>

                    {renderStamps(Math.min(selected.visits, 10))}
<button
  className="secondary"
  onClick={sendTestNotification}
  disabled={pushTestLoading}
  style={{ marginTop: 10 }}
>
  {pushTestLoading
    ? 'Enviando teste...'
    : '🔔 Testar notificação'}
</button>
                    <button
                      className="primary"
                      onClick={addVisit}
                      disabled={savingVisit || selected.visits >= 10}
                    >
                      {savingVisit ? 'Registrando...' : '＋ Registrar visita'}
                    </button>

                    <button
                      className="secondary"
                      style={{ marginTop: 10 }}
                      onClick={undoLastVisit}
                      disabled={undoingVisit || selected.visits === 0}
                    >
                      {undoingVisit
                        ? 'Desfazendo...'
                        : '↶ Desfazer última visita'}
                    </button>

                    {selected.visits >= 10 && (
                      <>
                        <p className="success-text">
                          Corte grátis liberado!
                        </p>

                        <button
                          className="secondary"
                          style={{ marginTop: 10 }}
                          onClick={redeemReward}
                          disabled={redeeming}
                        >
                          {redeeming
                            ? 'Registrando resgate...'
                            : 'Confirmar resgate do corte grátis'}
                        </button>
                      </>
                    )}
                  </div>

                  {renderHistory()}
                </>
              )}

              <form className="new-client" onSubmit={createClient}>
                <h3>Cadastrar novo cliente</h3>

                <input
                  className="field"
                  value={newName}
                  onChange={event => setNewName(event.target.value)}
                  placeholder="Nome completo"
                  required
                />

                <input
                  className="field"
                  value={newPhone}
                  onChange={event => setNewPhone(event.target.value)}
                  placeholder="Telefone / WhatsApp"
                  required
                />

                <button className="secondary" type="submit">
                  Cadastrar cliente
                </button>
              </form>
            </>
          )}
        </section>
      )}

      {notice && (
        <div className="notice" role="status">
          {notice}
        </div>
      )}

      <footer>
        BEST BARBEARIA <span>•</span> FIDELIDADE DIGITAL
      </footer>

      {renderGift()}
    </main>
  );
}

export default App;
