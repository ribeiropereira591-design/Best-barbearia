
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
