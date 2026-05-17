// Reusable Reviews component (for product and vendor pages)
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, FlatList, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../src/auth';
import { useI18n } from '../src/i18n';
import { colors, radius, space } from '../src/theme';

export default function Reviews({ targetType, targetId }: { targetType: 'product' | 'vendor'; targetId: string }) {
  const { t, isRTL } = useI18n();
  const { api, user } = useAuth();
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = () => {
    setLoading(true);
    api(`/reviews?target_type=${targetType}&target_id=${targetId}`)
      .then(setList).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(load, [targetId]);

  const submit = async () => {
    if (!user) return;
    setSubmitting(true);
    try {
      await api('/reviews', { method: 'POST', body: { target_type: targetType, target_id: targetId, rating, title, body } });
      setShowForm(false); setTitle(''); setBody(''); setRating(5); load();
    } catch (e: any) { alert(e.message); }
    setSubmitting(false);
  };

  return (
    <View style={{ marginTop: space.lg }}>
      <View style={[styles.row, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <Text style={styles.title}>{t('reviews')} ({list.length})</Text>
        {user && !showForm && (
          <TouchableOpacity testID="open-review-form" style={styles.btnSmall} onPress={() => setShowForm(true)}>
            <Ionicons name="create" size={14} color={colors.primaryText} />
            <Text style={styles.btnSmallTxt}>{t('writeReview')}</Text>
          </TouchableOpacity>
        )}
      </View>

      {showForm && (
        <View style={styles.form}>
          <Text style={styles.lbl}>{t('yourRating')}</Text>
          <View style={[styles.starsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {[1, 2, 3, 4, 5].map((n) => (
              <TouchableOpacity key={n} testID={`star-${n}`} onPress={() => setRating(n)}>
                <Ionicons name={n <= rating ? 'star' : 'star-outline'} size={28} color={colors.accent} />
              </TouchableOpacity>
            ))}
          </View>
          <TextInput testID="review-title" value={title} onChangeText={setTitle} placeholder={t('reviewTitle')}
            placeholderTextColor={colors.textMuted} style={styles.input} />
          <TextInput testID="review-body" value={body} onChangeText={setBody} placeholder={t('reviewBody')}
            placeholderTextColor={colors.textMuted} multiline style={[styles.input, { minHeight: 80 }]} />
          <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 8, marginTop: 6 }]}>
            <TouchableOpacity testID="submit-review" style={styles.btn} onPress={submit} disabled={submitting}>
              <Text style={styles.btnTxt}>{submitting ? '...' : t('submitReview')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.btnGhost} onPress={() => setShowForm(false)}>
              <Text style={styles.btnGhostTxt}>{t('cancel')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {loading ? <ActivityIndicator color={colors.primary} /> :
        list.length === 0 ? <Text style={styles.empty}>{t('noReviews')}</Text> :
        list.map((r: any) => (
          <View key={r.id} style={styles.card} testID={`review-${r.id}`}>
            <View style={[{ flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
              <Text style={styles.author}>{r.author_name}</Text>
              <View style={[{ flexDirection: 'row' }]}>
                {[1, 2, 3, 4, 5].map(n => <Ionicons key={n} name={n <= r.rating ? 'star' : 'star-outline'} size={12} color={colors.accent} />)}
              </View>
            </View>
            {r.title ? <Text style={styles.rTitle}>{r.title}</Text> : null}
            {r.body ? <Text style={styles.rBody}>{r.body}</Text> : null}
          </View>
        ))
      }
    </View>
  );
}

const styles = StyleSheet.create({
  row: { justifyContent: 'space-between', alignItems: 'center', marginBottom: space.md },
  title: { color: colors.text, fontSize: 16, fontWeight: '800' },
  btnSmall: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.full },
  btnSmallTxt: { color: colors.primaryText, fontSize: 12, fontWeight: '800' },
  form: { backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, marginBottom: space.md, gap: 8 },
  lbl: { color: colors.textDim, fontSize: 12 },
  starsRow: { gap: 6 },
  input: { backgroundColor: colors.cardHi, color: colors.text, padding: 10, borderRadius: radius.sm, fontSize: 13 },
  btn: { backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 10, borderRadius: radius.full },
  btnTxt: { color: colors.primaryText, fontWeight: '800', fontSize: 13 },
  btnGhost: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border },
  btnGhostTxt: { color: colors.text, fontWeight: '700', fontSize: 13 },
  empty: { color: colors.textMuted, textAlign: 'center', fontSize: 13, paddingVertical: 20 },
  card: { backgroundColor: colors.card, padding: space.md, borderRadius: radius.md, marginBottom: 8 },
  author: { color: colors.text, fontSize: 13, fontWeight: '700' },
  rTitle: { color: colors.text, fontSize: 14, fontWeight: '600', marginTop: 4 },
  rBody: { color: colors.textDim, fontSize: 13, marginTop: 4, lineHeight: 18 },
});
