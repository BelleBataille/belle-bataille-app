import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Body, Button, Display, Eyebrow, ScreenHeader } from '../components/ui';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { colors, fonts } from '../theme';
import { formatUSD } from '../pricing';

const FLOWER: Record<string, string> = { roses: 'Roses', orchids: 'Orchids', lily: 'Calla Lily', paradise: 'Bird of Paradise' };
const STATUS: Record<string, string> = {
  pending_payment: 'Waiting for payment', held: 'Being reviewed', new: 'In the studio', card_printed: 'Card printed',
  arranged: 'Arranged · photo sent', out_for_delivery: 'Out for delivery', delivered: 'Delivered', retry: 'Second attempt',
  undeliverable: 'Store credit issued', cancelled: 'Cancelled', refunded: 'Refunded',
};

type Person = { id: string; name: string; occasion: string; date_md: string };
type MyOrder = { id: number; code: string; status: string; flower_id: string; recipient_name: string; delivery_date: string; total_cents: number };

function Input(props: React.ComponentProps<typeof TextInput> & { label: string }) {
  const { label, style, ...rest } = props;
  return (
    <View style={{ gap: 5, flex: 1 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor="#A39C8E" style={[s.input, style]} {...rest} />
    </View>
  );
}

function SignIn() {
  const { sendCode, verifyCode, signInWithGoogle } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true); setErr('');
    try { await fn(); } catch (e) { setErr(e instanceof Error ? e.message : 'Something went wrong.'); } finally { setBusy(false); }
  };
  return (
    <View style={{ gap: 16 }}>
      <Display size={38}>{sent ? 'Check your email.' : 'Sign in.'}</Display>
      <Body>{sent ? `We sent a 6-digit code to ${email.trim()}.` : 'Save the people you send to, get birthday reminders, track orders and send anonymously.'}</Body>
      {!sent ? (
        <>
          <Input label="EMAIL" value={email} onChangeText={setEmail} placeholder="you@email.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          <Button label={busy ? 'Sending…' : 'Email me a code'} disabled={busy || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())} onPress={() => run(async () => { await sendCode(email); setSent(true); })} />
          <View style={s.or}><View style={s.rule} /><Text style={s.small}>or</Text><View style={s.rule} /></View>
          <Button label="Continue with Google" dark={false} disabled={busy} onPress={() => run(signInWithGoogle)} style={{ borderWidth: 1, borderColor: colors.ink }} />
        </>
      ) : (
        <>
          <Input label="6-DIGIT CODE" value={code} onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))} placeholder="123456" keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" />
          <Button label={busy ? 'Checking…' : 'Sign in'} disabled={busy || code.length !== 6} onPress={() => run(() => verifyCode(email, code))} />
          <Pressable onPress={() => { setSent(false); setCode(''); }}><Text style={[s.small, s.link]}>Use a different email</Text></Pressable>
        </>
      )}
      {!!err && <Text style={[s.small, { color: colors.rose }]}>{err}</Text>}
    </View>
  );
}

function ProfileView() {
  const { session, profile, refreshProfile, signOut } = useAuth();
  const uid = session!.user.id;
  const [firstName, setFirstName] = useState(profile?.first_name ?? '');
  const [handle, setHandle] = useState(profile?.handle ?? '');
  const [bday, setBday] = useState(profile?.birthday_md ?? '');
  const [saved, setSaved] = useState('');
  const [people, setPeople] = useState<Person[]>([]);
  const [orders, setOrders] = useState<MyOrder[]>([]);
  const [pName, setPName] = useState('');
  const [pOcc, setPOcc] = useState('Birthday');
  const [pDate, setPDate] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const [p, o] = await Promise.all([
      supabase.from('people').select('id,name,occasion,date_md').order('date_md'),
      supabase.from('orders').select('id,code,status,flower_id,recipient_name,delivery_date,total_cents').neq('status', 'pending_payment').order('created_at', { ascending: false }).limit(20),
    ]);
    setPeople((p.data ?? []) as Person[]);
    setOrders((o.data ?? []) as MyOrder[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  const mmdd = (t: string) => {
    const d = t.replace(/\D/g, '').slice(0, 4);
    return d.length > 2 ? `${d.slice(0, 2)}-${d.slice(2)}` : d;
  };
  const validMd = (v: string) => /^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/.test(v);

  async function saveProfile() {
    setErr(''); setSaved('');
    if (bday && !validMd(bday)) { setErr('Birthday as MM-DD, e.g. 07-14.'); return; }
    const h = handle.trim().toLowerCase().replace(/^@/, '');
    if (h && !/^[a-z0-9_.]{2,30}$/.test(h)) { setErr('Handle: 2–30 letters, numbers, dots or underscores.'); return; }
    const { error } = await supabase.from('profiles').update({ first_name: firstName.trim() || null, handle: h || null, birthday_md: bday || null }).eq('id', uid);
    if (error) setErr(error.code === '23505' ? 'That handle is taken.' : error.message);
    else { setSaved('Saved.'); refreshProfile(); }
  }

  async function addPerson() {
    setErr('');
    if (!pName.trim() || !validMd(pDate)) { setErr('Add a name and a date as MM-DD.'); return; }
    const { error } = await supabase.from('people').insert({ owner_id: uid, name: pName.trim(), occasion: pOcc.trim() || 'Birthday', date_md: pDate });
    if (error) setErr(error.message); else { setPName(''); setPDate(''); load(); }
  }

  async function removePerson(id: string) {
    await supabase.from('people').delete().eq('id', id);
    load();
  }

  function deleteAccount() {
    Alert.alert('Delete your account?', 'This permanently deletes your profile, saved people and addresses. Past orders stay on record for the studio. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          const { error } = await supabase.functions.invoke('delete-account', { body: {} });
          if (error) { Alert.alert('Could not delete', 'Please try again, or email jen@bellebataille.com.'); return; }
          await signOut();
          router.replace('/');
        },
      },
    ]);
  }

  return (
    <View style={{ gap: 26 }}>
      <View style={{ gap: 4 }}>
        <Display size={38}>{profile?.first_name ? `Hi, ${profile.first_name}.` : 'Your profile.'}</Display>
        <Text style={s.small}>{session!.user.email}</Text>
      </View>

      <View style={{ gap: 12 }}>
        <Eyebrow>YOU</Eyebrow>
        <Input label="FIRST NAME (SIGNS YOUR CARDS)" value={firstName} onChangeText={setFirstName} autoCapitalize="words" placeholder="First name" />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Input label="HANDLE (FOR SOCIAL)" value={handle} onChangeText={setHandle} autoCapitalize="none" placeholder="@yourname" />
          <Input label="BIRTHDAY (MM-DD)" value={bday} onChangeText={(t) => setBday(mmdd(t))} keyboardType="number-pad" placeholder="07-14" />
        </View>
        <Button label="Save" onPress={saveProfile} style={{ height: 46 }} />
        {!!saved && <Text style={[s.small, { color: colors.leaf }]}>{saved}</Text>}
      </View>

      <View style={{ gap: 12 }}>
        <Eyebrow>YOUR PEOPLE</Eyebrow>
        <Body style={{ fontSize: 13 }}>We'll remind you 7 days before their day.</Body>
        {people.map((p) => (
          <View key={p.id} style={s.row}>
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{p.name}</Text>
              <Text style={s.small}>{p.occasion} · {p.date_md}</Text>
            </View>
            <Pressable onPress={() => removePerson(p.id)}><Text style={[s.small, s.link]}>Remove</Text></Pressable>
          </View>
        ))}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Input label="NAME" value={pName} onChangeText={setPName} placeholder="Sam" autoCapitalize="words" />
          <Input label="OCCASION" value={pOcc} onChangeText={setPOcc} placeholder="Birthday" />
          <Input label="DATE" value={pDate} onChangeText={(t) => setPDate(mmdd(t))} placeholder="MM-DD" keyboardType="number-pad" />
        </View>
        <Button label="Add person" dark={false} onPress={addPerson} style={{ height: 46, borderWidth: 1, borderColor: colors.ink }} />
      </View>

      <View style={{ gap: 12 }}>
        <Eyebrow>YOUR MESSAGES</Eyebrow>
        {orders.length === 0 && <Body style={{ fontSize: 13 }}>No Messages yet.</Body>}
        {orders.map((o) => (
          <View key={o.id} style={s.row}>
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{o.code} · {FLOWER[o.flower_id] ?? o.flower_id}</Text>
              <Text style={s.small}>To {o.recipient_name} · {o.delivery_date} · {formatUSD(o.total_cents)}</Text>
            </View>
            <Text style={[s.small, { color: colors.ink, fontFamily: fonts.semibold }]}>{STATUS[o.status] ?? o.status}</Text>
          </View>
        ))}
      </View>

      {!!err && <Text style={[s.small, { color: colors.rose }]}>{err}</Text>}

      <View style={{ gap: 10 }}>
        <Button label="Sign out" dark={false} onPress={signOut} style={{ borderWidth: 1, borderColor: colors.ink }} />
        <Pressable onPress={deleteAccount} style={{ alignItems: 'center', paddingVertical: 10 }}>
          <Text style={[s.small, { color: colors.rose }]}>Delete my account</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function Account() {
  const { session, ready } = useAuth();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.cream }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader title={session ? 'Profile' : 'Account'} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        {!ready ? <ActivityIndicator color={colors.ink} /> : session ? <ProfileView /> : <SignIn />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  label: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.3, color: colors.grey },
  input: { height: 48, borderWidth: 1, borderColor: '#DCD0B2', backgroundColor: '#FFFDF6', borderRadius: 14, paddingHorizontal: 14, fontFamily: fonts.body, fontSize: 15, color: colors.ink },
  small: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.grey },
  link: { color: colors.ink, textDecorationLine: 'underline' },
  or: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rule: { flex: 1, height: 1, backgroundColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  rowTitle: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
});
