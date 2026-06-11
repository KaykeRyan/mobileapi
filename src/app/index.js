// src/app/index.js — tela principal do Expo Router
// Expo Router: esta tela é a index principal
 
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity,
  Image, StyleSheet, Modal, ScrollView, ActivityIndicator,
  Alert, RefreshControl, StatusBar, SafeAreaView,
} from 'react-native';
 
// ──────────────────────────────────────────────────────────────────────────────
// CONFIG
// Emulador Android  → 10.0.2.2
// Dispositivo físico → IP da sua máquina na rede Wi-Fi, ex: 192.168.1.100
// ──────────────────────────────────────────────────────────────────────────────
const API_BASE = 'http://192.168.0.16:8000';
// Fallback: busca direto na PokéAPI se o backend local estiver offline
const POKEAPI = 'https://pokeapi.co/api/v2';
 
// ── CORES ────────────────────────────────────────────────────────────────────
const COLORS = {
  bg: '#0f0f1a', card: '#16213e', card2: '#1e2a4a',
  red: '#e33500', yellow: '#FFD700', blue: '#3B5EDB',
  green: '#4CAF50', text: '#e8eaf6', muted: '#8892b0',
  border: '#ffffff15',
};
 
const TYPE_COLORS = {
  fire: '#FF6B35', water: '#4FC3F7', grass: '#66BB6A', electric: '#FFEE58',
  psychic: '#F48FB1', ice: '#80DEEA', dragon: '#7B1FA2', dark: '#424242',
  fairy: '#F8BBD9', fighting: '#E64A19', poison: '#9C27B0', ground: '#BCAAA4',
  rock: '#78909C', bug: '#8BC34A', ghost: '#512DA8', steel: '#90A4AE',
  flying: '#90CAF9', normal: '#BDBDBD',
};
 
// ── API HELPERS ──────────────────────────────────────────────────────────────
async function fetchPokemons(search = '', limit = 40, offset = 0) {
  try {
    const url = `${API_BASE}/api/pokemons?limit=${limit}&offset=${offset}${search ? '&search=' + search : ''}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('backend offline');
    const data = await res.json();
 
    // ✅ FIX: backend retorna { results: [...], total: N }
    const list = data.results ?? data.data ?? (Array.isArray(data) ? data : []);
 
    // Normaliza cada item para garantir o campo 'image'
    const normalized = list.map(p => ({
      ...p,
      image: p.image ?? p.sprite ?? null,
    }));
 
    return { data: normalized, total: data.total ?? normalized.length, fromBackend: true };
  } catch {
    // fallback PokeAPI
    const res = await fetch(`${POKEAPI}/pokemon?limit=${limit}&offset=${offset}`);
    const json = await res.json();
    const details = await Promise.all(
      json.results.map(p => fetch(p.url).then(r => r.json()))
    );
    const mapped = details.map(p => ({
      id: p.id,
      name: p.name.charAt(0).toUpperCase() + p.name.slice(1),
      number: p.id,
      types: p.types.map(t => t.type.name),
      image: p.sprites.other['official-artwork'].front_default || p.sprites.front_default,
      hp: p.stats.find(s => s.stat.name === 'hp')?.base_stat ?? 0,
      attack: p.stats.find(s => s.stat.name === 'attack')?.base_stat ?? 0,
      defense: p.stats.find(s => s.stat.name === 'defense')?.base_stat ?? 0,
      speed: p.stats.find(s => s.stat.name === 'speed')?.base_stat ?? 0,
    }));
    const filtered = search
      ? mapped.filter(p => p.name.toLowerCase().includes(search.toLowerCase()))
      : mapped;
    return { data: filtered, total: json.count, fromBackend: false };
  }
}
 
async function fetchPokemon(id) {
  try {
    const res = await fetch(`${API_BASE}/api/pokemons/${id}`);
    if (!res.ok) throw new Error();
    const p = await res.json();
    // ✅ FIX: normaliza image/sprite
    return { ...p, image: p.image ?? p.sprite ?? null };
  } catch {
    const res = await fetch(`${POKEAPI}/pokemon/${id}`);
    const p = await res.json();
    return {
      id: p.id,
      name: p.name.charAt(0).toUpperCase() + p.name.slice(1),
      number: p.id,
      types: p.types.map(t => t.type.name),
      image: p.sprites.other['official-artwork'].front_default || p.sprites.front_default,
      hp: p.stats.find(s => s.stat.name === 'hp')?.base_stat ?? 0,
      attack: p.stats.find(s => s.stat.name === 'attack')?.base_stat ?? 0,
      defense: p.stats.find(s => s.stat.name === 'defense')?.base_stat ?? 0,
      speed: p.stats.find(s => s.stat.name === 'speed')?.base_stat ?? 0,
    };
  }
}
 
async function createPokemon(payload) {
  const res = await fetch(`${API_BASE}/api/pokemons`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Erro ao criar Pokémon');
  }
  return res.json();
}
 
async function updatePokemon(id, payload) {
  const res = await fetch(`${API_BASE}/api/pokemons/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Erro ao atualizar Pokémon');
  }
  return res.json();
}
 
async function deletePokemon(id) {
  const res = await fetch(`${API_BASE}/api/pokemons/${id}`, {
    method: 'DELETE',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error('Erro ao deletar Pokémon');
}
 
// ── TIPOS disponíveis ────────────────────────────────────────────────────────
const ALL_TYPES = Object.keys(TYPE_COLORS);
 
const EMPTY_FORM = {
  name: '', number: '', image: '',
  hp: '', attack: '', defense: '', speed: '',
  types: [],
};
 
// ─────────────────────────────────────────────────────────────────────────────
// COMPONENTE PRINCIPAL
// ─────────────────────────────────────────────────────────────────────────────
export default function Index() {
  const [pokemons, setPokemons] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const [backendOnline, setBackendOnline] = useState(null);
 
  // Modal detalhe
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
 
  // Modal form (criar / editar)
  const [formVisible, setFormVisible] = useState(false);
  const [formMode, setFormMode] = useState('create'); // 'create' | 'edit'
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formSaving, setFormSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
 
  const LIMIT = 20;
 
  // ── carrega lista ──────────────────────────────────────────────────────────
  const load = useCallback(async (reset = false) => {
    const currentOffset = reset ? 0 : offset;
    try {
      reset ? setLoading(true) : setLoadingMore(true);
      const result = await fetchPokemons(search, LIMIT, currentOffset);
      setBackendOnline(result.fromBackend);
      if (reset) {
        setPokemons(result.data);
        setOffset(LIMIT);
      } else {
        setPokemons(prev => [...prev, ...result.data]);
        setOffset(currentOffset + LIMIT);
      }
      setTotal(result.total);
    } catch (e) {
      Alert.alert('Erro', e.message);
    } finally {
      setLoading(false);
      setLoadingMore(false);
      setRefreshing(false);
    }
  }, [search, offset]);
 
  useEffect(() => { load(true); }, [search]);
 
  const onRefresh = () => { setRefreshing(true); load(true); };
  const onEndReached = () => { if (!loadingMore && pokemons.length < total) load(false); };
 
  // ── abre detalhe ──────────────────────────────────────────────────────────
  const openDetail = async (pokemon) => {
    setDetail(pokemon);
    setDetailLoading(true);
    try {
      const full = await fetchPokemon(pokemon.id);
      setDetail(full);
    } finally {
      setDetailLoading(false);
    }
  };
 
  // ── abre form criar ────────────────────────────────────────────────────────
  const openCreate = () => {
    setFormMode('create');
    setFormData(EMPTY_FORM);
    setEditingId(null);
    setFormVisible(true);
  };
 
  // ── abre form editar ───────────────────────────────────────────────────────
  const openEdit = (pokemon) => {
    setFormMode('edit');
    setEditingId(pokemon.id);
    setFormData({
      name: pokemon.name ?? '',
      number: String(pokemon.number ?? pokemon.id ?? ''),
      image: pokemon.image ?? pokemon.sprite ?? '',
      hp: String(pokemon.hp ?? ''),
      attack: String(pokemon.attack ?? ''),
      defense: String(pokemon.defense ?? ''),
      speed: String(pokemon.speed ?? ''),
      types: Array.isArray(pokemon.types)
        ? pokemon.types.map(t => (typeof t === 'string' ? t : t.name))
        : [],
    });
    setDetail(null);
    setFormVisible(true);
  };
 
  // ── salva form ─────────────────────────────────────────────────────────────
  const saveForm = async () => {
    if (!formData.name.trim()) {
      Alert.alert('Atenção', 'Nome é obrigatório.');
      return;
    }
    const payload = {
      name: formData.name.trim(),
      number: parseInt(formData.number) || null,
      image: formData.image.trim() || null,
      sprite: formData.image.trim() || null,
      hp: parseInt(formData.hp) || 0,
      attack: parseInt(formData.attack) || 0,
      defense: parseInt(formData.defense) || 0,
      speed: parseInt(formData.speed) || 0,
      types: formData.types,
    };
    try {
      setFormSaving(true);
      if (formMode === 'create') {
        await createPokemon(payload);
        Alert.alert('✅ Criado!', `${payload.name} adicionado com sucesso.`);
      } else {
        await updatePokemon(editingId, payload);
        Alert.alert('✅ Atualizado!', `${payload.name} atualizado.`);
      }
      setFormVisible(false);
      load(true);
    } catch (e) {
      Alert.alert('Erro', e.message);
    } finally {
      setFormSaving(false);
    }
  };
 
  // ── deleta ─────────────────────────────────────────────────────────────────
  const confirmDelete = (pokemon) => {
    Alert.alert(
      'Deletar Pokémon',
      `Tem certeza que quer deletar ${pokemon.name}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Deletar', style: 'destructive',
          onPress: async () => {
            try {
              await deletePokemon(pokemon.id);
              setDetail(null);
              load(true);
            } catch (e) {
              Alert.alert('Erro', e.message);
            }
          },
        },
      ]
    );
  };
 
  // ── toggle tipo no form ────────────────────────────────────────────────────
  const toggleType = (type) => {
    setFormData(prev => ({
      ...prev,
      types: prev.types.includes(type)
        ? prev.types.filter(t => t !== type)
        : [...prev.types, type].slice(0, 2),
    }));
  };
 
  // ── render card ────────────────────────────────────────────────────────────
  const renderCard = ({ item }) => {
    const types = Array.isArray(item.types)
      ? item.types.map(t => (typeof t === 'string' ? t : t.name))
      : [];
    const mainColor = TYPE_COLORS[types[0]] ?? COLORS.muted;
    const imageUri = item.image ?? item.sprite ?? null;
    return (
      <TouchableOpacity style={[styles.card, { borderTopColor: mainColor }]} onPress={() => openDetail(item)}>
        <Text style={styles.cardNumber}>#{String(item.number ?? item.id).padStart(3, '0')}</Text>
        {imageUri ? (
          <Image
            source={{ uri: imageUri }}
            style={styles.cardImage}
            resizeMode="contain"
          />
        ) : (
          <View style={[styles.cardImage, styles.cardImagePlaceholder]}>
            <Text style={{ fontSize: 32 }}>❓</Text>
          </View>
        )}
        <Text style={styles.cardName}>{item.name}</Text>
        <View style={styles.typesRow}>
          {types.map(t => (
            <View key={t} style={[styles.typeBadge, { backgroundColor: TYPE_COLORS[t] ?? COLORS.muted }]}>
              <Text style={styles.typeBadgeText}>{t}</Text>
            </View>
          ))}
        </View>
      </TouchableOpacity>
    );
  };
 
  // ── render ─────────────────────────────────────────────────────────────────
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.red} />
 
      {/* HEADER */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.pokeball} />
          <Text style={styles.headerTitle}>POKÉDEX</Text>
        </View>
        <TouchableOpacity style={styles.btnNew} onPress={openCreate}>
          <Text style={styles.btnNewText}>+ Novo</Text>
        </TouchableOpacity>
      </View>
 
      {/* STATUS BACKEND */}
      {backendOnline !== null && (
        <View style={[styles.statusBar, { backgroundColor: backendOnline ? '#1a3a1a' : '#3a1a1a' }]}>
          <View style={[styles.statusDot, { backgroundColor: backendOnline ? '#4CAF50' : '#e33500' }]} />
          <Text style={styles.statusText}>
            {backendOnline
              ? `Backend online — ${API_BASE}`
              : 'Backend offline — usando PokéAPI direta'}
          </Text>
        </View>
      )}
 
      {/* SEARCH */}
      <View style={styles.searchRow}>
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar Pokémon..."
          placeholderTextColor={COLORS.muted}
          value={search}
          onChangeText={v => { setSearch(v); setOffset(0); }}
        />
      </View>
 
      {/* CONTADOR */}
      <Text style={styles.counter}>{total} Pokémon(s)</Text>
 
      {/* LISTA */}
      {loading ? (
        <ActivityIndicator size="large" color={COLORS.red} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={pokemons}
          keyExtractor={item => String(item.id)}
          renderItem={renderCard}
          numColumns={2}
          columnWrapperStyle={{ gap: 10, paddingHorizontal: 12 }}
          contentContainerStyle={{ paddingTop: 8, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.red} />}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.4}
          ListFooterComponent={loadingMore ? <ActivityIndicator color={COLORS.red} style={{ marginVertical: 16 }} /> : null}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        />
      )}
 
      {/* ── MODAL DETALHE ────────────────────────────────────────────────── */}
      <Modal visible={!!detail} animationType="slide" transparent onRequestClose={() => setDetail(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.detailModal}>
            <ScrollView showsVerticalScrollIndicator={false}>
              {detail && (() => {
                const types = Array.isArray(detail.types)
                  ? detail.types.map(t => (typeof t === 'string' ? t : t.name))
                  : [];
                const color = TYPE_COLORS[types[0]] ?? COLORS.muted;
                const imageUri = detail.image ?? detail.sprite ?? null;
                return (
                  <>
                    <View style={[styles.detailHeader, { backgroundColor: color + '33' }]}>
                      <Text style={styles.detailNumber}>#{String(detail.number ?? detail.id).padStart(3, '0')}</Text>
                      {imageUri ? (
                        <Image source={{ uri: imageUri }} style={styles.detailImage} resizeMode="contain" />
                      ) : (
                        <View style={[styles.detailImage, styles.cardImagePlaceholder]}>
                          <Text style={{ fontSize: 60 }}>❓</Text>
                        </View>
                      )}
                      <Text style={styles.detailName}>{detail.name}</Text>
                      <View style={styles.typesRow}>
                        {types.map(t => (
                          <View key={t} style={[styles.typeBadge, { backgroundColor: TYPE_COLORS[t] ?? COLORS.muted }]}>
                            <Text style={styles.typeBadgeText}>{t}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
 
                    {detailLoading && <ActivityIndicator color={COLORS.red} style={{ marginVertical: 16 }} />}
 
                    <View style={styles.statsGrid}>
                      {[
                        { label: 'HP', value: detail.hp, color: '#E53935' },
                        { label: 'ATK', value: detail.attack, color: '#FB8C00' },
                        { label: 'DEF', value: detail.defense, color: '#43A047' },
                        { label: 'SPD', value: detail.speed, color: '#00ACC1' },
                      ].map(s => (
                        <View key={s.label} style={styles.statCard}>
                          <Text style={[styles.statValue, { color: s.color }]}>{s.value ?? '—'}</Text>
                          <Text style={styles.statLabel}>{s.label}</Text>
                        </View>
                      ))}
                    </View>
 
                    {/* Botões ação */}
                    {backendOnline && (
                      <View style={styles.actionRow}>
                        <TouchableOpacity style={styles.btnEdit} onPress={() => openEdit(detail)}>
                          <Text style={styles.btnEditText}>✏️ Editar</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.btnDelete} onPress={() => confirmDelete(detail)}>
                          <Text style={styles.btnDeleteText}>🗑 Deletar</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </>
                );
              })()}
            </ScrollView>
 
            <TouchableOpacity style={styles.closeBtn} onPress={() => setDetail(null)}>
              <Text style={styles.closeBtnText}>Fechar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
 
      {/* ── MODAL FORM (CRIAR / EDITAR) ───────────────────────────────────── */}
      <Modal visible={formVisible} animationType="slide" transparent onRequestClose={() => setFormVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.detailModal, { maxHeight: '90%' }]}>
            <Text style={styles.formTitle}>{formMode === 'create' ? '+ Novo Pokémon' : '✏️ Editar Pokémon'}</Text>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
 
              <Text style={styles.fieldLabel}>Nome *</Text>
              <TextInput style={styles.fieldInput} value={formData.name} onChangeText={v => setFormData(p => ({ ...p, name: v }))} placeholder="Ex: Pikachu" placeholderTextColor={COLORS.muted} />
 
              <Text style={styles.fieldLabel}>Número</Text>
              <TextInput style={styles.fieldInput} value={formData.number} onChangeText={v => setFormData(p => ({ ...p, number: v }))} placeholder="Ex: 25" keyboardType="numeric" placeholderTextColor={COLORS.muted} />
 
              <Text style={styles.fieldLabel}>URL da imagem</Text>
              <TextInput style={styles.fieldInput} value={formData.image} onChangeText={v => setFormData(p => ({ ...p, image: v }))} placeholder="https://..." placeholderTextColor={COLORS.muted} autoCapitalize="none" />
 
              <View style={styles.statsFormRow}>
                {['hp', 'attack', 'defense', 'speed'].map(stat => (
                  <View key={stat} style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>{stat.toUpperCase()}</Text>
                    <TextInput
                      style={[styles.fieldInput, { textAlign: 'center' }]}
                      value={formData[stat]}
                      onChangeText={v => setFormData(p => ({ ...p, [stat]: v }))}
                      keyboardType="numeric"
                      placeholder="0"
                      placeholderTextColor={COLORS.muted}
                    />
                  </View>
                ))}
              </View>
 
              <Text style={styles.fieldLabel}>Tipos (máx. 2)</Text>
              <View style={styles.typeSelector}>
                {ALL_TYPES.map(t => {
                  const selected = formData.types.includes(t);
                  return (
                    <TouchableOpacity
                      key={t}
                      onPress={() => toggleType(t)}
                      style={[
                        styles.typeOption,
                        { backgroundColor: selected ? TYPE_COLORS[t] : COLORS.card2 },
                      ]}
                    >
                      <Text style={[styles.typeOptionText, { color: selected ? '#fff' : COLORS.muted }]}>{t}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
 
            </ScrollView>
 
            <View style={styles.formButtons}>
              <TouchableOpacity style={styles.btnCancel} onPress={() => setFormVisible(false)}>
                <Text style={styles.btnCancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.btnSave} onPress={saveForm} disabled={formSaving}>
                {formSaving
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={styles.btnSaveText}>Salvar</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
 
// ── STYLES ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
 
  // Header
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: COLORS.red, paddingHorizontal: 16, paddingVertical: 12,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pokeball: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: '#fff', borderWidth: 2, borderColor: '#fff8',
  },
  headerTitle: { fontSize: 22, fontWeight: '900', color: '#FFD700', letterSpacing: 2 },
  btnNew: { backgroundColor: '#FFD700', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20 },
  btnNewText: { color: '#111', fontWeight: '700', fontSize: 13 },
 
  // Status
  statusBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 14, paddingVertical: 6,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { color: COLORS.muted, fontSize: 12 },
 
  // Search
  searchRow: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 4 },
  searchInput: {
    backgroundColor: COLORS.card, color: COLORS.text, borderRadius: 24,
    paddingHorizontal: 16, paddingVertical: 10, fontSize: 15,
    borderWidth: 1, borderColor: COLORS.border,
  },
 
  counter: { color: COLORS.muted, fontSize: 12, textAlign: 'right', paddingRight: 14, marginBottom: 4 },
 
  // Cards
  card: {
    flex: 1, backgroundColor: COLORS.card, borderRadius: 14,
    alignItems: 'center', padding: 12, borderTopWidth: 3,
    borderWidth: 1, borderColor: COLORS.border,
  },
  cardNumber: { color: COLORS.muted, fontSize: 11, alignSelf: 'flex-end' },
  cardImage: { width: 90, height: 90 },
  cardImagePlaceholder: {
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: COLORS.card2, borderRadius: 12,
  },
  cardName: { color: COLORS.text, fontWeight: '700', fontSize: 14, marginTop: 4, textAlign: 'center' },
  typesRow: { flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap', justifyContent: 'center' },
  typeBadge: { borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2 },
  typeBadgeText: { color: '#fff', fontSize: 11, fontWeight: '600', textTransform: 'capitalize' },
 
  // Modal base
  modalOverlay: {
    flex: 1, backgroundColor: '#000000aa',
    justifyContent: 'flex-end',
  },
  detailModal: {
    backgroundColor: COLORS.card, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20, maxHeight: '85%',
  },
 
  // Detalhe
  detailHeader: { alignItems: 'center', borderRadius: 16, padding: 16, marginBottom: 16 },
  detailNumber: { color: COLORS.muted, fontSize: 13 },
  detailImage: { width: 140, height: 140 },
  detailName: { color: COLORS.text, fontSize: 24, fontWeight: '800', marginTop: 4 },
  statsGrid: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  statCard: {
    flex: 1, backgroundColor: COLORS.card2, borderRadius: 12,
    alignItems: 'center', paddingVertical: 12,
  },
  statValue: { fontSize: 22, fontWeight: '800' },
  statLabel: { color: COLORS.muted, fontSize: 11, marginTop: 2 },
 
  // Botões ação
  actionRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  btnEdit: {
    flex: 1, backgroundColor: '#1a3a5c', borderRadius: 12,
    paddingVertical: 12, alignItems: 'center',
  },
  btnEditText: { color: '#4FC3F7', fontWeight: '700' },
  btnDelete: {
    flex: 1, backgroundColor: '#3a1a1a', borderRadius: 12,
    paddingVertical: 12, alignItems: 'center',
  },
  btnDeleteText: { color: '#e33500', fontWeight: '700' },
  closeBtn: {
    marginTop: 8, backgroundColor: COLORS.card2, borderRadius: 12,
    paddingVertical: 14, alignItems: 'center',
  },
  closeBtnText: { color: COLORS.text, fontWeight: '600' },
 
  // Form
  formTitle: { color: COLORS.text, fontSize: 20, fontWeight: '800', marginBottom: 16 },
  fieldLabel: { color: COLORS.muted, fontSize: 12, marginTop: 10, marginBottom: 4, textTransform: 'uppercase' },
  fieldInput: {
    backgroundColor: COLORS.card2, color: COLORS.text, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 15,
    borderWidth: 1, borderColor: COLORS.border,
  },
  statsFormRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  typeSelector: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6, marginBottom: 16 },
  typeOption: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  typeOptionText: { fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },
  formButtons: { flexDirection: 'row', gap: 10, marginTop: 8 },
  btnCancel: {
    flex: 1, backgroundColor: COLORS.card2, borderRadius: 12,
    paddingVertical: 14, alignItems: 'center',
  },
  btnCancelText: { color: COLORS.muted, fontWeight: '600' },
  btnSave: {
    flex: 1, backgroundColor: COLORS.red, borderRadius: 12,
    paddingVertical: 14, alignItems: 'center',
  },
  btnSaveText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});