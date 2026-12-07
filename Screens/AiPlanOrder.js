import { ActivityIndicator, Image, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useCallback, useRef, useState, useEffect } from "react";
import { getAuthData } from "../utils/authStorage";
import { Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import PhonePePaymentSDK from 'react-native-phonepe-pg';
import { orderService } from "../Service/orderService";
import { AiPlanService } from "../Service/AiPlanService";
import Toast from "react-native-toast-message";


/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */
const MERCHANT_ID = 'M232LIX7SOZLM';
const ENVIRONMENT = 'PRODUCTION';
const APP_SCHEME = 'myapp://callback';

const SAMPLE_DRAWINGS = [
  {
    title: '2D floor plan',
    url: 'https://rapicon-vendor-designs.s3.ap-south-1.amazonaws.com/designs/plans/1794994858906-drwaing.png',
  },
  {
    title: '3D elevation',
    url: 'https://rapicon-vendor-designs.s3.ap-south-1.amazonaws.com/designs/elevations/1794994857432-38x29%20elevation.png',
  },
  {
    title: 'Working drawings',
    url: 'https://rapicon-vendor-designs.s3.ap-south-1.amazonaws.com/designs/plans/1794901453250-17nov%20str.png',
  },
  { 
    title: 'BOQ sheet (PDF)', 
    url: 'https://drive.google.com/file/d/1cVQKlQK6_ftn-pDOcPloYSz2o7mdSbfB/view?usp=sharing' },
];

/* ------------------------------------------------------------------ */
/* Utils                                                               */
/* ------------------------------------------------------------------ */
const inr = (n) => '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const isImage = (u) => /\.(png|jpe?g|webp|gif|svg|avif)(\?.*)?$/i.test(u);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function normalizePlan(p) {
  return {
    id: p.id,
    name: p.name || p.planName || 'Plan',
    price: Number(p.price != null ? p.price : p.amount) || 0,
    desc: p.description || p.desc || 'One-time payment',
    tag: p.tag || p.badge || '',
    includes: p.includes || p.features || [],
  };
}

/* ------------------------------------------------------------------ */

export default function AiPlanOrder({ route}) {
   const sessionId = route?.params?.sessionId ?? null;

   const navigation = useNavigation();

   const [plans, setPlans] = useState([]);
  const [cur, setCur] = useState(null);
  const [plansLoading, setPlansLoading] = useState(true);
  const [plansError, setPlansError] = useState(false);

  const [codeInput, setCodeInput] = useState('');
  const [applied, setApplied] = useState(null);
  const [promoData, setPromoData] = useState(null);
  const [msg, setMsg] = useState({ text: '', type: '' });
  const [applying, setApplying] = useState(false);

  const [showIncluded, setShowIncluded] = useState(false);
  const [showSamples, setShowSamples] = useState(false);
  const [paying, setPaying] = useState(false);

  const curRef = useRef(null);
  curRef.current = cur;

  /*================ Fetch Plans ================*/
  const loadPlans = useCallback(async () => {
    setPlansLoading(true);
    setPlansError(false);
    try{
      const data = await AiPlanService.getPlans();
      const list = (Array.isArray(data) ? data : data.plans || []).map(normalizePlan);
      setPlans(list);
      if(list.length > 0) setCur(list[0]);
    } catch (error) {
      setPlansError(true);
    } finally {
      setPlansLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  /* ================ Promo Code ================ */
  const clearPromo = () => {
    setApplied(null);
    setPromoData(null);
  };

  const applyCode = useCallback(async (code, planArg) => {
    const plan = planArg || curRef.current;
    if (!plan) return;

    setApplying(true);
    try{
      const data = await AiPlanService.applyPromoCode(code, plan.name);
      if(curRef.current !== plan) return ; // user switched plan meanwhile
      setApplied(code);
      setPromoData(data);
      setMsg({ text: 'Promo code applied - you saved ' + inr(data.discountAmount) + '.', type: 'OK' });
    }catch(error){
      if(curRef.current !== plan) return ; // user switched plan meanwhile
      clearPromo();
      setMsg({ text: error.message || 'Failed to apply promo code', type: 'ERROR' });
    }finally{
      setApplying(false);
    }
  }, []);

  const onApplyPress = () => {
    const v = codeInput.trim().toUpperCase();
    if(!v){
      setMsg({ text: 'Please enter a promo code.', type: 'ERROR' });
      return ;
    }
    applyCode(v);
  };

  const onSelectPlan = (p) => {
    if(p === cur) return ;
    setCur(p);
    curRef.current = p;
    const code = applied;
    setPromoData(null); // hide old discount until server answers
    if(code) applyCode(code, p);
  };

  // ================== Derived amount =======================//
  const hasPromo = !!(applied && promoData);
  const discount = cur && hasPromo ? Number(promoData.discountAmount || 0) : 0;
  const subtotal = hasPromo ? promoData.subtotal : cur ? cur.price : 0;
  const total = hasPromo ? Number(promoData.payableAmount) : cur ? cur.price - discount : 0;

  //================ Phonepe Payment ================//
  const handleCheckout = async () => {
    if(!cur || paying) return ;

    setPaying(true);
    try{
      const auth = await getAuthData();

      // 1. init phonepe SDK
      await PhonePePaymentSDK.init(ENVIRONMENT, MERCHANT_ID, 'ai-plan-flow', false)
      .then((result) => console.log('PhonePe SDK initialized:', JSON.stringify(result)))
      .catch((error) => console.log('PhonePe SDK init error:', error.message));

      // 2. create order (promo values only if a valid promo is applied)
      const order = await AiPlanService.createOrder({
        userId: auth?.userId,
        promoId: hasPromo ? promoData.promoId : 0,
        subtotal: hasPromo ? promoData.subtotal : cur.price,
        discountAmount: hasPromo ? promoData.discountAmount : 0.0,
        totalAmount: hasPromo ? promoData.payableAmount : cur.price,
        sessionId: sessionId,
        packageName: cur.name
      });

      const merchantOrderId = order.merchantId;
      const orderId = order.orderId;

      // 3. Get phonePe SDK token from server
      const paymentData = await orderService.initiatePhonePeSDK(merchantOrderId, order.payableAmount);

      // 4. Build payload for PhonePe SDK
      const payload = {
        orderId: paymentData.orderId,
        merchantId: MERCHANT_ID,
        token: paymentData.token,
        paymentMode: { type: 'PAY_PAGE' },
      };

      const response = await PhonePePaymentSDK.startTransaction(JSON.stringify(payload), APP_SCHEME);
      console.log('PhonePe transaction response:', response);

      // 5. Handle response
      if(response.status === 'SUCCESS'){
        await verifyOrderOnServer(merchantOrderId, orderId);
      }else if (response.status === 'FAILURE') {
        Toast.show({ type: 'error', text1: 'Payment cancelled', text2: 'You cancelled the payment.' });
      } else {
        Alert.alert('Payment failed', response.error || 'Please try again.');
      }
    } catch (error) {
      Alert.alert('Error', error.message || 'Something went wrong.');
    } finally {
      setPaying(false);
    }
  };

  // check payment status on the server after PhonePe transaction
  const verifyOrderOnServer = async (merchantOrderId, orderId) => {
    await sleep(2000);
    try{
      const status = await orderService.veriyOrderStatus(merchantOrderId);

      if(status.state === 'COMPLETED'){
        await completeOrder(merchantOrderId, orderId, status);
      } else if(status.state === 'PENDING' ){
        Alert.alert('Payment is being processed.', 'We will notify you once completed');
      } else{
        Alert.alert('Payment status:', 'Payment failed. Please try again.');
      }
    }catch(e){
      Alert.alert('Error', 'Failed to verify payment.');
    }
  };

  const completeOrder = async (merchantOrderId, orderId, status) => {
    try{
      await AiPlanService.completeOrder
      ({
        orderId,
        merchantOrderId,
        phonePeOrderId: status.orderId,
        paymentState: status.state,
        amount: status.amount,
        paymentDetails: status.paymentDetails
      });

      Alert.alert('Payment successful', 'Your order has been placed.', [
        {
          text: 'OK',
          onPress: () => navigation.popToTop(),
        },
      ]);
    }catch(error){
      Alert.alert(
        'Payment completed',
        'Payment completed but verification failed. Please contact support.', [
          {
            text: 'OK',
            onPress: () => navigation.popToTop(),
          },
        ]
      );
    }
  };



  return (
    <SafeAreaView edges={[]} style={{ flex: 1, backgroundColor: '#fff' }}>
      <ScrollView contentContainerStyle = {s.wrap} keyboardShouldPersistTaps="handled">
        <Text style = {s.h1}>Complete your purchase</Text>
        <Text style = {s.sub}>Pick a plan, add promo code if you have one, and pay securely.</Text>

        {/* 1. Plans */}
        <View style= {s.card}>
          <Text style = {s.eyebrow}>1. CHOOSE A PACKAGE</Text>
          {plansLoading && <Text style = {s.muted}>Loading plans...</Text>}
          {plansError && (
            <View style = {s.errRow}>
              <Text style = {s.errText}>Could not load plans.</Text>
              <Pressable style = {s.btnOutline} onPress = {loadPlans}>
                <Text style = {s.btnOutlineText}>Try Again</Text>
              </Pressable>
            </View>
          )}

          {!plansLoading && !plansError && plans.map((p) => {
            const selected = p === cur;
            return (
              <Pressable 
                key = {String(p.id)}
                keyExtractor = {String(p.id)}
                accessibilityRole = "radio"
                accessibilityState = {{checked: selected}}
                onPress={() => onSelectPlan(p)}
                style = {[s.plan, selected && s.planOn]}
              >
                {!!p.tag && (
                  <View style = {s.tag}>
                    <Text style = {s.tagText}>
                      {p.tag.toUpperCase()}
                    </Text>
                  </View>
                )}
                <Text style = {[s.planName, selected && s.white]}>{p.name}</Text>
                <Text style = {[s.planPrice, selected && s.white]}>{inr(p.price)}</Text>
                <Text style = {[s.planDesc, selected && s.white]}>{p.desc}</Text>
              </Pressable>
            );
          })}

          {!plansLoading && !plansError && (
            <View style = {s.actions}>
              <Pressable onPress = {() => setShowIncluded((v) => !v)}>
                <Text style={s.toggle}>See what’s included {showIncluded ? '▴' : '▾'}</Text>
              </Pressable>
              {SAMPLE_DRAWINGS.length > 0 && (
                <Pressable onPress = {() => setShowSamples(true)}>
                  <Text style = {s.toggle}>View sample drawings ↗</Text>
                </Pressable>
              )}
            </View>
          )}

          {showIncluded && plans.map((p) => (
            <View key = {String(p.id)} style = {[s.incCol, p === cur && s.incColOn]}>
              <Text style = {s.incTitle}>{p.name}· {inr(p.price)} </Text>
              {p.includes.map((i,idx) => (
                <View ey = {idx} style = {s.incRow}>
                  <Text style = {s.check}>✓</Text>
                  <Text style = {s.incText}>{i}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>

        {/* 2. Promo code */}
        <View style = {s.card}>
          <Text style = {s.eyebrow}>2. PROMO CODE</Text>
          <View style = {s.promoRow}>
            <TextInput
              style = {s.input}
              value = {codeInput}
              onChangeText = {setCodeInput}
              placeholder = "Enter code"
              placeholderTextColor = "#9A948E"
              autoCapitalize = "characters"
              autoCorrect = {false}
              returnKeyType = "done"
              onSubmitEditing = {onApplyPress}
            />
            <Pressable 
              style = {[s.btnOutline, (!cur || applying) && s.disabled]} 
              disabled = {!cur || applying} 
              onPress = {onApplyPress}>
                {applying ? (
                  <ActivityIndicator size = "small" color = {C.ink}/>
                ) : (
                  <Text style = {s.btnOutlineText}>Apply</Text>
                )}
            </Pressable>
          </View>

          <Text style = {s.hint}>Use{' '}<Text style = {s.hintCode} onPress = {() => setCodeInput('WELCOME10')}>{' WELCOME10 '}</Text>{' '} to get 10% discount</Text>

          {!!msg.text && (
            <Text style = {[s.msg, msg.type === 'OK' ? s.msgOk : s.msgErr]}>{msg.text}</Text>
          )}
        </View>

        {/* 3. Summary */}
        <View style = {s.card}>
          <Text style = {s.eyebrow}>3. SUMMARY</Text>
          <View style = {s.row}>
            <Text style = {s.rowText}>{cur ? cur.name + ' plan' : '-'}</Text>
            <Text style = {s.rowText}>{cur ? inr(subtotal) : '-'}</Text>
          </View>
          {hasPromo && (
            <View style = {s.row}>
              <Text style = {[s.rowText, s.gold]}>Promo {applied}</Text>
              <Text style = {[s.rowText, s.gold]}>-{inr(discount)}</Text>
            </View>
          )}
          <View style = {[s.row, s.totalRow]}>
            <Text style = {s.totalText}>Total</Text>
            <Text style = {s.totalText}>{cur ? inr(total) : '-'}</Text>
          </View>
        </View>
        <Pressable
          style = {[s.pay, (!cur || paying) && s.disabled]}
          disabled = {!cur || paying}
          onPress = {handleCheckout}>
            {paying ? (
              <ActivityIndicator color="#fff"/>
            ) : (
              <Text style = {s.payText}>{cur ? 'PAY ' + inr(total) : 'PAY'}</Text>
            )}
        </Pressable>
        <Text style = {s.note}>Secure payment . Prices in INR</Text>
        <View style = {s.offerNoteWrapper}>
          <Text style = {{fontWeight: '800', color: '#FFFF00', fontSize:16, textAlign: 'center'}}>!! FREE !! FREE !! FREE !!</Text>
          <Text style = {s.offerNote}>Enjoy <Text style = {{fontSize: 16, color: '#18e63d', fontWeight: '700'}}>ONE FREE CUSTOMIZATION</Text> on your purchased plan. Raise a query through Contact Us to avail this benefit. Contact:- 0731-4342979</Text>
        </View>
      </ScrollView>

      {/* Sample drawings */}
      <Modal
        visible = {showSamples}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSamples(false)}>
          <Pressable style = {s.modalBg} onPress={() => setShowSamples(false)}>
            <Pressable style = {s.modalBox} onPress={() => {}}>
              <Pressable style = {s.modalClose} onPress={() => setShowSamples(false)} hitSlop={10}>
                <Text style = {s.close}>X</Text>
              </Pressable>
              <Text style = {s.modalTitle}>Sample drawings</Text>
              <ScrollView>
                <View style = {s.samples}>
                  {SAMPLE_DRAWINGS.filter((d) => /^https?:\/\//i.test(d.url)).map((d, i) => (
                  <Pressable key={i} style={s.sample} onPress={() => Linking.openURL(d.url)}>
                    {isImage(d.url) ? (
                      <Image source={{ uri: d.url }} style={s.sampleImg} resizeMode="cover" />
                    ) : (
                      <View style={[s.sampleImg, s.sampleDoc]}>
                        <Text style={s.muted}>Open file</Text>
                      </View>
                    )}
                    <Text style = {s.sampleLabel}>{d.title || 'Sample ' + (i+1)}</Text>
                  </Pressable>
                  ))}
                </View>
              </ScrollView>
            </Pressable>
          </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */
const C = {
  ink: '#1C1917',
  gold: '#C4A882',
  goldD: '#A88B62',
  muted: '#6B6560',
  border: '#E7E2DC',
  bgLight: '#FAF8F5',
  bgCard: '#F1EDE7',
  err: '#B23A3A',
  main: '#1A3A5C'
};

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bgLight },
  wrap: { padding: 8, paddingBottom: 60 },
  eyebrow: { fontSize: 11, letterSpacing: 2, color: C.goldD, fontWeight: '500', marginBottom: 10 },
  h1: { fontSize: 20, fontWeight: '800', color: C.main, marginStart: 10 },
  sub: { color: C.muted, fontSize: 14, padding: 10 },
  card:{
    width: '95%',
    height: 'auto',
    backgroundColor: '#FFFFFF',
    margin: 10,
    padding: 10,
    alignSelf: 'center',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0'
  },
  muted: { color: C.muted, fontSize: 14 },
  white: { color: '#fff' },
  gold: { color: C.goldD },
  disabled: { opacity: 0.5 },

  errRow: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  errText: { color: C.err, fontSize: 14 },

  plan: { borderWidth: 1, borderColor: C.border, backgroundColor: '#fff', padding: 12, marginBottom: 12, borderRadius: 8 },
  planOn: { backgroundColor: C.main, borderColor: C.main },
  planName: { fontWeight: '700', fontSize: 14, color: C.ink },
  planPrice: { fontSize: 22, fontWeight: '800', marginVertical: 2, color: C.ink },
  planDesc: { fontSize: 12, color: C.ink, opacity: 0.7 },
  tag: { position: 'absolute', top: -1, right: -1, backgroundColor: C.gold, paddingHorizontal: 8, paddingVertical: 3 },
  tagText: { fontSize: 10, fontWeight: '700', letterSpacing: 1, color: C.ink },

  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 24, marginTop: 4 },
  toggle: { fontSize: 13, fontWeight: '600', color: C.ink },

  incCol: { borderWidth: 1, borderColor: C.border, padding: 14, marginTop: 12, borderRadius: 8 },
  incColOn: { borderColor: C.main },
  incTitle: { fontSize: 13, fontWeight: '700', marginBottom: 10, color: C.ink },
  incRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  check: { color: C.goldD, fontSize: 13 },
  incText: { flex: 1, fontSize: 13, color: C.muted },

  promoRow: { flexDirection: 'row', gap: 10 },
  input: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    color: C.ink,
    backgroundColor: C.bgLight,
    borderWidth: 1,
    borderRadius: 8,
    borderColor: C.border,
    paddingHorizontal: 10,
    paddingVertical: 8,
    letterSpacing: 1,
  },
  btnOutline: {
    borderWidth: 1,
    borderRadius:8,
    borderColor: C.main,
    paddingHorizontal: 10,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 44,
    minWidth: 80,
  },
  btnOutlineText: { color: C.ink, fontWeight: '600', fontSize: 14 },
  hint: { marginTop: 10, fontSize: 13, color: C.muted },
  hintCode: { fontSize: 12, fontWeight: '700', letterSpacing: 1, color: C.ink, backgroundColor: C.bgLight },
  msg: { marginTop: 10, fontSize: 13, minHeight: 22 },
  msgOk: { color: C.goldD },
  msgErr: { color: C.err },

  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  rowText: { fontSize: 14, color: C.ink },
  totalRow: { borderTopWidth: 1, borderTopColor: C.border, marginTop: 10, paddingTop: 16 },
  totalText: { fontWeight: '800', fontSize: 18, color: C.ink },

  pay:{
    width: '95%',
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: '#1A3A5C',
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  payText: { color: '#fff', fontSize: 14, fontWeight: '700', letterSpacing: 1 },
  note: { textAlign: 'center', color: C.muted, fontSize: 12 },
  offerNoteWrapper: {width: '95%', alignSelf: 'center', backgroundColor: '#1070f6', padding: 10, borderRadius: 8, marginTop: 8 },
  offerNote: {color: '#fff', fontSize: 16, fontWeight: '800', textAlign: 'center'},

  close: { fontSize: 18, color: C.muted },
  modalBg: { flex: 1, backgroundColor: 'rgba(28,25,23,0.55)', justifyContent: 'center', padding: 20 },
  modalBox: { backgroundColor: '#fff', maxHeight: '85%', padding: 24 },
  modalClose: { position: 'absolute', top: 12, right: 14, zIndex: 2 },
  modalTitle: { fontSize: 16, fontWeight: '700', marginBottom: 20, color: C.ink },
  samples: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  sample: { width: '47%', borderWidth: 1, borderColor: C.border },
  sampleImg: { width: '100%', height: 120, backgroundColor: C.bgCard },
  sampleDoc: { justifyContent: 'center', alignItems: 'center' },
  sampleLabel: { padding: 10, fontSize: 12, fontWeight: '600', color: C.ink },
});