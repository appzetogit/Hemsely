import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Geolocation from '@react-native-community/geolocation';
import { AppAlert } from '@components/AppAlert';
import { GOOGLE_MAPS_API_KEY } from '../config/env';
import { userService } from '../services/userService';
import { useAuthStore } from '../stores/authStore';

interface Place {
  address: string;
  city: string;
  state: string;
  lat: number;
  lng: number;
}

const toPlace = (r: any): Place => {
  let city = '';
  let state = '';
  (r.address_components || []).forEach((c: any) => {
    if (c.types.includes('locality')) city = c.long_name;
    if (c.types.includes('administrative_area_level_1')) state = c.long_name;
  });
  return {
    address: r.formatted_address || '',
    city: city || state,
    state,
    lat: r.geometry.location.lat,
    lng: r.geometry.location.lng,
  };
};

const POPULAR_CITIES: Place[] = [
  { city: 'Mumbai', state: 'Maharashtra', lat: 19.076, lng: 72.8777 },
  { city: 'Delhi', state: 'Delhi', lat: 28.6139, lng: 77.209 },
  { city: 'Bengaluru', state: 'Karnataka', lat: 12.9716, lng: 77.5946 },
  { city: 'Hyderabad', state: 'Telangana', lat: 17.385, lng: 78.4867 },
  { city: 'Chennai', state: 'Tamil Nadu', lat: 13.0827, lng: 80.2707 },
  { city: 'Kolkata', state: 'West Bengal', lat: 22.5726, lng: 88.3639 },
  { city: 'Pune', state: 'Maharashtra', lat: 18.5204, lng: 73.8567 },
  { city: 'Ahmedabad', state: 'Gujarat', lat: 23.0225, lng: 72.5714 },
  { city: 'Jaipur', state: 'Rajasthan', lat: 26.9124, lng: 75.7873 },
  { city: 'Indore', state: 'Madhya Pradesh', lat: 22.7196, lng: 75.8577 },
  { city: 'Lucknow', state: 'Uttar Pradesh', lat: 26.8467, lng: 80.9462 },
  { city: 'Chandigarh', state: 'Chandigarh', lat: 30.7333, lng: 76.7794 },
].map((c) => ({ ...c, address: `${c.city}, ${c.state}, India` }));

export const geocode = async (params: string): Promise<Place[]> => {
  const res = await fetch(
    `https://maps.googleapis.com/maps/api/geocode/json?${params}&key=${GOOGLE_MAPS_API_KEY}`
  );
  const data = await res.json();
  if (data?.status === 'OK' || data?.status === 'ZERO_RESULTS') return (data.results || []).map(toPlace);
  // ponytail: Google key is REQUEST_DENIED (billing off) → free OSM fallback; drop once billing is enabled
  return osmGeocode(params);
};

const fromOsm = (r: any): Place => {
  const a = r.address || {};
  const state = a.state || '';
  return {
    address: r.display_name || '',
    city: a.city || a.town || a.village || a.county || a.state_district || state,
    state,
    lat: parseFloat(r.lat),
    lng: parseFloat(r.lon),
  };
};

const osmGeocode = async (params: string): Promise<Place[]> => {
  // params is either "latlng=lat,lng" or "address=<encoded query>"
  const [key, value = ''] = params.split('=');
  const [lat, lng] = value.split(',');
  const url = key === 'latlng'
    ? `reverse?format=json&lat=${lat}&lon=${lng}`
    : `search?format=json&addressdetails=1&limit=5&q=${value}`;
  const res = await fetch(`https://nominatim.openstreetmap.org/${url}`, {
    headers: { 'User-Agent': 'HemselyApp', 'Accept-Language': 'en' },
  });
  const data = await res.json();
  return (Array.isArray(data) ? data : data?.lat ? [data] : []).map(fromOsm);
};

export const LocationChangeModal: React.FC<{ visible: boolean; onClose: () => void }> = ({
  visible,
  onClose,
}) => {
  const { user, updateUser } = useAuthStore();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [busy, setBusy] = useState(false);

  const isPassport = Boolean((user as any)?.location?.isPassport);
  const currentLabel = user?.location?.city || user?.location?.address || 'Not set';

  const close = () => {
    if (busy) return;
    setQuery('');
    setResults([]);
    onClose();
  };

  const save = async (place: Place, passport: boolean) => {
    setBusy(true);
    try {
      const res = await userService.updateProfile({
        location: {
          isPassport: passport,
          address: place.address,
          city: place.city,
          state: place.state,
          coordinates: { type: 'Point', coordinates: [place.lng, place.lat] },
        } as any,
      });
      if (res?.user) updateUser(res.user);
      setBusy(false);
      close();
      AppAlert.alert('Location updated', `You are now discovering people around ${place.city || place.address}.`);
    } catch (err: any) {
      setBusy(false);
      AppAlert.alert('Error', err?.data?.message || 'Could not change location.');
    }
  };

  const search = async () => {
    if (!query.trim()) return;
    setBusy(true);
    try {
      const places = await geocode(`address=${encodeURIComponent(query.trim())}`);
      setResults(places);
      if (places.length === 0) AppAlert.alert('No results', 'Try a different city name.');
    } catch {
      AppAlert.alert('Error', 'Search failed. Check your internet connection.');
    } finally {
      setBusy(false);
    }
  };

  const useCurrent = () => {
    setBusy(true);
    Geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        let place: Place = { address: '', city: '', state: '', lat: latitude, lng: longitude };
        try {
          place = (await geocode(`latlng=${latitude},${longitude}`))[0] || place;
        } catch {
          // keep coordinates-only place
        }
        setBusy(false);
        save(place, false);
      },
      () => {
        setBusy(false);
        AppAlert.alert('Location unavailable', 'Please enable location permission and try again.');
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={[styles.sheet, { paddingTop: 12 + insets.top, paddingBottom: 20 + insets.bottom }]}>
          <View style={styles.headerRow}>
            <TouchableOpacity onPress={close} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Text style={styles.backArrow}>‹</Text>
            </TouchableOpacity>
            <Text style={styles.title}>Change Location</Text>
            <View style={{ width: 24 }} />
          </View>
          <Text style={styles.subtitle}>
            Current: {currentLabel}
            {isPassport ? ' (changed)' : ''}
          </Text>

          <View style={styles.searchRow}>
            <TextInput
              style={styles.input}
              placeholder="Search city, e.g. Delhi"
              placeholderTextColor="#9CA3AF"
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={search}
              returnKeyType="search"
            />
            <TouchableOpacity style={styles.searchBtn} onPress={search} disabled={busy}>
              <Text style={styles.searchBtnText}>Search</Text>
            </TouchableOpacity>
          </View>

          {busy && <ActivityIndicator color="#6F3BCE" style={{ marginVertical: 12 }} />}

          <ScrollView style={styles.results} keyboardShouldPersistTaps="handled">
            {results.length === 0 && (
              <>
                <Text style={styles.popularTitle}>Popular cities</Text>
                <View style={styles.popularWrap}>
                  {POPULAR_CITIES.map((p) => (
                    <TouchableOpacity
                      key={p.city}
                      style={styles.cityChip}
                      onPress={() => save(p, true)}
                      disabled={busy}
                    >
                      <Text style={styles.cityChipText}>{p.city}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}
            {results.map((p) => (
              <TouchableOpacity
                key={`${p.lat},${p.lng}`}
                style={styles.resultItem}
                onPress={() => save(p, true)}
                disabled={busy}
              >
                <Text style={styles.resultCity}>{p.city || p.address}</Text>
                <Text style={styles.resultAddress} numberOfLines={1}>
                  {p.address}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <TouchableOpacity style={styles.currentBtn} onPress={useCurrent} disabled={busy}>
            <Text style={styles.currentBtnText}>Use my current location</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  sheet: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    padding: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  backArrow: {
    fontSize: 32,
    lineHeight: 32,
    color: '#0F172A',
    width: 24,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  subtitle: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: '#111827',
  },
  searchBtn: {
    backgroundColor: '#6F3BCE',
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  searchBtnText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  results: {
    marginTop: 8,
    flex: 1,
  },
  popularTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6B7280',
    marginTop: 8,
    marginBottom: 10,
  },
  popularWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  cityChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#DCCBF5',
    backgroundColor: '#F3EEFB',
  },
  cityChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6F3BCE',
  },
  resultItem: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  resultCity: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  resultAddress: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  currentBtn: {
    marginTop: 16,
    paddingVertical: 14,
    borderRadius: 80,
    borderWidth: 1.5,
    borderColor: '#6F3BCE',
    alignItems: 'center',
  },
  currentBtnText: {
    color: '#6F3BCE',
    fontWeight: '600',
    fontSize: 15,
  },
});
