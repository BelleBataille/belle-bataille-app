import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { Display } from '../components/ui';
import { flowers, img } from '../images';
import { colors, fonts } from '../theme';
import { DELIVERY_FEE_CENTS, MAX_MESSAGE_LENGTH, MINI_PRICE_CENTS, TIP_OPTIONS_CENTS, formatUSD, orderTotalCents } from '../pricing';
import { bookableDays } from '../dates';
import { joinZipWaitlist, windowAvailability, type WindowStatus } from '../lib/supabase';
import { useStripe } from '@stripe/stripe-react-native';
import { confirmOrder, startCheckout } from '../lib/checkout';
import { useAuth } from '../lib/auth';

const ZIPS = ['33301', '33304', '33316'];
const WINDOWS = [
  { id: 'a', label: '10–2', cap: 20 },
  { id: 'b', label: '2–6', cap: 20 },
  { id: 'c', label: '6–9 pm', cap: 10 },
];
const TITLES = ['Write your message.', 'Choose the flowers.', "Where's it going?", 'Review & pay.'];
const CTAS = ['Choose the flowers', 'Add delivery', 'Review & pay'];

function Chip({ label, on, onPress, disabled }: { label: string; on: boolean; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{ selected: on, disabled }}
      style={[s.chip, on && { backgroundColor: colors.ink }, disabled && { opacity: 0.35 }]}>
      <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: on ? colors.cream : colors.ink }}>{label}</Text>
    </Pressable>
  );
}

function Field(props: React.ComponentProps<typeof TextInput> & { label: string; border?: string }) {
  const { label, border, style, ...rest } = props;
  return (
    <View style={{ gap: 5, flex: 1 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor="#A39C8E" style={[s.input, border ? { borderColor: border } : null, style]} {...rest} />
    </View>
  );
}

export default function Order() {
  const insets = useSafeAreaInsets();
  const { session, profile } = useAuth();
  const [step, setStep] = useState(0);

  // Card
  const [msg, setMsg] = useState('');
  const [sign, setSign] = useState<'anon' | 'named'>('named');
  // Flower
  const [flower, setFlower] = useState<string>('roses');
  // Delivery
  const [to, setTo] = useState('');
  const [street, setStreet] = useState('');
  const [unit, setUnit] = useState('');
  const [zip, setZip] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [joined, setJoined] = useState<'no' | 'busy' | 'yes' | 'error'>('no');
  const days = useMemo(() => bookableDays(), []);
  const [day, setDay] = useState(days[0]?.iso ?? '');
  const [win, setWin] = useState<string | null>(null);
  const [avail, setAvail] = useState<WindowStatus[] | null>(null);
  const [availError, setAvailError] = useState(false);
  // Pay
  const [tip, setTip] = useState(0);
  const [senderName, setSenderName] = useState('');
  const [email, setEmail] = useState('');
  useEffect(() => {
    if (profile?.first_name && !senderName) setSenderName(profile.first_name);
    if (session?.user.email && !email) setEmail(session.user.email);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.first_name, session?.user.email]);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState('');
  const [result, setResult] = useState<{ code: string; status: string } | null>(null);
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim());
  const canPay = senderName.trim().length > 0 && emailOk && !paying;

  async function pay() {
    setPayError('');
    setPaying(true);
    try {
      const co = await startCheckout({
        message: msg, signed: sign === 'named', sender_name: senderName.trim(), email: email.trim(),
        flower_id: flower, recipient_name: to, street, unit, zip, recipient_phone: phone,
        delivery_notes: notes, delivery_date: day, window_id: win!, tip_cents: tip,
      });
      const init = await initPaymentSheet({
        merchantDisplayName: 'Belle Bataille',
        paymentIntentClientSecret: co.client_secret,
        defaultBillingDetails: { name: senderName.trim(), email: email.trim() },
        returnURL: 'bellebataille://stripe-redirect',
      });
      if (init.error) throw new Error(init.error.message);
      const shown = await presentPaymentSheet();
      if (shown.error) {
        if (shown.error.code !== 'Canceled') setPayError(shown.error.message);
        return;
      }
      const done = await confirmOrder(co.order_id);
      setResult({ code: done.order_code, status: done.status });
      setStep(4);
    } catch (e) {
      setPayError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setPaying(false);
    }
  }

  const cur = flowers.find((f) => f.id === flower) ?? flowers[0];
  const zipFull = zip.length === 5;
  const inZone = zipFull && ZIPS.includes(zip);
  const zipOut = zipFull && !inZone;
  const dayInfo = days.find((d) => d.iso === day);
  const winInfo = WINDOWS.find((w) => w.id === win);

  useEffect(() => {
    if (!day) return;
    let live = true;
    setAvail(null);
    setAvailError(false);
    windowAvailability(day)
      .then((rows) => { if (live) setAvail(rows); })
      .catch(() => { if (live) setAvailError(true); });
    return () => { live = false; };
  }, [day]);

  // Drop a window choice that is no longer open for the chosen day
  useEffect(() => {
    if (win && avail && avail.find((a) => a.window_id === win)?.status !== 'ok') setWin(null);
  }, [avail, win]);

  const canNext =
    step === 0 ? msg.trim().length > 0 :
    step === 1 ? !!flower :
    step === 2 ? to.trim().length > 1 && street.trim().length > 3 && inZone && !!day && !!win :
    true;

  const missing =
    step === 0 ? 'Write a message first' :
    step === 2 ? (!to.trim() ? 'Add their name' : street.trim().length < 4 ? 'Add the street address' : !inZone ? 'Add a ZIP we deliver to' : !win ? 'Pick a delivery window' : '') :
    '';

  const cardSize = msg.length < 40 ? 19 : msg.length < 90 ? 15 : 13;
  const signShown = sign === 'anon' ? 'Anonymous' : senderName.trim() || '[Your name]';
  const total = orderTotalCents(tip);

  const header = step < 4 && (
    <View style={{ paddingTop: insets.top + 4, paddingHorizontal: 12 }}>
      <View style={s.topRow}>
        <Pressable accessibilityLabel={step === 0 ? 'Close' : 'Back'} onPress={() => (step === 0 ? router.back() : setStep(step - 1))} style={s.iconBtn}>
          {step === 0 ? <Text style={{ fontSize: 22, color: colors.ink }}>✕</Text> : <Icon name="back" />}
        </Pressable>
        <Text style={{ fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 2.2, color: colors.ink }}>SEND A MESSAGE</Text>
        <Text style={{ width: 44, textAlign: 'right', fontFamily: fonts.body, fontSize: 12, color: colors.grey }}>{step + 1}/4</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 6, paddingHorizontal: 8, marginTop: 6 }}>
        {[0, 1, 2, 3].map((i) => <View key={i} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: i <= step ? colors.ink : '#E2D7BC' }} />)}
      </View>
      <Display size={36} style={{ paddingHorizontal: 8, marginTop: 18 }}>{TITLES[step]}</Display>
    </View>
  );

  if (step === 4) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: colors.butter }} contentContainerStyle={{ alignItems: 'center', paddingTop: insets.top + 40, paddingHorizontal: 28, paddingBottom: insets.bottom + 24 }}>
        <Image source={img.logoInk} style={{ width: 104, height: 104 }} accessibilityLabel="Belle Bataille" />
        <Display size={46} style={{ textAlign: 'center', marginTop: 20 }}>{'Sent.\nWell, almost.'}</Display>
        <Text style={{ fontFamily: fonts.body, fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 10, color: colors.ink, maxWidth: 290 }}>
          {result?.status === 'held'
            ? `Order ${result.code} is in. The studio reviews a few messages before printing; we'll email you if anything needs a change.`
            : `Order ${result?.code ?? ''} is in. Your message is going to print and the studio is building your ${cur.name} mini.`}
        </Text>
        <View style={{ alignSelf: 'stretch', gap: 12, marginTop: 24 }}>
          {['Arranging in the studio', 'Photo sent to you', 'Out for delivery', 'Delivered'].map((t, i) => (
            <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: colors.ink, backgroundColor: i === 0 ? colors.ink : 'transparent' }} />
              <Text style={{ fontFamily: i === 0 ? fonts.semibold : fonts.body, fontSize: 14, color: colors.ink }}>{t}</Text>
            </View>
          ))}
        </View>
        <View style={s.previewNote}>
          <Text style={{ fontFamily: fonts.semibold, fontSize: 13, color: colors.ink }}>Test mode</Text>
          <Text style={{ fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.ink }}>This was a Stripe test payment, so no real money moved. The order is saved in the studio's database.</Text>
        </View>
        <Pressable onPress={() => router.replace('/')} style={[s.cta, { alignSelf: 'stretch', marginTop: 24 }]}>
          <Text style={[s.ctaText, { color: colors.butter }]}>Back home</Text>
        </Pressable>
        <Pressable onPress={() => { setStep(0); setMsg(''); setTip(0); setResult(null); setPayError(''); }} style={{ height: 44, justifyContent: 'center', marginTop: 4 }}>
          <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: colors.ink, textDecorationLine: 'underline' }}>Send another</Text>
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.cream }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {header}
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 16, gap: 18, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        {step === 0 && (
          <>
            <View style={{ height: 230 }}>
              <View style={s.envelope}><Image source={img.logoInk} style={{ width: 64, height: 64 }} /></View>
              <View style={s.card}>
                <Text style={{ fontFamily: fonts.card, fontSize: cardSize, lineHeight: cardSize * 1.55, color: '#1E1C1A' }}>{msg || 'Say what you actually mean.'}</Text>
                <Text style={{ fontFamily: fonts.card, fontSize: 12, color: '#4A4640' }}>— {signShown}</Text>
              </View>
              <Text style={s.cardTag}>4 × 3 CARD · LOGO ENVELOPE</Text>
            </View>
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={s.label}>YOUR MESSAGE</Text>
                <Text style={{ fontFamily: fonts.body, fontSize: 11, color: colors.grey }}>{msg.length}/{MAX_MESSAGE_LENGTH}</Text>
              </View>
              <TextInput value={msg} onChangeText={(t) => setMsg(t.slice(0, MAX_MESSAGE_LENGTH))} multiline maxLength={MAX_MESSAGE_LENGTH}
                placeholder="Say what you actually mean." placeholderTextColor="#A39C8E" style={[s.input, { height: 104, paddingTop: 12, textAlignVertical: 'top' }]} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={[s.label, { marginRight: 4 }]}>SIGN AS</Text>
              <Chip label="Sign my name" on={sign === 'named'} onPress={() => setSign('named')} />
              <Chip label="Anonymous" on={sign === 'anon'} onPress={() => (session ? setSign('anon') : router.push('/account'))} />
            </View>
            <View style={{ gap: 8 }}>
              <Text style={s.small}>Uncensored. We type your words on a 4 × 3 card in our shop, seal it in our logo envelope and tie it to your mini.</Text>
              <Text style={[s.small, { fontSize: 12 }]}>Say anything, just not threats, hate, explicit content or someone's private info. Going anonymous? They won't know it's you. We will.{session ? '' : ' Anonymous needs a free account: tap Anonymous to sign in.'}</Text>
            </View>
          </>
        )}

        {step === 1 && (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {flowers.map((f) => (
                <Pressable key={f.id} onPress={() => setFlower(f.id)} accessibilityRole="radio" accessibilityState={{ selected: flower === f.id }}
                  style={[s.flower, { borderColor: flower === f.id ? colors.ink : colors.line }]}>
                  <Image source={f.image} style={{ width: '100%', height: 170 }} contentFit="cover" accessibilityLabel={f.name} />
                  <View style={{ padding: 10, gap: 1 }}>
                    <Text style={{ fontFamily: fonts.semibold, fontSize: 9, letterSpacing: 1.8, color: colors.grey }}>STYLE</Text>
                    <Text style={{ fontFamily: fonts.semibold, fontSize: 14, color: colors.ink }}>{f.name}</Text>
                    <Text style={{ fontFamily: fonts.body, fontSize: 11, color: colors.grey }}>{f.note}</Text>
                  </View>
                </Pressable>
              ))}
            </View>
            <Text style={s.small}>$99 each. Every mini is hand-built in the studio the day it ships.</Text>
          </>
        )}

        {step === 2 && (
          <>
            <View style={{ gap: 12 }}>
              <Field label="RECIPIENT" value={to} onChangeText={setTo} placeholder="Their name" autoCapitalize="words" />
              <Field label="STREET ADDRESS" value={street} onChangeText={setStreet} placeholder="Street only, e.g. 221 SW First Ave" autoComplete="street-address" />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Field label="APT / SUITE" value={unit} onChangeText={setUnit} placeholder="Optional" />
                <Field label="ZIP" value={zip} onChangeText={(t) => { setZip(t.replace(/\D/g, '').slice(0, 5)); setJoined('no'); }}
                  placeholder="33301" keyboardType="number-pad" maxLength={5} border={zipOut ? colors.rose : inZone ? colors.leaf : undefined} />
              </View>
              <Field label="THEIR PHONE (FOR THE DRIVER)" value={phone} onChangeText={setPhone} placeholder="(954)" keyboardType="phone-pad" />
              <Field label="DELIVERY NOTES" value={notes} onChangeText={setNotes} placeholder="Gate code, front desk, building name…" />
            </View>
            <View style={{ gap: 8 }}>
              <Text style={[s.small, { fontSize: 12, fontFamily: zipFull ? fonts.semibold : fonts.body, color: zipOut ? colors.rose : inZone ? colors.leaf : colors.grey }]}>
                {inZone ? `We deliver to ${zip}. $15 hand delivery; same-day orders close at 5pm or at 50 for the day.`
                  : zipOut ? `We don't deliver to ${zip} yet. We deliver to 33301, 33304 and 33316.`
                  : 'We deliver to 33301, 33304 and 33316. $15 hand delivery; same-day orders close at 5pm or at 50 for the day.'}
              </Text>
              {zipOut && (
                <Pressable disabled={joined === 'busy' || joined === 'yes'} onPress={async () => {
                  setJoined('busy');
                  try { await joinZipWaitlist(zip); setJoined('yes'); } catch { setJoined('error'); }
                }} style={[s.waitlist, joined === 'yes' && { backgroundColor: colors.rose }]}>
                  <Text style={{ fontFamily: fonts.semibold, fontSize: 12, color: joined === 'yes' ? colors.cream : colors.rose }}>
                    {joined === 'yes' ? `You're on the list for ${zip}` : joined === 'busy' ? 'Adding…' : joined === 'error' ? 'Try again' : 'Tell me when you deliver here'}
                  </Text>
                </Pressable>
              )}
            </View>

            <View style={{ gap: 8 }}>
              <Text style={s.label}>DAY <Text style={{ fontFamily: fonts.medium, letterSpacing: 0.4 }}>· closed Mondays · book up to 30 days ahead</Text></Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {days.map((d) => <Chip key={d.iso} label={d.label} on={day === d.iso} onPress={() => setDay(d.iso)} />)}
              </ScrollView>
              <Text style={[s.label, { marginTop: 6 }]}>WINDOW</Text>
              {availError ? (
                <Text style={[s.small, { color: colors.rose }]}>Couldn't load delivery times. Check your connection and pick the day again.</Text>
              ) : !avail ? (
                <ActivityIndicator color={colors.ink} style={{ height: 52 }} />
              ) : (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {WINDOWS.map((w) => {
                    const a = avail.find((x) => x.window_id === w.id);
                    const left = a?.slots_left ?? 0;
                    const ok = a?.status === 'ok';
                    const sel = win === w.id && ok;
                    const sub = ok ? (left <= 5 ? `${left} left` : 'Open') : a?.status === 'window_full' ? 'Full' : 'Closed';
                    return (
                      <Pressable key={w.id} disabled={!ok} onPress={() => setWin(w.id)} accessibilityLabel={`${w.label}, ${sub}`}
                        style={[s.window, sel && { backgroundColor: colors.ink }, !ok && { backgroundColor: '#EFE7D3', borderColor: '#E2D7BC' }]}>
                        <Text style={{ fontFamily: fonts.semibold, fontSize: 14, color: sel ? colors.cream : ok ? colors.ink : colors.grey, textDecorationLine: ok ? 'none' : 'line-through' }}>{w.label}</Text>
                        <Text style={{ fontFamily: fonts.body, fontSize: 11, color: sel ? colors.cream : colors.grey }}>{sub}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
            <Text style={[s.small, { fontSize: 12 }]}>
              <Text style={{ fontFamily: fonts.semibold, color: colors.ink }}>No one home? </Text>
              We leave it with the front desk, or at a shaded door, and send you a photo. If we can't, we try once more in the next window for free. Still no luck: store credit.
            </Text>
          </>
        )}

        {step === 3 && (
          <>
            <View style={s.box}>
              <Image source={cur.image} style={{ width: 84, height: 96, borderRadius: 10 }} contentFit="cover" accessibilityLabel={cur.name} />
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={{ fontFamily: fonts.semibold, fontSize: 14, color: colors.ink }}>{cur.name} · mini</Text>
                <Text numberOfLines={2} style={{ fontFamily: fonts.card, fontSize: 14, lineHeight: 20, color: colors.ink }}>“{msg}”</Text>
                <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.grey }}>— {signShown}</Text>
              </View>
            </View>
            <View style={[s.box, { alignItems: 'center' }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: fonts.semibold, fontSize: 14, color: colors.ink }}>Hand delivery to {to.trim()}</Text>
                <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.grey }}>{street.trim()}{unit ? `, ${unit}` : ''}, {zip}</Text>
                <Text style={{ fontFamily: fonts.body, fontSize: 12, color: colors.grey }}>{dayInfo?.isToday ? 'Today' : dayInfo?.short}, {winInfo?.label}</Text>
              </View>
            </View>
            <View style={{ gap: 12 }}>
              <Field label="YOUR NAME (SIGNS THE CARD)" value={senderName} onChangeText={setSenderName} placeholder="First name is fine" autoCapitalize="words" />
              <Field label="YOUR EMAIL (FOR THE RECEIPT)" value={email} onChangeText={setEmail} placeholder="you@email.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
            </View>
            <View style={{ gap: 8 }}>
              <Text style={s.label}>TIP YOUR DRIVER (OPTIONAL)</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {TIP_OPTIONS_CENTS.map((v) => (
                  <View key={v} style={{ flex: 1 }}>
                    <Chip label={v ? formatUSD(v) : 'No tip'} on={tip === v} onPress={() => setTip(v)} />
                  </View>
                ))}
              </View>
            </View>
            <View style={{ gap: 9 }}>
              <Row l={`${cur.name} mini + custom card`} r={formatUSD(MINI_PRICE_CENTS)} />
              <Row l="Hand delivery" r={formatUSD(DELIVERY_FEE_CENTS)} />
              <Row l="Driver tip" r={tip ? formatUSD(tip) : '—'} muted />
              <View style={{ height: 1, backgroundColor: colors.line }} />
              <Row l="Total" r={formatUSD(total)} bold />
            </View>
            <Text style={[s.small, { fontSize: 12 }]}>You'll get a photo before it leaves the studio. Free to cancel or edit until we print your card. Damaged on arrival? Send a photo within 24 hours for a replacement or refund.</Text>
          </>
        )}
      </ScrollView>

      <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, 14) + 6 }]}>
        {step < 3 ? (
          <>
            {!canNext && !!missing && <Text style={[s.small, { textAlign: 'center', fontSize: 12 }]}>{missing}</Text>}
            <Pressable disabled={!canNext} onPress={() => setStep(step + 1)} style={[s.cta, !canNext && { opacity: 0.35 }]}>
              <Text style={s.ctaText}>{CTAS[step]}</Text>
            </Pressable>
          </>
        ) : (
          <>
            {!!payError && <Text style={[s.small, { textAlign: 'center', fontSize: 12, color: colors.rose }]}>{payError}</Text>}
            {!canPay && !paying && <Text style={[s.small, { textAlign: 'center', fontSize: 12 }]}>{!senderName.trim() ? 'Add your name' : 'Add your email for the receipt'}</Text>}
            <Pressable disabled={!canPay} onPress={pay} style={[s.cta, !canPay && { opacity: 0.35 }]}>
              {paying ? <ActivityIndicator color={colors.cream} /> : <Text style={s.ctaText}>Pay {formatUSD(total)}</Text>}
            </Pressable>
            <Text style={[s.small, { textAlign: 'center', fontSize: 11 }]}>Test mode: use card 4242 4242 4242 4242, any future date, any CVC.</Text>
          </>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

function Row({ l, r, muted, bold }: { l: string; r: string; muted?: boolean; bold?: boolean }) {
  const st = { fontFamily: bold ? fonts.semibold : fonts.body, fontSize: bold ? 16 : 14, color: muted ? colors.grey : colors.ink };
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text style={st}>{l}</Text><Text style={st}>{r}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  topRow: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.3, color: colors.grey },
  small: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.grey },
  input: { height: 48, borderWidth: 1, borderColor: '#DCD0B2', backgroundColor: '#FFFDF6', borderRadius: 14, paddingHorizontal: 14, fontFamily: fonts.body, fontSize: 15, color: colors.ink },
  chip: { height: 40, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  envelope: { position: 'absolute', left: 0, top: 78, width: 170, height: 116, backgroundColor: '#F4EBD4', borderWidth: 1, borderColor: '#E2D5B5', borderRadius: 4, transform: [{ rotate: '-6deg' }], justifyContent: 'center', paddingLeft: 14 },
  card: { position: 'absolute', right: 0, top: 8, width: 256, height: 192, padding: 20, backgroundColor: colors.white, borderWidth: 1, borderColor: '#ECE6D8', borderRadius: 3, justifyContent: 'center', gap: 10, shadowColor: '#151413', shadowOpacity: 0.25, shadowRadius: 18, shadowOffset: { width: 0, height: 12 }, elevation: 6 },
  cardTag: { position: 'absolute', right: 0, top: 210, fontFamily: fonts.body, fontSize: 10, letterSpacing: 1.4, color: colors.muted },
  flower: { width: '48%', flexGrow: 1, borderRadius: 6, borderWidth: 2, overflow: 'hidden', backgroundColor: colors.white },
  waitlist: { alignSelf: 'flex-start', height: 32, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.rose, justifyContent: 'center' },
  window: { flex: 1, height: 52, borderRadius: 16, borderWidth: 1, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center', gap: 2 },
  box: { flexDirection: 'row', gap: 14, padding: 14, backgroundColor: '#FFFDF6', borderWidth: 1, borderColor: colors.line, borderRadius: 18 },
  footer: { paddingHorizontal: 20, paddingTop: 14, gap: 10, backgroundColor: colors.cream, borderTopWidth: 1, borderTopColor: colors.line },
  cta: { height: 56, borderRadius: 28, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontFamily: fonts.semibold, fontSize: 15, letterSpacing: 0.3, color: colors.cream },
  previewNote: { alignSelf: 'stretch', marginTop: 20, padding: 16, borderRadius: 20, backgroundColor: colors.cream, gap: 6 },
});
